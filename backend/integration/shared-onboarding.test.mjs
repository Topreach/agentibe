import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { SharedPostgres } from "../src/shared/postgres.mjs";
import { SharedOnboarding } from "../src/shared/onboarding.mjs";
import { SharedAuth } from "../src/shared/auth.mjs";
import { registrationTerms } from "../src/supplier-registration.mjs";
if (!process.env.AGENTIBE_TEST_PG_URL)
  throw Error("Isolated PostgreSQL test database required.");
const a = new SharedPostgres({
    connectionString: process.env.AGENTIBE_TEST_PG_URL,
  }),
  b = new SharedPostgres({
    connectionString: process.env.AGENTIBE_TEST_PG_URL,
  }),
  first = new SharedOnboarding({ store: a }),
  second = new SharedOnboarding({ store: b });
await first.migrate();
test.after(async () => {
  await a.close();
  await b.close();
});
const token = () => randomBytes(32).toString("hex"),
  url = () => "https://" + randomUUID() + ".example.com";
const draft = (website, expectedRevision = 0) => ({
  business: {
    name: "Fixture Company",
    supplierCountry: "BH",
    supplierArea: "Manama",
  },
  websites: [
    {
      id: "website-one",
      url: website,
      productSystem: "universal",
      progress: "profile",
    },
  ],
  expectedRevision,
});

test("canonical website claims and stale revisions are atomic across independent onboarding servers", async () => {
  const website = url(),
    one = token(),
    two = token();
  const claimed = await Promise.allSettled([
    first.save(one, draft(website)),
    second.save(two, draft(website + "/")),
  ]);
  assert.equal(claimed.filter((v) => v.status === "fulfilled").length, 1);
  assert.equal(claimed.find((v) => v.status === "rejected").reason.status, 409);
  const winner = claimed[0].status === "fulfilled" ? one : two;
  const current = await second.read(winner);
  const writes = await Promise.allSettled([
    first.save(winner, draft(website, current.revision)),
    second.save(winner, {
      ...draft(website, current.revision),
      business: { name: "Other tab", supplierCountry: "BH" },
    }),
  ]);
  assert.equal(writes.filter((v) => v.status === "fulfilled").length, 1);
  assert.equal(writes.find((v) => v.status === "rejected").reason.status, 409);
  assert.equal((await first.read(winner)).revision, 2);
});

test("research, authorization and setup metadata survive resumes while fresh assessment invalidates setup", async () => {
  const session = token(),
    website = url();
  await first.save(session, draft(website));
  await second.record(session, website, "assessment", {
    website,
    ai: { status: "unavailable" },
  });
  await second.record(session, website, "apiAuthorization", {
    version: "fixture-permission",
    acceptedAt: "2026-12-05T00:00:00.000Z",
  });
  await first.record(session, website, "setup", {
    productSystem: "universal",
    connectionDraft: {
      id: "fixture-connection",
      type: "universal",
      baseUrl: website,
    },
  });
  const read = await second.read(session);
  assert.ok(read.websites[0].setup);
  const saved = await second.save(session, draft(website, read.revision));
  assert.equal(
    saved.websites[0].setup.connectionDraft.id,
    "fixture-connection",
  );
  assert.equal(
    saved.websites[0].apiAuthorization.version,
    "fixture-permission",
  );
  await first.record(session, website, "assessment", {
    website,
    ai: { status: "unavailable" },
  });
  const changed = await second.read(session);
  assert.equal(changed.websites[0].setup, undefined);
  assert.equal(changed.websites[0].progress, "company_summary");
  await assert.rejects(
    first.save(session, {
      ...draft(website, changed.revision),
      websites: [
        {
          ...draft(website).websites[0],
          configurationDraft: { apiKey: "must-not-be-stored-in-draft" },
        },
      ],
    }),
    /configuration draft/i,
  );
});

test("supplier registration binds its website claims permanently within the account transaction", async () => {
  const session = token(),
    website = url();
  await first.save(session, draft(website));
  const suppliers = new SharedAuth({
    store: a,
    role: "supplier",
    onRegistered: (user, context) => first.claim(user, context),
  });
  const email = "owner@" + new URL(website).hostname,
    password = "fixture-company-password-long-enough";
  const profile = {
    email,
    password,
    confirmPassword: password,
    companyName: "Fixture Company",
    companyWebsite: website,
    representativeName: "Fixture Representative",
    position: "Owner",
    businessType: "services",
    offerings: "Web development",
    country: "BH",
    termsAccepted: true,
    termsVersion: registrationTerms.version,
  };
  const account = await suppliers.enter(
    "signup",
    { email, password },
    session,
    "onboarding-fixture",
    [website],
    profile,
  );
  const stored = (
    await a.pool.query(
      "SELECT owner_id FROM agentibe_onboarding_drafts WHERE id=$1",
      [createHash("sha256").update(session).digest("hex")],
    )
  ).rows[0];
  assert.equal(stored.owner_id, account.user.id);
  assert.equal(
    (
      await a.pool.query(
        "SELECT expires_at FROM agentibe_onboarding_websites WHERE draft_id=$1",
        [createHash("sha256").update(session).digest("hex")],
      )
    ).rows[0].expires_at,
    null,
  );
  await assert.rejects(
    second.save(token(), draft(website)),
    (e) => e.status === 409,
  );
  assert.ok(await suppliers.session(account.token));
});

test("mismatched registration rolls back account creation and expired abandoned claims can be recovered", async () => {
  const session = token(),
    website = url(),
    other = url();
  await first.save(session, draft(website));
  const suppliers = new SharedAuth({
    store: a,
    role: "supplier",
    onRegistered: (user, context) => first.claim(user, context),
  });
  const email = "owner@" + new URL(other).hostname,
    password = "fixture-company-password-long-enough";
  const profile = {
    email,
    password,
    confirmPassword: password,
    companyName: "Fixture Company",
    companyWebsite: other,
    representativeName: "Fixture Representative",
    position: "Owner",
    businessType: "services",
    offerings: "Web development",
    country: "BH",
    termsAccepted: true,
    termsVersion: registrationTerms.version,
  };
  await assert.rejects(
    suppliers.enter(
      "signup",
      { email, password },
      session,
      "onboarding-failed-fixture",
      [other],
      profile,
    ),
    (e) => e.status === 409,
  );
  assert.equal(
    (
      await a.pool.query(
        "SELECT count(*)::integer AS count FROM agentibe_users WHERE email=$1",
        [email],
      )
    ).rows[0].count,
    0,
  );
  await a.pool.query(
    "UPDATE agentibe_onboarding_websites SET expires_at=clock_timestamp()-interval '1 second' WHERE draft_id=$1",
    [createHash("sha256").update(session).digest("hex")],
  );
  const replacement = token();
  await second.save(replacement, draft(website));
  await assert.rejects(
    first.save(session, draft(website, 1)),
    (e) => e.status === 409,
  );
});
