import { DatabaseSync } from "node:sqlite";
import { createHash, createDecipheriv } from "node:crypto";
import { readFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { makeDriver } from "../backend/src/connections/drivers.mjs";
import { readOfferImage } from "../backend/src/offer-media.mjs";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { resolve, sep } from "node:path";
const { values } = parseArgs({
  options: { hostname: { type: "string" }, query: { type: "string" } },
});
if (
  process.env.AGENTIBE_LIVE_READ_ONLY !== "1" ||
  !values.hostname ||
  !values.query?.trim() ||
  values.query.length > 200
)
  throw Error(
    "Set AGENTIBE_LIVE_READ_ONLY=1 and provide --hostname and a bounded --query.",
  );
values.hostname = values.hostname.toLowerCase();
if (
  values.hostname.length > 253 ||
  !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9-]{2,63}$/.test(
    values.hostname,
  )
)
  throw Error("Use a website hostname without keys, paths or credentials.");
const requestedHost = new URL("https://" + values.hostname).hostname;
if (values.hostname !== requestedHost)
  throw Error("Use the exact website hostname.");
const root =
    resolve(
      process.env.AGENTIBE_WORK_DIR ||
        fileURLToPath(new URL("../work/", import.meta.url)),
    ) + sep,
  vault = new DatabaseSync(root + "supplier-dashboard.sqlite", {
    readOnly: true,
  }),
  auth = new DatabaseSync(root + "supplier-auth.sqlite", { readOnly: true }),
  drafts = new DatabaseSync(root + "supplier-onboarding.sqlite", {
    readOnly: true,
  });
try {
  let report = { status: "no_matching_authorized_configuration" };
  for (const saved of vault
    .prepare("SELECT * FROM supplier_secrets WHERE length(cipher)>0")
    .all()) {
    const user = auth
      .prepare("SELECT draft_token FROM supplier_users WHERE id=?")
      .get(saved.account_id);
    if (!user?.draft_token) continue;
    const row = drafts
      .prepare("SELECT data FROM drafts WHERE id=?")
      .get(createHash("sha256").update(user.draft_token).digest("hex"));
    const site =
        row &&
        JSON.parse(row.data).websites.find((s) => s.id === saved.website_id),
      config = site?.setup?.connectionDraft;
    if (
      !config ||
      new URL(config.baseUrl).hostname !== requestedHost ||
      new URL(site.url).origin !== new URL(config.baseUrl).origin ||
      site.assessment?.status === "needs_admin_review" ||
      config.ownerAccountId !== saved.account_id
    )
      continue;
    const key = await readFile(root + "supplier-vault.key"),
      decrypt = createDecipheriv(
        "aes-256-gcm",
        key,
        Buffer.from(saved.iv, "hex"),
      );
    decrypt.setAAD(Buffer.from(saved.account_id + ":" + saved.website_id));
    decrypt.setAuthTag(Buffer.from(saved.tag, "hex"));
    const secret = Buffer.concat([
      decrypt.update(Buffer.from(saved.cipher, "hex")),
      decrypt.final(),
    ]).toString("utf8");
    const driver = makeDriver(
      {
        ...config,
        enabled: true,
        authorization: {
          approved: true,
          approvedBy: "supplier-authorized-validation",
          evidenceRef: "existing-supplier-authorized-read-only-configuration",
        },
      },
      {
        env: { [config.tokenEnv]: secret },
        accountAccess: async () => ({
          id: saved.account_id,
          status: "active",
          connectionAccepted: true,
        }),
      },
    );
    const started = performance.now();
    try {
      const result = await driver.search(
        {
          category: config.categories[0],
          transaction: "buy",
          searchPhrase: values.query,
          quantity: 1,
          mode: "Retail",
        },
        { signal: AbortSignal.timeout(10000) },
      );
      report = {
        status: result.listings.length
          ? "catalogue_passed"
          : "reachable_no_matches",
        website: requestedHost,
        adapter: config.type,
        mode: "read_only_validation_no_activation",
          mediaDisplayApproved: config.mediaDisplayApproved === true,
          buyerAnswersValidated: false,
          publicBuyerReadiness: "not_assessed",
        searchMs: Math.round(performance.now() - started),
        offers: result.listings.length,
        pricesReturned: result.listings.filter((v) => v.price.amount !== null)
          .length,
        images: result.listings.reduce(
          (n, v) => n + v.media.filter((m) => m.type === "image").length,
          0,
        ),
        videos: result.listings.reduce(
          (n, v) => n + v.media.filter((m) => m.type === "video").length,
          0,
        ),
        videoPlaybackVerified: false,
        exactVariantIds: result.listings.every((v) => !!v.identity?.variantId),
        coverage: result.coverage,
      };
      const sample = result.listings.find((v) =>
        v.media.some((m) => m.type === "image"),
      );
      if (sample) {
        try {
          const image = await readOfferImage(
            sample,
            sample.media.findIndex((m) => m.type === "image"),
          );
          report.imageValidation = {
            status: "passed",
            width: image.width,
            height: image.height,
            type: image.type,
          };
        } catch {
          report.imageValidation = { status: "unavailable" };
        }
      }
    } catch (error) {
      report = {
        status: "failed",
        website: requestedHost,
        adapter: config.type,
        code: error.code || "validation_failed",
      };
    }
    break;
  }
  report.validationPassed =
    report.status === "catalogue_passed" &&
    report.imageValidation?.status !== "unavailable";
  console.log(JSON.stringify(report, null, 2));
  if (!report.validationPassed) process.exitCode = 1;
} catch {
  console.log(
    JSON.stringify({
      status: "failed",
      code: "validation_unavailable",
      validationPassed: false,
    }),
  );
  process.exitCode = 1;
} finally {
  vault.close();
  auth.close();
  drafts.close();
}
