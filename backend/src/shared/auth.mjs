import {confirmedAccountReferral,accountReferralSummary} from '../account-referrals.mjs';
import {assertSupplierRegistrationAllowed} from './supplier-lifecycle.mjs';
import {recommendationSchema} from '../buyer-recommendations.mjs';
import {favouriteSchema} from "../buyer-favourites.mjs";
import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { companyEmail } from "../company-email.mjs";
import { validateSupplierRegistration } from "../supplier-registration.mjs";

const derive = promisify(scrypt);
const options = { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 };
const digest = (value) => createHash("sha256").update(value).digest("hex");
const fail = (message, status = 400) =>
  Object.assign(Error(message), { status });
const denied = () => fail("Email or password is incorrect.", 401);
const tokenValid = (value) =>
  typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const emailOf = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";
const passwordValid = (value) =>
  typeof value === "string" && value.length >= 15 && value.length <= 128;
const safeJson = (value) => {
  let json;
  try {
    json = JSON.stringify(value);
  } catch {
    throw fail("Invalid search request.");
  }
  if (typeof json !== "string" || Buffer.byteLength(json) > 16384)
    throw fail("Search request exceeds its limit.", 413);
  return json;
};
export const AUTH_SCHEMA = `
CREATE TABLE IF NOT EXISTS agentibe_users (
 id TEXT PRIMARY KEY,role TEXT NOT NULL CHECK(role IN ('buyer','supplier')),
 email TEXT NOT NULL,salt TEXT NOT NULL,password_hash TEXT NOT NULL,
 google_sub TEXT UNIQUE,email_verified BOOLEAN NOT NULL DEFAULT false,draft_token TEXT UNIQUE,
 registration JSONB,created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(role,email),CHECK(role='buyer' OR google_sub IS NULL),CHECK(role='buyer' OR draft_token IS NOT NULL));
${favouriteSchema('agentibe_users')}
${recommendationSchema('agentibe_users')}
CREATE TABLE IF NOT EXISTS agentibe_sessions (
 token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES agentibe_users(id) ON DELETE CASCADE,
 expires_at TIMESTAMPTZ NOT NULL);
CREATE INDEX IF NOT EXISTS agentibe_sessions_owner ON agentibe_sessions(user_id,expires_at);
CREATE INDEX IF NOT EXISTS agentibe_sessions_expiry ON agentibe_sessions(expires_at);
CREATE TABLE IF NOT EXISTS agentibe_auth_limits (
 id TEXT PRIMARY KEY,count INTEGER NOT NULL,until_at TIMESTAMPTZ NOT NULL);
CREATE INDEX IF NOT EXISTS agentibe_auth_limits_expiry ON agentibe_auth_limits(until_at);
CREATE TABLE IF NOT EXISTS agentibe_buyer_guests (
 token_hash TEXT PRIMARY KEY,request JSONB NOT NULL,claimed BOOLEAN NOT NULL DEFAULT false,
 created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp());
CREATE TABLE IF NOT EXISTS agentibe_buyer_history (
 sequence BIGSERIAL UNIQUE,id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES agentibe_users(id),
 request JSONB NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp());
CREATE INDEX IF NOT EXISTS agentibe_buyer_history_page ON agentibe_buyer_history(user_id,sequence DESC);
CREATE TABLE IF NOT EXISTS agentibe_password_resets (
 token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES agentibe_users(id),issued_salt TEXT NOT NULL,
 expires_at TIMESTAMPTZ NOT NULL,used_at TIMESTAMPTZ);
CREATE INDEX IF NOT EXISTS agentibe_password_resets_owner ON agentibe_password_resets(user_id);
`;

