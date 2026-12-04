import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { productionChecks } from "../../scripts/production-preflight.mjs";
test("production preflight leaves integrations disconnected while checking deployment and backup coverage", async () => {
  const root = mkdtempSync(join(tmpdir(), "agentibe-preflight-"));
  mkdirSync(join(root, "work"));
  const env = {
    NODE_ENV: "production",
    AGENTIBE_PUBLIC_ORIGIN: "https://agentibe.example",
    AGENTIBE_ADMIN_DB: join(root, "work/admin.sqlite"),
  };
  const report = await productionChecks({
    env,
    root,
    platform: "win32",
    nodeVersion: "24.22.0",
  });
  assert.equal(report.ready, true);
  assert.equal(report.checks.find((c) => c.id === "backup_coverage").ok, true);
  assert.ok(!JSON.stringify(report).includes("sk_"));
});
test("preflight rejects development mode, malformed public origins and uncovered private data", async () => {
  const root = mkdtempSync(join(tmpdir(), "agentibe-preflight-bad-"));
  mkdirSync(join(root, "work"));
  const report = await productionChecks({
    root,
    platform: "win32",
    nodeVersion: "22.13.0",
    env: {
      NODE_ENV: "development",
      AGENTIBE_PUBLIC_ORIGIN:
        "https://evil.example/path?secret=never-print-this",
      AGENTIBE_ADMIN_DB: join(root, "external/admin.sqlite"),
    },
  });
  assert.equal(report.ready, false);
  for (const id of [
    "node_runtime",
    "production_mode",
    "public_origin",
    "backup_coverage",
  ])
    assert.equal(report.checks.find((c) => c.id === id).ok, false);
  assert.ok(!JSON.stringify(report).includes("never-print-this"));
});
