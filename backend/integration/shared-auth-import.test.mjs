import {BuyerRecommendations} from "../src/buyer-recommendations.mjs";
import {BuyerFavourites} from "../src/buyer-favourites.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, appendFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, dirname, basename } from "node:path";
import { randomBytes, randomUUID } from "node:crypto";
import { BuyerAuth } from "../src/buyer-auth.mjs";
import { SupplierAuth } from "../src/supplier-auth.mjs";
import { SharedAuth } from "../src/shared/auth.mjs";
import { SharedPostgres } from "../src/shared/postgres.mjs";
import { importSharedAuth } from "../src/shared/auth-import.mjs";
import { registrationTerms } from "../src/supplier-registration.mjs";
import { createBackup } from "../../scripts/data-backup.mjs";
if (!process.env.AGENTIBE_TEST_PG_URL)
  throw Error("Isolated test PostgreSQL required.");

test("verified account conversion preserves passwords, registration and history, revokes legacy sessions and refuses changed records", async () => {
  const folder = await mkdtemp(join(tmpdir(), "agentibe-auth-import-")),
    source = join(folder, "source"),
    backup = join(folder, "backup");
  const store = new SharedPostgres({
    connectionString: process.env.AGENTIBE_TEST_PG_URL,
  });
  let buyers, suppliers;
  try {
    await mkdir(source);
    buyers = new BuyerAuth({ file: join(source, "buyer-accounts.sqlite") });
    suppliers = new SupplierAuth({
      file: join(source, "supplier-auth.sqlite"),
    });
    const password = "migration-fixture-only-password-long-enough",
      email = randomUUID() + "@example.com";
    const buyer = await buyers.enter("signup", { email, password,referralCode:'migration-agency',referralConfirmed:true });
    buyers.db
      .prepare("INSERT INTO buyer_history VALUES(?,?,?,?)")
      .run("legacy-history-1", buyer.user.id, JSON.stringify({ searchPhrase: "office chair" }), 1700000000000);
    await new BuyerRecommendations({auth:buyers}).save(buyer.user.id,{enabled:true,confirm:true,expectedRevision:0,frequency:'daily',time:'09:00',timezone:'UTC',favouritesOnly:false,interests:[{query:'office chairs',category:'goods',scope:'local',buyerCountry:'BH',searchArea:'Manama'}]});
    await new BuyerFavourites(buyers).save(buyer.user.id,{supplierId:"migration-supplier",name:"Migration supplier",website:"https://supplier.example",nickname:"Saved shop"});
    const guest = randomBytes(32).toString("hex");
    buyers.recordSearch({ searchPhrase: "desk" }, null, guest);
    const companyEmail = randomUUID() + "@example.com",
      draft = randomBytes(32).toString("hex");
    const profile = {
      email: companyEmail,
      password,
      confirmPassword: password,
      companyName: "Migration Fixture",
      companyWebsite: "https://example.com",
      representativeName: "Fixture Representative",
      position: "Owner",
      businessType: "services",
      offerings: "Web development",
      country: "BH",
      termsAccepted: true,
      termsVersion: registrationTerms.version,
    };
    const supplier = await suppliers.enter(
      "signup",
      { email: companyEmail, password },
      draft,
      "fixture",
      ["https://example.com"],
      profile,
    );
    suppliers.db
      .prepare("INSERT INTO supplier_email_verifications VALUES(?,?,?)")
      .run(supplier.user.id, companyEmail, Date.now());
    buyers.close();
    buyers = null;
    suppliers.close();
    suppliers = null;
    await createBackup(source, backup, { stopped: true });
    const receipt = await importSharedAuth(store, backup, { batchSize: 1 });
    assert.deepEqual(receipt.counts, { users: 2, history: 1, guests: 1, favourites: 1, recommendations: 1 });
    assert.equal(receipt.sessionsImported, 0);
    assert.equal(receipt.resetTokensImported, 0);
    assert.equal(receipt.runtimeCutover, false);
    assert.equal(
      (await importSharedAuth(store, backup)).migrationId,
      receipt.migrationId,
    );
    const sharedBuyer = new SharedAuth({ store, role: "buyer" }),
      sharedSupplier = new SharedAuth({ store, role: "supplier" });
    assert.equal(await sharedBuyer.session(buyer.token), null);
    assert.equal(await sharedSupplier.session(supplier.token), null);
    const login = await sharedBuyer.enter(
      "login",
      { email, password },
      "migration-fixture-login",
    );
    assert.equal(login.user.id, buyer.user.id);
    assert.equal(login.user.referrals.referredBy.code,'MIGRATION-AGENCY');
    assert.equal((await new BuyerRecommendations({auth:sharedBuyer}).preferences(buyer.user.id)).enabled,false);
    assert.equal((await new BuyerFavourites(sharedBuyer).list(buyer.user.id))[0].nickname,"Saved shop");
    assert.equal(
      (await sharedBuyer.history(login.user.id))[0].request.searchPhrase,
      "office chair",
    );
    assert.equal(await sharedBuyer.guestUsed(guest), true);
    const supplierLogin = await sharedSupplier.enter(
      "login",
      { email: companyEmail, password },
      null,
      "migration-fixture-login",
    );
    assert.equal(supplierLogin.user.emailVerified, true);
    assert.equal(
      (await sharedSupplier.registration(supplier.user.id)).companyName,
      "Migration Fixture",
    );
    await sharedBuyer.changePassword(
      login.user.id,
      password,
      password + "-updated",
    );
    await assert.rejects(
      importSharedAuth(store, backup),
      /conflicts with existing data/,
    );
    assert.ok(
      (
        await sharedBuyer.enter(
          "login",
          { email, password: password + "-updated" },
          "migration-new-password",
        )
      ).token,
    );
    await appendFile(join(backup, "buyer-accounts.sqlite"), "tampered");
    await assert.rejects(importSharedAuth(store, backup), /checksum/);
  } finally {
    buyers?.close();
    suppliers?.close();
    await store.close();
    if (
      dirname(resolve(folder)) !== resolve(tmpdir()) ||
      !basename(folder).startsWith("agentibe-auth-import-")
    )
      throw Error("Unsafe test cleanup target.");
    await rm(folder, { recursive: true, force: true });
  }
});
