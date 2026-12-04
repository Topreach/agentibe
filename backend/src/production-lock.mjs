import {
  openSync,
  closeSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
  mkdirSync,
} from "node:fs";
import { dirname } from "node:path";
export function acquireProductionLock(file) {
  mkdirSync(dirname(file), { recursive: true });
  let fd;
  try {
    fd = openSync(file, "wx", 0o600);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    let pid;
    try {
      pid = JSON.parse(readFileSync(file, "utf8")).pid;
    } catch {
      throw Error("Application lock is invalid. Inspect it before restarting.");
    }
    if (!Number.isSafeInteger(pid) || pid < 1)
      throw Error("Application lock is invalid");
    try {
      process.kill(pid, 0);
    } catch (check) {
      if (check.code !== "ESRCH")
        throw Error("Another Agentibe writer may be running");
      unlinkSync(file);
      fd = openSync(file, "wx", 0o600);
    }
    if (fd === undefined)
      throw Error(
        "Another Agentibe writer is running. Use one application process with the current data store.",
      );
  }
  writeFileSync(
    fd,
    JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }),
  );
  closeSync(fd);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    try {
      if (JSON.parse(readFileSync(file, "utf8")).pid === process.pid)
        unlinkSync(file);
    } catch {}
  };
}