export class SharedAuth {
  constructor({ store, role, onRegistered = null }) {
    if (!store || !["buyer", "supplier"].includes(role))
      throw fail("Choose an account role.");
    if (onRegistered !== null && typeof onRegistered !== "function")
      throw fail("Invalid supplier registration hook.");
    Object.assign(this, { store, role, onRegistered });
    this.passwordTasks = 0;
  }
  async migrate() {
    await this.store.migrate();
    await this.store.transaction(async (client) => {
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtext('agentibe-auth-schema-v1'))",
      );
      await client.query(AUTH_SCHEMA);
    });
  }
  publicUser(user) {
    return user
      ? {
          id: user.id,
          email: user.email,
          emailVerified: !!user.email_verified,
          role: this.role,
          referrals:accountReferralSummary(this.role,user.id,user.registration?.accountReferral),
        }
      : null;
  }
  async user(id, { client = this.store.pool, lock = false } = {}) {
    return (
      (
        await client.query(
          `SELECT * FROM agentibe_users WHERE id=$1 AND role=$2 AND NOT EXISTS(SELECT 1 FROM agentibe_shared_documents d WHERE d.domain='account_lifecycle' AND d.tenant_id=agentibe_users.id AND d.data->>'status'='deleted')${lock ? " FOR UPDATE" : ""}`,
          [id, this.role],
        )
      ).rows[0] || null
    );
  }
  async session(token) {
    if (!tokenValid(token)) return null;
    return (
      (
        await this.store.pool.query(
          "SELECT u.* FROM agentibe_sessions s JOIN agentibe_users u ON u.id=s.user_id WHERE s.token_hash=$1 AND u.role=$2 AND s.expires_at>clock_timestamp() AND NOT EXISTS(SELECT 1 FROM agentibe_shared_documents d WHERE d.tenant_id=u.id AND ((d.domain='supplier_lifecycle' AND d.data->>'status' IN('closed','blocked')) OR (d.domain='account_lifecycle' AND d.data->>'status'='deleted')))",
          [digest(token), this.role],
        )
      ).rows[0] || null
    );
  }
  async sessionActive(userId, tokenHash) {
    if (!tokenValid(tokenHash)) return false;
    return !!(
      await this.store.pool.query(
        "SELECT 1 FROM agentibe_sessions s JOIN agentibe_users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.user_id=$2 AND u.role=$3 AND s.expires_at>clock_timestamp() AND NOT EXISTS(SELECT 1 FROM agentibe_shared_documents d WHERE d.domain='supplier_lifecycle' AND d.tenant_id=u.id AND d.data->>'status' IN('closed','blocked'))",
        [tokenHash, userId, this.role],
      )
    ).rowCount;
  }
  async confirmPassword(id,password){
    if(typeof password!=='string'||password.length>128||!password.length)throw denied();
    if(this.passwordTasks>=2)throw fail('Password verification is busy. Retry shortly.',429);this.passwordTasks++;
    try{const user=await this.user(id),value=await derive(password,user?.salt||'missing-account',64,options),stored=Buffer.from(user?.password_hash||'','hex');if(!user||stored.length!==value.length||!timingSafeEqual(value,stored))throw denied();return user;}finally{this.passwordTasks--;}
  }
  async issueLocked(user, client, {secondFactorVerified=false,sourceSessionHash=null}={}) {
    if(this.role==='supplier'){const factor=(await client.query("SELECT data FROM agentibe_shared_documents WHERE domain='supplier_second_factor' AND tenant_id=$1 AND id='current' FOR UPDATE",[user.id])).rows[0]?.data;if(factor?.enabled&&!secondFactorVerified){const delegated=typeof sourceSessionHash==='string'&&/^[a-f0-9]{64}$/.test(sourceSessionHash)&&(await client.query('SELECT 1 FROM agentibe_sessions WHERE user_id=$1 AND token_hash=$2 AND expires_at>clock_timestamp()',[user.id,sourceSessionHash])).rowCount;if(!delegated)throw fail('Two-factor authentication is required. Complete supplier sign-in.',428);}}
    if((await client.query("SELECT 1 FROM agentibe_shared_documents WHERE domain='account_lifecycle' AND tenant_id=$1 AND data->>'status'='deleted'",[user.id])).rowCount)throw denied();
    if(this.role==='supplier'&&(await client.query("SELECT 1 FROM agentibe_shared_documents WHERE domain='supplier_lifecycle' AND tenant_id=$1 AND data->>'status' IN('closed','blocked')",[user.id])).rowCount)throw denied();
    const token = randomBytes(32).toString("hex");
    await client.query(
      "INSERT INTO agentibe_sessions(token_hash,user_id,expires_at) VALUES($1,$2,clock_timestamp()+interval '8 hours')",
      [digest(token), user.id],
    );
    return { token, user: this.publicUser(user) };
  }
  async issue(user) {
    return this.store.transaction(async (client) => {
      const current = await this.user(user.id, { client, lock: true });
      if (!current) throw denied();
      return this.issueLocked(current, client);
    });
  }
  async logout(token) {
    if (tokenValid(token)) {
      if(this.role==='buyer')await this.store.pool.query('UPDATE buyer_recommendation_preferences SET enabled=0,revision=revision+1,next_at=0 WHERE buyer_id IN(SELECT user_id FROM agentibe_sessions WHERE token_hash=$1)',[digest(token)]);
      if(this.role==='buyer')await this.store.pool.query('INSERT INTO buyer_recommendation_revocations(token_hash,at) VALUES($1,$2) ON CONFLICT(token_hash) DO NOTHING',[digest(token),Date.now()]);
      await this.store.pool.query(
        "DELETE FROM agentibe_sessions s USING agentibe_users u WHERE s.user_id=u.id AND u.role=$1 AND s.token_hash=$2",
        [this.role, digest(token)],
      );
    }
  }
  async sessions(userId, currentToken) {
    const { rows } = await this.store.pool.query(
      "SELECT s.token_hash,s.expires_at FROM agentibe_sessions s JOIN agentibe_users u ON u.id=s.user_id WHERE s.user_id=$1 AND u.role=$2 AND s.expires_at>clock_timestamp() ORDER BY s.expires_at DESC LIMIT 20",
      [userId, this.role],
    );
    return rows.map((row) => ({
      expiresAt: row.expires_at.toISOString(),
      current:
        tokenValid(currentToken) && row.token_hash === digest(currentToken),
    }));
  }
  async limit(address, email) {
    // Independent pools/processes consume the same counters; no raw IP/email is stored.
    const keys = [
      ["address", address, 20],
      ["email", email, 10],
    ];
    for (const [kind, value, max] of keys) {
      const id = digest(this.role + ":" + kind + ":" + String(value));
      const { rows } = await this.store.pool.query(
        `INSERT INTO agentibe_auth_limits(id,count,until_at) VALUES($1,1,clock_timestamp()+interval '15 minutes') ON CONFLICT(id) DO UPDATE SET count=CASE WHEN agentibe_auth_limits.until_at<=clock_timestamp() THEN 1 ELSE LEAST(agentibe_auth_limits.count+1,1000000) END,until_at=CASE WHEN agentibe_auth_limits.until_at<=clock_timestamp() THEN clock_timestamp()+interval '15 minutes' ELSE agentibe_auth_limits.until_at END RETURNING count`,
        [id],
      );
      if (rows[0].count > max)
        throw fail("Too many account attempts. Please try again later.", 429);
    }
  }
  async passwordWork(operation) {
    // Bound memory per process as well as the shared per-account/IP limit.
    if (this.passwordTasks >= 2)
      throw fail("Account service is busy. Please try again.", 429);
    this.passwordTasks++;
    try {
      return await operation();
    } finally {
      this.passwordTasks--;
    }
  }
  async enter(
    mode,
    input,
    addressOrDraft = "local",
    supplierAddress = "local",
    companyWebsites = [],
    registration = null,
  ) {
    if (
      !["signup", "login"].includes(mode) ||
      !input ||
      Array.isArray(input) ||
      Object.keys(input).some((k) => !(mode === "signup" && this.role === "buyer" ? ["email", "password", "referralCode", "referralConfirmed"] : ["email", "password"]).includes(k))
    )
      throw fail("Invalid account request.");
    const email = emailOf(input.email),
      password = input.password;
    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== "string" ||
      password.length > 128
    )
      throw fail("Enter your email and password.");
    if (mode === "signup" && !passwordValid(password))
      throw fail("Use a password of 15–128 characters.");
    const buyerReferral=this.role==='buyer'&&mode==='signup'?confirmedAccountReferral(input):null;
    let profile = buyerReferral ? {accountReferral:buyerReferral} : null,
      draftToken = null;
    if (this.role === "supplier") {
      companyEmail(
        email,
        mode === "signup"
          ? companyWebsites
          : ["https://" + email.split("@")[1]],
      );
      if (mode === "signup") {
        if (
          typeof addressOrDraft !== "string" ||
          !/^[a-f0-9]{64}$/.test(addressOrDraft)
        )
          throw fail("Supplier draft is required.");
        draftToken = addressOrDraft;
        profile = registration
          ? validateSupplierRegistration(registration)
          : null;
        if (!profile || profile.email !== email)
          throw fail("Complete supplier registration before signing up.");
      }
    }
    await this.limit(
      this.role === "supplier" ? supplierAddress : addressOrDraft,
      email,
    );
    return this.passwordWork(async () => {
      const existing = (
        await this.store.pool.query(
          "SELECT * FROM agentibe_users WHERE role=$1 AND email=$2",
          [this.role, email],
        )
      ).rows[0];
      if (mode === "signup") {
        if (existing)
          throw fail("Account could not be created. Try signing in.");
        const salt = randomBytes(16).toString("hex"),
          value = await derive(password, salt, 64, options),
          id = this.role + "-" + randomBytes(16).toString("hex");
        try {
          return await this.store.transaction(async (client) => {
            if(this.role==='supplier')await assertSupplierRegistrationAllowed(client,email,[profile.companyWebsite,...companyWebsites]);
            const { rows } = await client.query(
              "INSERT INTO agentibe_users(id,role,email,salt,password_hash,draft_token,registration) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb) RETURNING *",
              [
                id,
                this.role,
                email,
                salt,
                value.toString("hex"),
                draftToken,
                profile
                  ? JSON.stringify({
                      ...profile,
                      ...(this.role==='supplier'?{termsAcceptedAt:new Date().toISOString()}:{}),
                    })
                  : null,
              ],
            );
            if (this.role === "supplier" && this.onRegistered)
              await this.onRegistered(rows[0], { client });
            return this.issueLocked(rows[0], client);
          });
        } catch (error) {
          if (error.code === "23505")
            throw fail("Account could not be created. Try signing in.");
          throw error;
        }
      }
      const value = await derive(
          password,
          existing?.salt || "nonexistent-account-salt",
          64,
          options,
        ),
        stored = Buffer.from(existing?.password_hash || "", "hex");
      if (
        !existing ||
        stored.length !== value.length ||
        !timingSafeEqual(value, stored)
      )
        throw denied();
      return this.store.transaction(async (client) => {
        const current = await this.user(existing.id, { client, lock: true });
        if (
          !current ||
          current.password_hash !== existing.password_hash ||
          current.salt !== existing.salt
        )
          throw denied();
        return this.role==='supplier'&&this.secondFactor?this.secondFactor.afterPassword(current,client):this.issueLocked(current,client);
      });
    });
  }
  async claimed(token) {
    if (!tokenValid(token) || this.role !== "supplier") return false;
    return !!(
      await this.store.pool.query(
        "SELECT 1 FROM agentibe_users WHERE role='supplier' AND draft_token=$1",
        [token],
      )
    ).rowCount;
  }
  async registration(userId) {
    return (await this.user(userId))?.registration || null;
  }
  async changePassword(id, currentPassword, newPassword) {
    if (
      !passwordValid(newPassword) ||
      typeof currentPassword !== "string" ||
      currentPassword.length > 128
    )
      throw fail(
        "Use your current password and a new password of 15–128 characters.",
      );
    const user = await this.user(id);
    if (!user) throw denied();
    await this.limit("password:" + id, user.email);
    return this.passwordWork(async () => {
      const value = await derive(currentPassword, user.salt, 64, options),
        stored = Buffer.from(user.password_hash, "hex");
      if (stored.length !== value.length || !timingSafeEqual(value, stored))
        throw denied();
      const salt = randomBytes(16).toString("hex"),
        next = await derive(newPassword, salt, 64, options);
      return this.store.transaction(async (client) => {
        const current = await this.user(id, { client, lock: true });
        if (
          !current ||
          current.password_hash !== user.password_hash ||
          current.salt !== user.salt
        )
          throw denied();
        await client.query(
          "UPDATE agentibe_users SET salt=$2,password_hash=$3 WHERE id=$1",
          [id, salt, next.toString("hex")],
        );
        if(this.role==='buyer')await client.query('INSERT INTO buyer_recommendation_security(buyer_id,reset_at) VALUES($1,$2) ON CONFLICT(buyer_id) DO UPDATE SET reset_at=excluded.reset_at',[user.id,Date.now()]);
        await client.query("DELETE FROM agentibe_sessions WHERE user_id=$1", [
          id,
        ]);
        await client.query(
          "UPDATE agentibe_password_resets SET used_at=clock_timestamp() WHERE user_id=$1 AND used_at IS NULL",
          [id],
        );
        if(this.onPasswordChanged)await this.onPasswordChanged(client,user,digest(salt));
        return { changed: true, signedOut: true };
      });
    });
  }
  // Internal mail-service entry point; never return this token in a public
  // password-recovery HTTP response. Only its digest is persisted.
  async createPasswordReset(userId, {client: transactionClient=null}={}) {
    const transact=transactionClient?operation=>operation(transactionClient):this.store.transaction.bind(this.store);
    return transact(async (client) => {
      const user = await this.user(userId, { client, lock: true });
      if (!user) throw denied();
      const token = randomBytes(32).toString("hex");
      await client.query(
        "UPDATE agentibe_password_resets SET used_at=clock_timestamp() WHERE user_id=$1 AND used_at IS NULL",
        [userId],
      );
      await client.query(
        "INSERT INTO agentibe_password_resets(token_hash,user_id,issued_salt,expires_at) VALUES($1,$2,$3,clock_timestamp()+interval '30 minutes')",
        [digest(token), userId, user.salt],
      );
      return { token, email: user.email };
    });
  }
  async resetPassword(
    { token, newPassword, confirmPassword },
    address = "local",
  ) {
    const invalid = () =>
      fail("This reset link is invalid or has expired. Request a new link.");
    if (!tokenValid(token)) throw invalid();
    if (!passwordValid(newPassword) || newPassword !== confirmPassword)
      throw fail("Use a password of 15–128 characters and enter it twice.");
    await this.limit("reset:" + address, "reset:" + digest(token));
    const row = (
      await this.store.pool.query(
        "SELECT r.* FROM agentibe_password_resets r JOIN agentibe_users u ON u.id=r.user_id WHERE r.token_hash=$1 AND u.role=$2 AND r.used_at IS NULL AND r.expires_at>clock_timestamp()",
        [digest(token), this.role],
      )
    ).rows[0];
    if (!row) throw invalid();
    return this.passwordWork(async () => {
      const salt = randomBytes(16).toString("hex"),
        next = await derive(newPassword, salt, 64, options);
      return this.store.transaction(async (client) => {
        // Same lock order as password changes: user, then reset records.
        const user = await this.user(row.user_id, { client, lock: true });
        if (!user || user.salt !== row.issued_salt) throw invalid();
        const current = (
          await client.query(
            "SELECT * FROM agentibe_password_resets WHERE token_hash=$1 AND used_at IS NULL AND expires_at>clock_timestamp() FOR UPDATE",
            [digest(token)],
          )
        ).rows[0];
        if (!current) throw invalid();
        await client.query(
          "UPDATE agentibe_users SET salt=$2,password_hash=$3 WHERE id=$1",
          [user.id, salt, next.toString("hex")],
        );
        if(this.role==='buyer')await client.query('INSERT INTO buyer_recommendation_security(buyer_id,reset_at) VALUES($1,$2) ON CONFLICT(buyer_id) DO UPDATE SET reset_at=excluded.reset_at',[user.id,Date.now()]);
        await client.query("DELETE FROM agentibe_sessions WHERE user_id=$1", [
          user.id,
        ]);
        await client.query(
          "UPDATE agentibe_password_resets SET used_at=clock_timestamp() WHERE user_id=$1 AND used_at IS NULL",
          [user.id],
        );
        if(this.onPasswordChanged)await this.onPasswordChanged(client,user,digest(salt));
        return { changed: true, signedOut: true };
      });
    });
  }
  async google(profile, referralInput={}) {
    const accountReferral=confirmedAccountReferral(referralInput);
    if (this.role !== "buyer")
      throw fail("Google sign-in is for buyers only.", 403);
    const email = emailOf(profile?.email);
    if (
      typeof profile?.sub !== "string" ||
      !profile.sub ||
      profile.sub.length > 255 ||
      profile.email_verified !== true ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    )
      throw fail("Google did not verify this email.");
    return this.store.transaction(async (client) => {
      // Serialize Google/email linking, including the initially absent row.
      const locks = [
        digest("email:" + email),
        digest("sub:" + profile.sub),
      ].sort();
      for (const key of locks)
        await client.query(
          "SELECT pg_advisory_xact_lock(hashtextextended($1,0))",
          [key],
        );
      let user = (
        await client.query(
          "SELECT * FROM agentibe_users WHERE role='buyer' AND google_sub=$1 FOR UPDATE",
          [profile.sub],
        )
      ).rows[0];
      if (!user) {
        user = (
          await client.query(
            "SELECT * FROM agentibe_users WHERE role='buyer' AND email=$1 FOR UPDATE",
            [email],
          )
        ).rows[0];
        const authoritative =
          /@(?:gmail|googlemail)\.com$/.test(email) ||
          (typeof profile.hd === "string" &&
            profile.hd.toLowerCase() === email.split("@")[1]);
        if (
          user &&
          (!authoritative ||
            (user.google_sub && user.google_sub !== profile.sub))
        )
          throw fail("Use your existing sign-in method for this account.");
        if (user) {
          user = (
            await client.query(
              "UPDATE agentibe_users SET google_sub=$2,email_verified=true WHERE id=$1 RETURNING *",
              [user.id, profile.sub],
            )
          ).rows[0];
        } else
          user = (
            await client.query(
              "INSERT INTO agentibe_users(id,role,email,salt,password_hash,google_sub,email_verified,registration) VALUES($1,'buyer',$2,'','',$3,true,$4::jsonb) RETURNING *",
              ["buyer-" + randomBytes(16).toString("hex"), email, profile.sub,JSON.stringify({accountReferral})],
            )
          ).rows[0];
      }
      if (user.password_hash) {
        await client.query(
          "UPDATE agentibe_users SET salt='',password_hash='' WHERE id=$1",
          [user.id],
        );
        if(this.role==='buyer')await client.query('INSERT INTO buyer_recommendation_security(buyer_id,reset_at) VALUES($1,$2) ON CONFLICT(buyer_id) DO UPDATE SET reset_at=excluded.reset_at',[user.id,Date.now()]);
        await client.query("DELETE FROM agentibe_sessions WHERE user_id=$1", [
          user.id,
        ]);
      }
      return this.issueLocked({ ...user, email_verified: true }, client);
    });
  }
  async guestUsed(token) {
    if (this.role !== "buyer" || !tokenValid(token)) return false;
    return !!(
      await this.store.pool.query(
        "SELECT 1 FROM agentibe_buyer_guests WHERE token_hash=$1",
        [digest(token)],
      )
    ).rowCount;
  }
  // Search request content is not persisted: history lives on the buyer
  // device. Guests keep only an opaque one-search marker.
  async recordSearch(request, user, guestToken) {
    if (this.role !== "buyer") throw fail("Buyer account required.", 403);
    if (user) {
      if (!(await this.user(user.id))) throw denied();
      return;
    }
    if (!tokenValid(guestToken)) throw fail("A guest session is required.");
    const { rowCount } = await this.store.pool.query(
      "INSERT INTO agentibe_buyer_guests(token_hash,request) VALUES($1,'{}'::jsonb) ON CONFLICT DO NOTHING",
      [digest(guestToken)],
    );
    if (!rowCount) throw fail("Sign in to continue searching.", 401);
  }
  async clearSearchData({ userId, guest }) {
    const removed = userId
      ? (
          await this.store.pool.query(
            "DELETE FROM agentibe_buyer_history WHERE user_id=$1",
            [userId],
          )
        ).rowCount
      : 0;
    const scrubbed = tokenValid(guest)
      ? (
          await this.store.pool.query(
            "UPDATE agentibe_buyer_guests SET request='{}'::jsonb WHERE token_hash=$1",
            [digest(guest)],
          )
        ).rowCount
      : 0;
    return { history: removed, guestContent: scrubbed };
  }
  async claimGuest(token, userId) {
    if (this.role !== "buyer" || !tokenValid(token)) return;
    await this.store.transaction(async (client) => {
      if (!(await this.user(userId, { client, lock: true }))) throw denied();
      const { rows } = await client.query(
        "UPDATE agentibe_buyer_guests SET claimed=true WHERE token_hash=$1 AND claimed=false RETURNING request,created_at",
        [digest(token)],
      );
      if (rows.length && rows[0].request?.searchPhrase)
        await client.query(
          "INSERT INTO agentibe_buyer_history(id,user_id,request,created_at) VALUES($1,$2,$3::jsonb,$4)",
          [
            randomBytes(16).toString("hex"),
            userId,
            JSON.stringify(rows[0].request),
            rows[0].created_at,
          ],
        );
    });
  }
  async history(userId) {
    if (!(await this.user(userId))) throw denied();
    const { rows } = await this.store.pool.query(
      "SELECT id,request,created_at FROM agentibe_buyer_history WHERE user_id=$1 ORDER BY sequence DESC LIMIT 30",
      [userId],
    );
    return rows
      .map((row) => ({
        id: row.id,
        request: row.request,
        createdAt: row.created_at.getTime(),
      }))
      .filter((row) => row.request?.searchPhrase);
  }
}
