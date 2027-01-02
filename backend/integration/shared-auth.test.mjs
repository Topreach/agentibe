import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { once } from "node:events";
import { SharedPostgres } from "../src/shared/postgres.mjs";
import { SharedAuth } from "../src/shared/auth.mjs";
import { registrationTerms } from "../src/supplier-registration.mjs";
import { createPreviewServer } from "../../scripts/dev-server.mjs";
const connectionString = process.env.AGENTIBE_TEST_PG_URL;
if (!connectionString) throw Error("Isolated test PostgreSQL required.");
const a = new SharedPostgres({ connectionString }),
  b = new SharedPostgres({ connectionString });
const buyer = new SharedAuth({ store: a, role: "buyer" }),
  other = new SharedAuth({ store: b, role: "buyer" }),
  supplier = new SharedAuth({ store: a, role: "supplier" });
await a.migrate();
await buyer.migrate();
test.after(async () => {
  await a.close();
  await b.close();
});
const password = "fixture-only-password-long-enough";
const email = () => randomUUID() + "@example.com";

test('confirmed account introductions persist across shared processes without becoming sale commissions',async()=>{
 const input={email:email(),password,referralCode:'agency-42',referralConfirmed:true};
 await assert.rejects(()=>buyer.enter('signup',{...input,referralConfirmed:false},'referral-invalid'));
 const signed=await buyer.enter('signup',input,'referral-signup');
 const loaded=other.publicUser(await other.session(signed.token));
 assert.equal(loaded.referrals.referredBy.code,'AGENCY-42');assert.equal(loaded.referrals.rewardsEnabled,false);
 await assert.rejects(()=>other.enter('login',input,'referral-login'));
 const login=await other.enter('login',{email:input.email,password},'referral-login');
 assert.equal(login.user.referrals.code,signed.user.referrals.code);
 const profile={email:'owner@referral-fixture.example',password,confirmPassword:password,companyName:'Referral Fixture',companyWebsite:'https://referral-fixture.example',representativeName:'Fixture Owner',position:'Owner',businessType:'ecommerce',offerings:'Chairs',country:'BH',termsAccepted:true,termsVersion:registrationTerms.version,referralCode:signed.user.referrals.code,referralConfirmed:true};
 const supplierSigned=await supplier.enter('signup',{email:profile.email,password},randomBytes(32).toString('hex'),'referral-supplier',[profile.companyWebsite],profile);
 const supplierOther=new SharedAuth({store:b,role:'supplier'});
 assert.equal(supplierOther.publicUser(await supplierOther.session(supplierSigned.token)).referrals.referredBy.code,signed.user.referrals.code);
});

test('shared Google referral is new-account only and survives a second process',async()=>{
 const profile={sub:'referral-'+randomUUID(),email:'referral-'+randomUUID()+'@gmail.com',email_verified:true};
 const signed=await buyer.google(profile,{referralCode:'agency-one',referralConfirmed:true});
 const repeated=await other.google(profile,{referralCode:'agency-two',referralConfirmed:true});
 assert.equal(repeated.user.id,signed.user.id);assert.equal(repeated.user.referrals.referredBy.code,'AGENCY-ONE');
});

test("real buyer HTTP sessions and history work across independent application servers", async () => {
  const one = createPreviewServer({ buyerService: buyer }),
    two = createPreviewServer({ buyerService: other });
  one.listen(0, "127.0.0.1");
  two.listen(0, "127.0.0.1");
  await Promise.all([once(one, "listening"), once(two, "listening")]);
  const origin1 = "http://127.0.0.1:" + one.address().port,
    origin2 = "http://127.0.0.1:" + two.address().port;
  try {
    const signup = await fetch(origin1 + "/api/buyer-signup", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin1 },
      body: JSON.stringify({ email: email(), password }),
    });
    assert.equal(signup.status, 200);
    const cookie = signup.headers.get("set-cookie").split(";")[0],
      result = await signup.json();
    assert.deepEqual(Object.keys(result.user).sort(), [
      "email",
      "emailVerified",
      "id",
      "referrals",
      "role",
    ]);
    let session = await fetch(origin2 + "/api/buyer-session", {
      headers: { Cookie: cookie },
    });
    assert.equal((await session.json()).user.id, result.user.id);
    await buyer.recordSearch({ searchPhrase: "laptop" }, result.user, null);
    const history = await fetch(origin2 + "/api/buyer-history", {
      headers: { Cookie: cookie },
    });
    assert.equal((await history.json()).history.length, 0);
    const logout = await fetch(origin2 + "/api/buyer-logout", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: origin2,
        Cookie: cookie,
      },
      body: "{}",
    });
    assert.equal(logout.status, 200);
    session = await fetch(origin1 + "/api/buyer-session", {
      headers: { Cookie: cookie },
    });
    assert.equal((await session.json()).user, null);
  } finally {
    await Promise.all([
      new Promise((resolve) => one.close(resolve)),
      new Promise((resolve) => two.close(resolve)),
    ]);
  }
});

