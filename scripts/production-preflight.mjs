import { access, lstat } from "node:fs/promises";
import { constants } from "node:fs";
import { resolve, dirname, relative, isAbsolute, sep } from "node:path";
import { fileURLToPath } from "node:url";
export async function productionChecks({
  env = process.env,
  nodeVersion = process.versions.node,
  platform = process.platform,
  root = resolve(dirname(fileURLToPath(import.meta.url)), ".."),
} = {}) {
  const checks = [],
    add = (id, ok, detail) => checks.push({ id, ok, detail });
  add(
    "node_runtime",
    Number(nodeVersion.split(".")[0]) >= 24,
    "Use Node.js 24 or newer; validate the chosen supported release before deployment.",
  );
  add(
    "production_mode",
    env.NODE_ENV === "production",
    "NODE_ENV must be production; administrator MFA is then mandatory.",
  );
  let valid = false;
  try {
    const u = new URL(env.AGENTIBE_PUBLIC_ORIGIN);
    valid =
      u.protocol === "https:" &&
      u.pathname === "/" &&
      !u.search &&
      !u.hash &&
      !u.username &&
      !u.password;
  } catch {}
  add(
    "public_origin",
    valid,
    "Configure the exact public HTTPS origin, without a page path.",
  );
  const port = Number(env.PORT || 4173);
  add(
    "port",
    Number.isInteger(port) && port > 0 && port <= 65535,
    "Set a valid local application port. The application binds to loopback.",
  );
  const data = resolve(root, "work");
  add(
    "data_layout",
    !env.AGENTIBE_DATA_DIR || resolve(env.AGENTIBE_DATA_DIR) === data,
    "The reference service and scheduled backup use the application work directory. Review both before changing the data layout.",
  );
  let writable = false;
  try {
    const stat = await lstat(data);
    if (
      stat.isDirectory() &&
      !stat.isSymbolicLink() &&
      (platform === "win32" || (stat.mode & 0o077) === 0)
    ) {
      await access(data, constants.R_OK | constants.W_OK);
      writable = true;
    }
  } catch {}
  add(
    "private_data_directory",
    writable,
    "Create the writable private work directory with service-account ownership and mode 0700.",
  );
  const covered = (value) => {
    const p = resolve(value),
      part = relative(data, p);
    return (
      part === "" ||
      (!isAbsolute(part) && part !== ".." && !part.startsWith(".." + sep)) ||
      p === "/etc/agentibe" ||
      p.startsWith("/etc/agentibe/")
    );
  };
  const uncovered = Object.entries(env)
    .filter(
      ([key, value]) =>
        key.startsWith("AGENTIBE_") &&
        /(_DB|_FILE)$/.test(key) &&
        key !== "AGENTIBE_ENV_FILE" &&
        value &&
        !covered(value),
    )
    .map(([key]) => key);
  add(
    "backup_coverage",
    uncovered.length === 0,
    uncovered.length
      ? "Place configured data/key paths under the private data or service configuration directory before scheduled backup: " +
          uncovered.join(", ")
      : "Configured runtime data/key paths are covered by the selected backup directories.",
  );
  for (const name of [
    "otpauth",
    "qrcode",
    "nodemailer",
    "stripe",
    "web-push",
  ]) {
    try {
      await import(name);
      add("dependency_" + name, true, "Installed dependency available.");
    } catch {
      add(
        "dependency_" + name,
        false,
        "Run npm ci --omit=dev --ignore-scripts before starting this release.",
      );
    }
  }
  const files = [
    [
      "admin_key",
      env.AGENTIBE_ADMIN_KEY_FILE ||
        (env.AGENTIBE_ADMIN_DB || resolve(root, "work/admin-auth.sqlite")) +
          ".key",
    ],
    [
      "settings_key",
      env.AGENTIBE_SETTINGS_KEY_FILE ||
        resolve(root, "work/admin-settings.sqlite.key"),
    ],
    [
      "service_environment",
      env.AGENTIBE_ENV_FILE || "/etc/agentibe/agentibe.env",
    ],
  ];
  if (platform !== "win32")
    for (const [id, path] of files) {
      try {
        const s = await lstat(path);
        add(
          id,
          !s.isSymbolicLink() && s.isFile() && (s.mode & 0o077) === 0,
          "Existing secret files must be regular private files (mode 0600 or stricter).",
        );
      } catch (error) {
        add(
          id,
          error.code === "ENOENT",
          "If configured, provision private secret files and include their keys in protected backups.",
        );
      }
    }
  return {
    ready: checks.every((c) => c.ok),
    scope:
      "Local deployment prerequisites; no provider requests or payment activation",
    checks,
  };
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const report = await productionChecks();
  for (const c of report.checks)
    console.log((c.ok ? "PASS " : "FAIL ") + c.id + ": " + c.detail);
  if (!report.ready) process.exitCode = 1;
}
