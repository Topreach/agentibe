import {
  mkdir,
  readdir,
  readFile,
  writeFile,
  copyFile,
  lstat,
  chmod,
} from "node:fs/promises";
import { resolve, relative, join, dirname, isAbsolute, sep } from "node:path";
import { createHash } from "node:crypto";
import { DatabaseSync, backup } from "node:sqlite";
import { fileURLToPath } from "node:url";
const digest = (b) => createHash("sha256").update(b).digest("hex");
const inside = (parent, target) => {
  const part = relative(parent, target);
  return (
    !part ||
    (!isAbsolute(part) && part !== ".." && !part.startsWith(".." + sep))
  );
};
const child = (root, name) => {
  const target = resolve(root, name),
    rel = relative(root, target);
  if (!rel || rel.startsWith("..") || isAbsolute(rel))
    throw Error("Backup entry escapes its directory");
  return target;
};
async function assertStopped(source) {
  try {
    const value = JSON.parse(
      await readFile(join(source, "agentibe.pid"), "utf8"),
    );
    if (!Number.isSafeInteger(value.pid) || value.pid < 1)
      throw Error("Invalid application PID file; inspect before backup");
    try {
      process.kill(value.pid, 0);
    } catch (error) {
      if (error.code === "ESRCH") return;
      throw error;
    }
    throw Error(
      "Agentibe is running. Stop the application before a consistent backup",
    );
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }
}
async function collect(root, dir = root) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name),
      stat = await lstat(path);
    if (stat.isSymbolicLink())
      throw Error(
        "Symbolic links are not accepted in application data backups",
      );
    if (stat.isDirectory()) files.push(...(await collect(root, path)));
    else if (stat.isFile() && /\.(sqlite|db|json|key)$/.test(entry.name))
      files.push(relative(root, path).replaceAll("\\", "/"));
  }
  return files.sort();
}
async function emptyDestination(path) {
  try {
    if ((await lstat(path)).isSymbolicLink())
      throw Error("Destination symbolic links are not accepted");
    if ((await readdir(path)).length)
      throw Error(
        "Choose a new or empty destination; existing data will not be overwritten",
      );
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  await mkdir(path, { recursive: true, mode: 0o700 });
}
async function integrity(path) {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    const rows = db.prepare("PRAGMA quick_check").all();
    if (rows.length !== 1 || Object.values(rows[0])[0] !== "ok")
      throw Error("Database integrity check failed");
  } finally {
    db.close();
  }
}
export async function verifyBackup(directory) {
  const root = resolve(directory),
    manifest = JSON.parse(await readFile(join(root, "manifest.json"), "utf8"));
  if (
    manifest.version !== 1 ||
    !Array.isArray(manifest.files) ||
    manifest.files.length > 10000
  )
    throw Error("Unsupported backup manifest");
  const seen = new Set();
  for (const entry of manifest.files) {
    if (
      typeof entry.path !== "string" ||
      seen.has(entry.path) ||
      !/^[a-f0-9]{64}$/.test(entry.sha256)
    )
      throw Error("Invalid backup manifest entry");
    seen.add(entry.path);
    const path = child(root, entry.path);
    let parent = path;
    while (parent !== root) {
      if ((await lstat(parent)).isSymbolicLink())
        throw Error("Backup symbolic links are not accepted");
      parent = dirname(parent);
    }
    const bytes = await readFile(path);
    if (bytes.length !== entry.bytes || digest(bytes) !== entry.sha256)
      throw Error("Backup checksum does not match");
    if (entry.database) await integrity(path);
  }
  return manifest;
}
export async function createBackup(
  source,
  destination,
  { stopped = false } = {},
) {
  if (!stopped)
    throw Error(
      "Stop Agentibe and pass --stopped to confirm the offline backup",
    );
  const from = resolve(source),
    to = resolve(destination);
  if (inside(from, to) || inside(to, from))
    throw Error("Backup source and destination must be separate directories");
  await assertStopped(from);
  const files = await collect(from);
  if (!files.length) throw Error("No application data files found");
  await emptyDestination(to);
  const manifest = {
    version: 1,
    createdAt: new Date().toISOString(),
    method: "offline-sqlite-backup-and-file-copy",
    containsPrivateData: true,
    files: [],
  };
  for (const name of files) {
    const input = child(from, name),
      output = child(to, name);
    await mkdir(dirname(output), { recursive: true, mode: 0o700 });
    const database = /\.(sqlite|db)$/.test(name);
    if (database) {
      const db = new DatabaseSync(input, { readOnly: true });
      try {
        await backup(db, output);
      } finally {
        db.close();
      }
      await integrity(output);
    } else await copyFile(input, output);
    await chmod(output, 0o600);
    const bytes = await readFile(output);
    manifest.files.push({
      path: name,
      bytes: bytes.length,
      sha256: digest(bytes),
      database,
    });
  }
  await writeFile(
    join(to, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    { flag: "wx", mode: 0o600 },
  );
  await verifyBackup(to);
  return { files: manifest.files.length, verified: true };
}
export async function restoreBackup(source, destination) {
  const from = resolve(source),
    to = resolve(destination),
    manifest = await verifyBackup(from);
  if (inside(from, to) || inside(to, from))
    throw Error("Restore destination must be separate from backup");
  await emptyDestination(to);
  for (const entry of manifest.files) {
    const output = child(to, entry.path);
    await mkdir(dirname(output), { recursive: true, mode: 0o700 });
    await copyFile(child(from, entry.path), output);
    await chmod(output, 0o600);
  }
  return { restored: true, files: manifest.files.length };
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    const [command, source, destination, ...flags] = process.argv.slice(2);
    if (!source || flags.some((f) => f !== "--stopped"))
      throw Error(
        "Use backup SOURCE DESTINATION --stopped, verify BACKUP, or restore BACKUP EMPTY_DESTINATION",
      );
    let result;
    if (command === "backup" && destination)
      result = await createBackup(source, destination, {
        stopped: flags.includes("--stopped"),
      });
    else if (command === "verify" && !destination)
      result = {
        verified: true,
        files: (await verifyBackup(source)).files.length,
      };
    else if (command === "restore" && destination)
      result = await restoreBackup(source, destination);
    else throw Error("Invalid backup command");
    console.log(JSON.stringify(result));
  } catch (error) {
    console.error("Backup operation failed: " + error.message);
    process.exitCode = 1;
  }
}