test("supplier registration is atomic, company-only and isolated from buyer sessions and Google", async () => {
  const address = email(),
    draft = randomBytes(32).toString("hex");
  const profile = {
    email: address,
    password,
    confirmPassword: password,
    companyName: "Fixture company",
    companyWebsite: "https://example.com",
    representativeName: "Fixture Representative",
    position: "Owner",
    businessType: "services",
    offerings: "Web development",
    country: "BH",
    termsAccepted: true,
    termsVersion: registrationTerms.version,
  };
  const result = await supplier.enter(
    "signup",
    { email: address, password },
    draft,
    "supplier-fixture",
    ["https://example.com"],
    profile,
  );
  assert.equal(await buyer.session(result.token), null);
  assert.equal(await supplier.claimed(draft), true);
  assert.equal(
    (await supplier.registration(result.user.id)).companyName,
    "Fixture company",
  );
  assert.equal((await supplier.session(result.token)).id, result.user.id);
  await assert.rejects(
    supplier.google({ email: address, sub: "fixture", email_verified: true }),
    (e) => e.status === 403,
  );
  await assert.rejects(
    supplier.enter(
      "signup",
      { email: "fixture@gmail.com", password },
      randomBytes(32).toString("hex"),
      "supplier-fixture",
      ["https://example.com"],
      { ...profile, email: "fixture@gmail.com" },
    ),
  );
  await assert.rejects(
    supplier.enter(
      "signup",
      { email: email(), password },
      draft,
      "supplier-fixture",
      ["https://example.com"],
      { ...profile, email: email() },
    ),
  );
  const row = await a.pool.query(
    "SELECT count(*) AS count FROM agentibe_users WHERE draft_token=$1",
    [draft],
  );
  assert.equal(row.rows[0].count, "1");
});

test("password changes revoke sessions across processes and concurrent changes cannot revive the old password", async () => {
  const address = email(),
    result = await buyer.enter(
      "signup",
      { email: address, password },
      "password-fixture",
    );
  const second = await other.enter(
    "login",
    { email: address, password },
    "password-fixture-other",
  );
  const next = "different-fixture-password-long-enough";
  const changes = await Promise.allSettled([
    buyer.changePassword(result.user.id, password, next),
    other.changePassword(result.user.id, password, next + "2"),
  ]);
  assert.equal(changes.filter((v) => v.status === "fulfilled").length, 1);
  assert.equal(await buyer.session(result.token), null);
  assert.equal(await other.session(second.token), null);
  await assert.rejects(
    other.enter("login", { email: address, password }, "old-password-fixture"),
    (e) => e.status === 401,
  );
});

test("Google ownership claims revoke unverified password sessions and never attach another identity", async () => {
  const address = randomUUID() + "@gmail.com",
    old = await buyer.enter(
      "signup",
      { email: address, password },
      "google-fixture",
    );
  const sub = "sub-" + randomUUID(),
    google = await other.google({ email: address, sub, email_verified: true });
  assert.equal(google.user.id, old.user.id);
  assert.equal(google.user.emailVerified, true);
  assert.equal(await buyer.session(old.token), null);
  await assert.rejects(
    buyer.enter("login", { email: address, password }, "google-old-password"),
    (e) => e.status === 401,
  );
  await assert.rejects(
    buyer.google({ email: address, sub: "other-" + sub, email_verified: true }),
  );
  const thirdParty = await buyer.enter(
    "signup",
    { email: email(), password },
    "third-party-fixture",
  );
  await assert.rejects(
    other.google({
      email: thirdParty.user.email,
      sub: "sub-" + randomUUID(),
      email_verified: true,
    }),
  );
});

