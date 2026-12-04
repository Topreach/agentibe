import { BuyerAuth } from "./buyer-auth.mjs";
import {
  randomBytes,
  createHash,
  createCipheriv,
  createDecipheriv,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { TOTP, Secret } from "otpauth";
import QRCode from "qrcode";

const derive = promisify(scrypt),
  options = { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 };
const hash = (value) =>
  createHash("sha256").update(String(value)).digest("hex");
const fail = (message, status = 400) =>
  Object.assign(Error(message), { status });
const validToken = (value) =>
  typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
export const adminRoles = Object.freeze({
  owner: [
    "security",
    "overview",
    "suppliers",
    "buyers",
    "support",
    "complaints",
    "queries",
    "connections",
    "finance",
    "attribution",
    "email",
    "configuration",
    "reviews",
    "audit",
    "operators",
  ],
  operations: [
    "security",
    "overview",
    "suppliers",
    "buyers",
    "support",
    "complaints",
    "queries",
    "connections",
    "attribution",
    "reviews",
  ],
  support: [
    "security",
    "overview",
    "suppliers",
    "buyers",
    "support",
    "complaints",
    "queries",
    "email",
  ],
  finance: ["security", "overview", "suppliers", "finance", "attribution"],
  auditor: [
    "security",
    "overview",
    "suppliers",
    "buyers",
    "support",
    "complaints",
    "queries",
    "connections",
    "finance",
    "attribution",
    "email",
    "configuration",
    "reviews",
    "audit",
  ],
});

export class AdminAuth extends BuyerAuth {
  constructor({
    file,
    keyFile,
    clock = () => Date.now(),
    requireMfa = process.env.NODE_ENV === "production",
    idleMs = 30 * 60000,
  } = {}) {
    super({ file, clock });
    this.requireMfa = requireMfa;
    this.idleMs = idleMs;
    this.db
      .exec(`CREATE TABLE IF NOT EXISTS admin_stepup_sessions(token_hash TEXT PRIMARY KEY,verified_at INTEGER NOT NULL);
   CREATE TABLE IF NOT EXISTS admin_identity(user_id TEXT PRIMARY KEY,operator_role TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,version INTEGER NOT NULL DEFAULT 1);
   CREATE TABLE IF NOT EXISTS admin_factors(user_id TEXT PRIMARY KEY,secret TEXT NOT NULL,last_counter INTEGER NOT NULL DEFAULT -1);
   CREATE TABLE IF NOT EXISTS admin_challenges(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,purpose TEXT NOT NULL,version INTEGER NOT NULL,expires INTEGER NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,secret TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS admin_session_security(token_hash TEXT PRIMARY KEY,version INTEGER NOT NULL,verified INTEGER NOT NULL,last_seen INTEGER NOT NULL);
   CREATE TABLE IF NOT EXISTS admin_recovery_codes(user_id TEXT NOT NULL,code_hash TEXT NOT NULL,used INTEGER,PRIMARY KEY(user_id,code_hash));
   CREATE TABLE IF NOT EXISTS admin_security_limits(id TEXT PRIMARY KEY,n INTEGER NOT NULL,until_at INTEGER NOT NULL);
   CREATE TABLE IF NOT EXISTS admin_security_audit(id INTEGER PRIMARY KEY,user_id TEXT,action TEXT NOT NULL,at INTEGER NOT NULL);
   CREATE TABLE IF NOT EXISTS admin_password_resets(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,version INTEGER NOT NULL,expires INTEGER NOT NULL,used INTEGER,status TEXT NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,next_at INTEGER NOT NULL DEFAULT 0,data TEXT NOT NULL);
   INSERT OR IGNORE INTO admin_identity(user_id,operator_role) SELECT id,'owner' FROM buyer_users;`);
    const name = file instanceof URL ? fileURLToPath(file) : file;
    if (name === ":memory:") this.key = randomBytes(32);
    else {
      const path =
        keyFile || process.env.AGENTIBE_ADMIN_KEY_FILE || name + ".key";
      try {
        this.key = readFileSync(path);
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
        if (
          this.db.prepare("SELECT 1 FROM admin_factors LIMIT 1").get() ||
          this.db
            .prepare(
              "SELECT 1 FROM admin_password_resets WHERE data<>'{}' LIMIT 1",
            )
            .get()
        )
          throw fail(
            "Admin vault key is missing. Restore the matching protected key; do not generate a replacement.",
          );
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, randomBytes(32), { flag: "wx", mode: 0o600 });
        this.key = readFileSync(path);
      }
      if (this.key.length !== 32)
        throw fail("Invalid admin security vault key.");
    }
  }
  challengeHash(value) {
    return hash(value);
  }
  seal(aad, value) {
    const iv = randomBytes(12),
      cipher = createCipheriv("aes-256-gcm", this.key, iv);
    cipher.setAAD(Buffer.from(aad));
    const data = Buffer.concat([
      cipher.update(JSON.stringify(value)),
      cipher.final(),
    ]);
    return JSON.stringify({
      iv: iv.toString("hex"),
      tag: cipher.getAuthTag().toString("hex"),
      data: data.toString("hex"),
    });
  }
  open(aad, value) {
    const row = JSON.parse(value),
      decipher = createDecipheriv(
        "aes-256-gcm",
        this.key,
        Buffer.from(row.iv, "hex"),
      );
    decipher.setAAD(Buffer.from(aad));
    decipher.setAuthTag(Buffer.from(row.tag, "hex"));
    return JSON.parse(
      Buffer.concat([
        decipher.update(Buffer.from(row.data, "hex")),
        decipher.final(),
      ]).toString("utf8"),
    );
  }
  audit(userId, action) {
    this.db
      .prepare(
        "INSERT INTO admin_security_audit(user_id,action,at) VALUES(?,?,?)",
      )
      .run(userId || null, action, this.clock());
  }
  identity(id) {
    return this.db
      .prepare("SELECT * FROM admin_identity WHERE user_id=?")
      .get(id);
  }
  factor(id) {
    return this.db
      .prepare("SELECT * FROM admin_factors WHERE user_id=?")
      .get(id);
  }
  publicUser(user) {
    if (!user) return null;
    const meta = this.identity(user.id);
    return {
      id: user.id,
      email: user.email,
      role: "admin",
      operatorRole: meta?.operator_role || "owner",
      permissions: adminRoles[meta?.operator_role || "owner"] || [],
      readOnly: meta?.operator_role === "auditor",
      mfaEnabled: !!this.factor(user.id),
    };
  }
  google() {
    throw fail("Google sign-in is available for buyers only.", 403);
  }
  limitKey(key, max, period) {
    this.db
      .prepare("DELETE FROM admin_security_limits WHERE until_at<?")
      .run(this.clock());
    const id = hash(key);
    const old = this.db
      .prepare("SELECT * FROM admin_security_limits WHERE id=?")
      .get(id);
    if (old && old.n >= max)
      throw fail("Too many attempts. Try again later.", 429);
    this.db
      .prepare(
        "INSERT INTO admin_security_limits VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET n=excluded.n",
      )
      .run(id, (old?.n || 0) + 1, old?.until_at || this.clock() + period);
  }
  async verifyPassword(email, password, address = "local") {
    email = String(email || "")
      .trim()
      .toLowerCase();
    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== "string" ||
      password.length > 128
    )
      throw fail("Enter your email and password.");
    this.limitKey("address:" + address, 200, 900000);
    this.limitKey("password:" + email, 10, 900000);
    if (this.busy)
      throw fail("Authentication is busy. Try again shortly.", 429);
    this.busy = true;
    try {
      const user = this.db
        .prepare("SELECT * FROM buyer_users WHERE email=?")
        .get(email);
      const value = await derive(
          password,
          user?.salt || "nonexistent-admin",
          64,
          options,
        ),
        stored = Buffer.from(user?.password_hash || "", "hex");
      if (
        !user ||
        stored.length !== value.length ||
        !timingSafeEqual(value, stored) ||
        !this.identity(user.id)?.active
      ) {
        this.audit(user?.id, "password_rejected");
        throw fail("Email or password is incorrect.", 401);
      }
      this.db
        .prepare("DELETE FROM admin_security_limits WHERE id=?")
        .run(hash("password:" + email));
      return user;
    } finally {
      this.busy = false;
    }
  }
  async create(email, password, operatorRole = "operations") {
    if (!Object.hasOwn(adminRoles, operatorRole))
      throw fail("Choose a supported operator role.");
    const first = !this.db
      .prepare("SELECT 1 FROM admin_identity LIMIT 1")
      .get();
    const result = await super.enter(
      "signup",
      { email, password },
      "operator-provisioning",
    );
    this.db
      .prepare("INSERT OR REPLACE INTO admin_identity VALUES(?,?,1,1)")
      .run(result.user.id, first ? "owner" : operatorRole);
    this.audit(result.user.id, "operator_provisioned");
    return {
      ...result,
      user: this.publicUser(
        this.db
          .prepare("SELECT * FROM buyer_users WHERE id=?")
          .get(result.user.id),
      ),
    };
  }
  issue(user, { verified = false } = {}) {
    const result = super.issue(user),
      meta = this.identity(user.id);
    this.db
      .prepare(
        "DELETE FROM admin_session_security WHERE token_hash NOT IN (SELECT token_hash FROM buyer_sessions)",
      )
      .run();
    this.db
      .prepare(
        "DELETE FROM admin_stepup_sessions WHERE token_hash NOT IN (SELECT token_hash FROM buyer_sessions)",
      )
      .run();
    this.db
      .prepare("INSERT OR REPLACE INTO admin_session_security VALUES(?,?,?,?)")
      .run(
        hash(result.token),
        meta?.version || 1,
        verified ? 1 : 0,
        this.clock(),
      );
    this.db
      .prepare("INSERT OR REPLACE INTO admin_stepup_sessions VALUES(?,?)")
      .run(hash(result.token), this.clock());
    return result;
  }
  session(token) {
    const user = super.session(token);
    if (!user) return null;
    const meta = this.identity(user.id),
      security = this.db
        .prepare("SELECT * FROM admin_session_security WHERE token_hash=?")
        .get(hash(token));
    if (!meta?.active) return null;
    if (!security) {
      if (this.requireMfa || this.factor(user.id)) return null;
      this.db
        .prepare("INSERT INTO admin_session_security VALUES(?,?,0,?)")
        .run(hash(token), meta.version, this.clock());
    } else if (
      security.version !== meta.version ||
      security.last_seen + this.idleMs <= this.clock() ||
      ((this.requireMfa || this.factor(user.id)) && !security.verified)
    ) {
      this.logout(token);
      return null;
    }
    if (this.requireMfa && !this.factor(user.id)) return null;
    return user;
  }
  requireRecent(token) {
    const row = this.db
      .prepare(
        "SELECT verified_at FROM admin_stepup_sessions WHERE token_hash=?",
      )
      .get(hash(token));
    if (!row || row.verified_at < this.clock() - 300000)
      throw Object.assign(
        fail(
          "Confirm your password and authenticator before this protected change.",
          428,
        ),
        { reauthRequired: true },
      );
  }
  async reauthenticate(token, password, code) {
    const user = await this.stepUp(token, password, code);
    this.db
      .prepare("INSERT OR REPLACE INTO admin_stepup_sessions VALUES(?,?)")
      .run(hash(token), this.clock());
    this.audit(user.id, "sensitive_change_reauthenticated");
    return { verified: true };
  }
  touchSession(token) {
    const user = this.session(token);
    if (!user) throw fail("Admin sign-in required.", 401);
    this.db
      .prepare(
        "UPDATE admin_session_security SET last_seen=? WHERE token_hash=?",
      )
      .run(this.clock(), hash(token));
    return user;
  }
  logout(token) {
    super.logout(token);
    if (validToken(token))
      this.db
        .prepare("DELETE FROM admin_stepup_sessions WHERE token_hash=?")
        .run(hash(token));
    if (validToken(token))
      this.db
        .prepare("DELETE FROM admin_session_security WHERE token_hash=?")
        .run(hash(token));
  }
  challenge(user, purpose, secret = {}) {
    const token = randomBytes(32).toString("hex"),
      meta = this.identity(user.id);
    this.db
      .prepare("DELETE FROM admin_challenges WHERE expires<? OR user_id=?")
      .run(this.clock(), user.id);
    this.db
      .prepare("INSERT INTO admin_challenges VALUES(?,?,?,?,?,0,?)")
      .run(
        hash(token),
        user.id,
        purpose,
        meta.version,
        this.clock() + 300000,
        this.seal("challenge:" + hash(token), secret),
      );
    return token;
  }
  readChallenge(token, purpose) {
    const row =
      validToken(token) &&
      this.db
        .prepare("SELECT * FROM admin_challenges WHERE token_hash=?")
        .get(hash(token));
    const meta = row && this.identity(row.user_id);
    if (
      !row ||
      row.expires <= this.clock() ||
      row.attempts >= 5 ||
      !meta?.active ||
      row.version !== meta.version ||
      (purpose && row.purpose !== purpose)
    )
      throw fail("This verification expired. Sign in again.", 401);
    return row;
  }
  totp(user, secret) {
    return new TOTP({
      issuer: "Agentibe Admin",
      label: user.email,
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret: Secret.fromBase32(secret),
    });
  }
  async login(input, address) {
    if (
      !input ||
      Object.keys(input).some((k) => !["email", "password"].includes(k))
    )
      throw fail("Invalid account request.");
    const user = await this.verifyPassword(
      input.email,
      input.password,
      address,
    );
    if (this.factor(user.id))
      return { challengeToken: this.challenge(user, "login"), next: "verify" };
    if (this.requireMfa)
      return {
        challengeToken: this.challenge(user, "enroll", {
          secret: new Secret({ size: 20 }).base32,
        }),
        next: "enroll",
      };
    this.audit(user.id, "password_login");
    return this.issue(user);
  }
  async enter(mode, input, address = "local") {
    if (mode === "signup") return this.create(input.email, input.password);
    if (mode !== "login") throw fail("Invalid account mode.");
    return this.login(input, address);
  }
  async enrollment(token) {
    const row = this.readChallenge(token, "enroll"),
      user = this.db
        .prepare("SELECT * FROM buyer_users WHERE id=?")
        .get(row.user_id),
      secret = this.open("challenge:" + hash(token), row.secret).secret,
      uri = this.totp(user, secret).toString();
    return {
      secret,
      qr: await QRCode.toDataURL(uri, {
        width: 224,
        margin: 2,
        errorCorrectionLevel: "M",
      }),
      expiresAt: new Date(row.expires).toISOString(),
    };
  }
  checkFactor(id, code, { allowRecovery = true } = {}) {
    const row = this.factor(id);
    if (!row) throw fail("Set up your authenticator first.", 403);
    this.limitKey("factor:" + id, 10, 900000);
    const value = String(code || "")
      .replace(/[\s-]/g, "")
      .toUpperCase();
    if (/^\d{6}$/.test(value)) {
      const user = this.db
          .prepare("SELECT * FROM buyer_users WHERE id=?")
          .get(id),
        secret = this.open("factor:" + id, row.secret).secret,
        otp = this.totp(user, secret),
        delta = otp.validate({
          token: value,
          timestamp: this.clock(),
          window: 1,
        });
      if (delta !== null) {
        const counter = Math.floor(this.clock() / 30000) + delta;
        const updated = this.db
          .prepare(
            "UPDATE admin_factors SET last_counter=? WHERE user_id=? AND last_counter<?",
          )
          .run(counter, id, counter);
        if (updated.changes) {
          this.db
            .prepare("DELETE FROM admin_security_limits WHERE id=?")
            .run(hash("factor:" + id));
          return { recoveryUsed: false };
        }
      }
    } else if (allowRecovery && /^[A-F0-9]{32}$/.test(value)) {
      const used = this.db
        .prepare(
          "UPDATE admin_recovery_codes SET used=? WHERE user_id=? AND code_hash=? AND used IS NULL",
        )
        .run(this.clock(), id, hash(value));
      if (used.changes) {
        this.db
          .prepare("DELETE FROM admin_security_limits WHERE id=?")
          .run(hash("factor:" + id));
        this.audit(id, "recovery_code_used");
        return { recoveryUsed: true };
      }
    }
    this.audit(id, "factor_rejected");
    throw fail(
      "Code is invalid or already used. Enter a fresh authenticator code or unused recovery code.",
      401,
    );
  }
  verifyChallenge(token, code) {
    const row = this.readChallenge(token, "login");
    this.db
      .prepare(
        "UPDATE admin_challenges SET attempts=attempts+1 WHERE token_hash=?",
      )
      .run(hash(token));
    const result = this.checkFactor(row.user_id, code);
    const current = this.readChallengeAfterFactor(token, row);
    this.db
      .prepare("DELETE FROM admin_challenges WHERE token_hash=?")
      .run(hash(token));
    const user = this.db
      .prepare("SELECT * FROM buyer_users WHERE id=?")
      .get(current.user_id);
    this.audit(user.id, "mfa_login");
    return { ...this.issue(user, { verified: true }), ...result };
  }
  readChallengeAfterFactor(token, row) {
    const current = this.db
      .prepare("SELECT * FROM admin_challenges WHERE token_hash=?")
      .get(hash(token));
    if (
      !current ||
      current.expires <= this.clock() ||
      !this.identity(row.user_id)?.active ||
      this.identity(row.user_id).version !== row.version
    )
      throw fail("Verification expired. Sign in again.", 401);
    return current;
  }
  recoveryCodes(id) {
    this.db.prepare("DELETE FROM admin_recovery_codes WHERE user_id=?").run(id);
    const codes = Array.from({ length: 10 }, () =>
      randomBytes(16).toString("hex").toUpperCase(),
    );
    for (const code of codes)
      this.db
        .prepare("INSERT INTO admin_recovery_codes VALUES(?,?,NULL)")
        .run(id, hash(code));
    return codes.map((s) => s.match(/.{1,8}/g).join("-"));
  }
  invalidate(id) {
    this.db
      .prepare(
        "DELETE FROM admin_stepup_sessions WHERE token_hash IN (SELECT token_hash FROM buyer_sessions WHERE user_id=?)",
      )
      .run(id);
    this.db
      .prepare(
        "DELETE FROM admin_session_security WHERE token_hash IN (SELECT token_hash FROM buyer_sessions WHERE user_id=?)",
      )
      .run(id);
    this.db.prepare("DELETE FROM buyer_sessions WHERE user_id=?").run(id);
    this.db.prepare("DELETE FROM admin_challenges WHERE user_id=?").run(id);
  }
  completeEnrollment(token, code) {
    const row = this.readChallenge(token, "enroll");
    this.db
      .prepare(
        "UPDATE admin_challenges SET attempts=attempts+1 WHERE token_hash=?",
      )
      .run(hash(token));
    const user = this.db
        .prepare("SELECT * FROM buyer_users WHERE id=?")
        .get(row.user_id),
      secret = this.open("challenge:" + hash(token), row.secret).secret,
      otp = this.totp(user, secret),
      delta = /^\d{6}$/.test(String(code))
        ? otp.validate({
            token: String(code),
            timestamp: this.clock(),
            window: 1,
          })
        : null;
    if (delta === null)
      throw fail("Enter the current six-digit authenticator code.", 401);
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.readChallengeAfterFactor(token, row);
      this.db
        .prepare("INSERT OR REPLACE INTO admin_factors VALUES(?,?,?)")
        .run(
          user.id,
          this.seal("factor:" + user.id, { secret }),
          Math.floor(this.clock() / 30000) + delta,
        );
      this.db
        .prepare("UPDATE admin_identity SET version=version+1 WHERE user_id=?")
        .run(user.id);
      this.invalidate(user.id);
      const recoveryCodes = this.recoveryCodes(user.id);
      this.audit(user.id, "authenticator_enabled");
      const result = this.issue(user, { verified: true });
      this.db.exec("COMMIT");
      return { ...result, recoveryCodes };
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  async stepUp(token, password, code) {
    const user = this.session(token);
    if (!user) throw fail("Admin sign-in required.", 401);
    await this.verifyPassword(user.email, password, "step-up:" + user.id);
    if (this.factor(user.id)) this.checkFactor(user.id, code);
    if (!this.session(token)) throw fail("Admin session expired.", 401);
    return user;
  }
  async startEnrollment(token, password, code) {
    const user = await this.stepUp(token, password, code);
    return {
      challengeToken: this.challenge(user, "enroll", {
        secret: new Secret({ size: 20 }).base32,
      }),
      next: "enroll",
    };
  }
  securitySnapshot(token) {
    const user = this.session(token);
    if (!user) throw fail("Admin sign-in required.", 401);
    const current = hash(token),
      meta = this.identity(user.id);
    return {
      email: user.email,
      operatorRole: meta.operator_role,
      permissions: adminRoles[meta.operator_role],
      googleSignIn: false,
      publicRegistration: false,
      mfaImplemented: true,
      mfaRequired: this.requireMfa,
      mfaEnabled: !!this.factor(user.id),
      recoveryImplemented: true,
      recoveryCodesRemaining: this.db
        .prepare(
          "SELECT COUNT(*) AS n FROM admin_recovery_codes WHERE user_id=? AND used IS NULL",
        )
        .get(user.id).n,
      sessions: this.db
        .prepare(
          "SELECT s.token_hash,s.expires_at FROM buyer_sessions s JOIN admin_session_security a ON a.token_hash=s.token_hash WHERE s.user_id=? AND s.expires_at>? AND a.version=? AND a.last_seen>? AND (?=0 OR a.verified=1) ORDER BY s.expires_at DESC LIMIT 100",
        )
        .all(
          user.id,
          this.clock(),
          meta.version,
          this.clock() - this.idleMs,
          this.requireMfa || this.factor(user.id) ? 1 : 0,
        )
        .map((row) => ({
          current: row.token_hash === current,
          expiresAt: new Date(row.expires_at).toISOString(),
        })),
      audit: this.db
        .prepare(
          "SELECT action,at FROM admin_security_audit WHERE user_id=? ORDER BY id DESC LIMIT 20",
        )
        .all(user.id)
        .map((row) => ({ ...row, at: new Date(row.at).toISOString() })),
    };
  }
  async revokeOtherSessions(token, password, code) {
    const user = await this.stepUp(token, password, code),
      current = hash(token);
    const result = this.db
      .prepare("DELETE FROM buyer_sessions WHERE user_id=? AND token_hash<>?")
      .run(user.id, current);
    this.db
      .prepare(
        "DELETE FROM admin_session_security WHERE token_hash NOT IN (SELECT token_hash FROM buyer_sessions)",
      )
      .run();
    this.db
      .prepare(
        "DELETE FROM admin_stepup_sessions WHERE token_hash NOT IN (SELECT token_hash FROM buyer_sessions)",
      )
      .run();
    this.audit(user.id, "other_sessions_revoked");
    return { revoked: Number(result.changes) };
  }
  async changePassword(token, input) {
    const user = await this.stepUp(token, input.password, input.code);
    await this.setPassword(user.id, input.newPassword, input.confirmPassword, {
      guard: () => {
        if (!this.session(token)) throw fail("Admin session expired.", 401);
      },
    });
    this.audit(user.id, "password_changed");
    return { signInRequired: true };
  }
  async setPassword(id, password, confirmation, { guard = () => {} } = {}) {
    if (
      typeof password !== "string" ||
      password.length < 15 ||
      password.length > 128 ||
      password !== confirmation
    )
      throw fail("Use matching passwords of 15–128 characters.");
    const version = this.identity(id)?.version,
      salt = randomBytes(16).toString("hex"),
      value = await derive(password, salt, 64, options);
    this.db.exec("BEGIN IMMEDIATE");
    try {
      if (!version || this.identity(id)?.version !== version)
        throw fail("Account changed. Try again.", 409);
      guard();
      this.db
        .prepare("UPDATE buyer_users SET salt=?,password_hash=? WHERE id=?")
        .run(salt, value.toString("hex"), id);
      this.db
        .prepare("UPDATE admin_identity SET version=version+1 WHERE user_id=?")
        .run(id);
      this.invalidate(id);
      this.db
        .prepare(
          "UPDATE admin_password_resets SET used=?,data=? WHERE user_id=?",
        )
        .run(this.clock(), "{}", id);
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  operators(token) {
    const user = this.session(token);
    if (!user || this.identity(user.id).operator_role !== "owner")
      throw fail("Owner permission required.", 403);
    return this.db
      .prepare(
        "SELECT u.id,u.email,m.operator_role AS operatorRole,m.active FROM buyer_users u JOIN admin_identity m ON m.user_id=u.id ORDER BY u.created_at LIMIT 200",
      )
      .all()
      .map((row) => ({
        ...row,
        active: !!row.active,
        mfaEnabled: !!this.factor(row.id),
      }));
  }
  async updateOperator(token, input) {
    const actor = this.session(token);
    if (!actor || this.identity(actor.id).operator_role !== "owner")
      throw fail("Owner permission required.", 403);
    await this.stepUp(token, input.password, input.code);
    if (
      input.confirm !== true ||
      !Object.hasOwn(adminRoles, input.operatorRole) ||
      typeof input.active !== "boolean"
    )
      throw fail("Confirm a supported operator role and active status.");
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const target = this.identity(input.id);
      if (!target) throw fail("Operator not found.", 404);
      if (input.id === actor.id && !input.active)
        throw fail("You cannot disable your current account.");
      const owners = this.db
        .prepare(
          "SELECT COUNT(*) AS n FROM admin_identity WHERE operator_role='owner' AND active=1",
        )
        .get().n;
      if (
        target.operator_role === "owner" &&
        target.active &&
        (!input.active || input.operatorRole !== "owner") &&
        owners <= 1
      )
        throw fail("Keep at least one active owner.");
      this.db
        .prepare(
          "UPDATE admin_identity SET operator_role=?,active=?,version=version+1 WHERE user_id=?",
        )
        .run(input.operatorRole, input.active ? 1 : 0, input.id);
      this.invalidate(input.id);
      this.audit(actor.id, "operator_permissions_changed");
      this.db.exec("COMMIT");
      return { updated: true, currentSessionRevoked: input.id === actor.id };
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  async requestRecovery(email, origin, configuration, address) {
    email = String(email || "")
      .trim()
      .toLowerCase();
    this.limitKey("recovery-address:" + address, 20, 3600000);
    this.limitKey("recovery:" + email, 3, 3600000);
    const response = {
      message:
        "If this admin account is eligible, a password reset link will be emailed. Authenticator verification remains required.",
    };
    const user = this.db
        .prepare("SELECT * FROM buyer_users WHERE email=?")
        .get(email),
      meta = user && this.identity(user.id);
    let url;
    try {
      url = new URL(
        configuration.read("general").data?.publicUrl ||
          process.env.AGENTIBE_PUBLIC_ORIGIN,
      );
      if (
        url.origin !== origin ||
        url.protocol !== "https:" ||
        url.pathname !== "/" ||
        url.username ||
        url.password ||
        url.search ||
        url.hash
      )
        return response;
    } catch {
      return response;
    }
    if (!user || !meta?.active || !configuration.mailStatus().outboundEnabled)
      return response;
    this.db
      .prepare("DELETE FROM admin_password_resets WHERE expires<? OR user_id=?")
      .run(this.clock(), user.id);
    const token = randomBytes(32).toString("hex"),
      key = hash(token);
    url.pathname = "/admin/reset-password";
    url.hash = "token=" + token;
    this.db
      .prepare(
        "INSERT INTO admin_password_resets VALUES(?,?,?,?,NULL,'queued',0,0,?)",
      )
      .run(
        key,
        user.id,
        meta.version,
        this.clock() + 30 * 60000,
        this.seal("reset:" + key, { to: email, url: url.href }),
      );
    this.audit(user.id, "password_reset_requested");
    return response;
  }
  async resetPassword(token, password, confirmation) {
    if (!validToken(token)) throw fail("Reset link is invalid or expired.");
    const key = hash(token),
      row = this.db
        .prepare("SELECT * FROM admin_password_resets WHERE token_hash=?")
        .get(key);
    if (
      !row ||
      row.used !== null ||
      row.expires <= this.clock() ||
      !this.identity(row.user_id)?.active ||
      this.identity(row.user_id).version !== row.version
    )
      throw fail("Reset link is invalid or expired.");
    this.limitKey("reset:" + key, 5, 3600000);
    await this.setPassword(row.user_id, password, confirmation, {
      guard: () => {
        const current = this.db
          .prepare("SELECT * FROM admin_password_resets WHERE token_hash=?")
          .get(key);
        if (
          !current ||
          current.used !== null ||
          current.expires <= this.clock() ||
          current.version !== row.version
        )
          throw fail("Reset link is invalid or expired.");
      },
    });
    this.audit(row.user_id, "password_reset_completed");
    return { signInRequired: true, mfaPreserved: true };
  }
  async processRecovery(configuration) {
    if (this.recoveryRunning || !configuration.mailStatus().outboundEnabled)
      return;
    this.recoveryRunning = true;
    try {
      this.db
        .prepare(
          "UPDATE admin_password_resets SET status='needs_review' WHERE status='sending' AND next_at<?",
        )
        .run(this.clock());
      const rows = this.db
        .prepare(
          "SELECT * FROM admin_password_resets WHERE used IS NULL AND status IN ('queued','retry') AND expires>? AND next_at<=? ORDER BY expires LIMIT 5",
        )
        .all(this.clock(), this.clock());
      for (const row of rows) {
        const claim = this.db
          .prepare(
            "UPDATE admin_password_resets SET status='sending',next_at=? WHERE token_hash=? AND status IN ('queued','retry')",
          )
          .run(this.clock() + 60000, row.token_hash);
        if (!claim.changes) continue;
        const meta = this.identity(row.user_id);
        if (!meta?.active || meta.version !== row.version) {
          this.db
            .prepare(
              "UPDATE admin_password_resets SET status='cancelled',data='{}' WHERE token_hash=?",
            )
            .run(row.token_hash);
          continue;
        }
        try {
          const data = this.open("reset:" + row.token_hash, row.data);
          await configuration.sendEmail({
            to: data.to,
            subject: "Reset your Agentibe administrator password",
            body:
              "A password reset was requested for your private Agentibe administrator account.\n\n" +
              data.url +
              "\n\nThis link expires in 30 minutes and can be used once. Your authenticator remains enabled. If you did not request this, ignore this email.",
            id: "admin-reset-" + row.token_hash.slice(0, 24),
          });
          this.db
            .prepare(
              "UPDATE admin_password_resets SET status='sent',data='{}' WHERE token_hash=?",
            )
            .run(row.token_hash);
        } catch (error) {
          this.db
            .prepare(
              "UPDATE admin_password_resets SET status=?,attempts=attempts+1,next_at=? WHERE token_hash=?",
            )
            .run(
              error.beforeSend && row.attempts < 2 ? "retry" : "needs_review",
              this.clock() + 120000,
              row.token_hash,
            );
          this.audit(row.user_id, "reset_delivery_needs_attention");
        }
      }
    } finally {
      this.recoveryRunning = false;
    }
  }
}