test("shared guest allowance and history claim are race-safe across independent pools", async () => {
  const token = randomBytes(32).toString("hex"),
    user = await buyer.enter(
      "signup",
      { email: email(), password },
      "guest-fixture",
    );
  const writes = await Promise.allSettled([
    buyer.recordSearch({ searchPhrase: "chair" }, null, token),
    other.recordSearch({ searchPhrase: "table" }, null, token),
  ]);
  assert.equal(writes.filter((v) => v.status === "fulfilled").length, 1);
  assert.equal(await other.guestUsed(token), true);
  await Promise.all([
    buyer.claimGuest(token, user.user.id),
    other.claimGuest(token, user.user.id),
  ]);
  assert.equal((await other.history(user.user.id)).length, 0);
  const stored = (
    await a.pool.query(
      "SELECT token_hash FROM agentibe_buyer_guests WHERE token_hash=$1",
      [createHash("sha256").update(token).digest("hex")],
    )
  ).rows[0];
  assert.notEqual(stored.token_hash, token);
});

test("account throttles are enforced across processes rather than per-process maps", async () => {
  const address = randomUUID(),
    account = email();
  for (let i = 0; i < 10; i++)
    await (i % 2 ? buyer : other).limit(address, account);
  await assert.rejects(buyer.limit(address, account), (e) => e.status === 429);
  const stored = await a.pool.query(
    "SELECT id FROM agentibe_auth_limits WHERE id=$1",
    [address],
  );
  assert.equal(stored.rowCount, 0);
});

test("reset links are single-use across processes, role-bound, hashed, and revoke all sessions", async () => {
  const address = email(),
    account = await buyer.enter(
      "signup",
      { email: address, password },
      "reset-fixture",
    );
  const reset = await buyer.createPasswordReset(account.user.id);
  const stored = (
    await a.pool.query(
      "SELECT token_hash FROM agentibe_password_resets WHERE user_id=$1",
      [account.user.id],
    )
  ).rows[0];
  assert.notEqual(stored.token_hash, reset.token);
  const next = "reset-fixture-new-password-long-enough";
  await assert.rejects(
    supplier.resetPassword({
      token: reset.token,
      newPassword: next,
      confirmPassword: next,
    }),
    /invalid or has expired/,
  );
  const results = await Promise.allSettled([
    buyer.resetPassword(
      { token: reset.token, newPassword: next, confirmPassword: next },
      "reset-a",
    ),
    other.resetPassword(
      { token: reset.token, newPassword: next, confirmPassword: next },
      "reset-b",
    ),
  ]);
  assert.equal(results.filter((v) => v.status === "fulfilled").length, 1);
  assert.equal(await other.session(account.token), null);
  await assert.rejects(
    other.resetPassword({
      token: reset.token,
      newPassword: next,
      confirmPassword: next,
    }),
    /invalid or has expired/,
  );
  assert.equal(
    (
      await other.enter(
        "login",
        { email: address, password: next },
        "reset-login",
      )
    ).user.id,
    account.user.id,
  );
});

test("issuing a new reset invalidates earlier links without changing the password", async () => {
  const account = await buyer.enter(
    "signup",
    { email: email(), password },
    "replacement-reset-fixture",
  );
  const first = await buyer.createPasswordReset(account.user.id),
    second = await other.createPasswordReset(account.user.id);
  await assert.rejects(
    buyer.resetPassword({
      token: first.token,
      newPassword: password + "2",
      confirmPassword: password + "2",
    }),
    /invalid or has expired/,
  );
  assert.ok(await buyer.session(account.token));
  await a.pool.query(
    "UPDATE agentibe_password_resets SET expires_at=clock_timestamp()-interval '1 second' WHERE token_hash=$1",
    [createHash("sha256").update(second.token).digest("hex")],
  );
  await assert.rejects(
    other.resetPassword({
      token: second.token,
      newPassword: password + "2",
      confirmPassword: password + "2",
    }),
    /invalid or has expired/,
  );
});
