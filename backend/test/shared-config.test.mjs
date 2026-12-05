import test from "node:test";
import assert from "node:assert/strict";
import { SharedPostgres } from "../src/shared/postgres.mjs";
test("remote PostgreSQL requires certificate verification and malformed configuration does not disclose input", () => {
  assert.throws(
    () =>
      new SharedPostgres({
        connectionString: "postgresql://user:never-log-this@db.example.com/app",
      }),
    (e) => e.status === 400 && !e.message.includes("never-log-this"),
  );
  assert.throws(
    () => new SharedPostgres({ connectionString: "private-invalid-value" }),
    (e) =>
      e.status === 400 &&
      !e.message.includes("private-invalid-value") &&
      e.input === undefined,
  );
});
test("oversized and non-JSON state and overflow cursors fail before any connection attempt", async () => {
  const store = new SharedPostgres({
    connectionString: "postgresql://test@127.0.0.1:1/test",
  });
  try {
    await assert.rejects(
      store.put("one", "tenant", "id", { value: 1n }),
      (e) => e.status === 400,
    );
    await assert.rejects(
      store.put("one", "tenant", "id", { value: "x".repeat(300000) }),
      (e) => e.status === 413,
    );
    await assert.rejects(
      store.page("one", "tenant", { cursor: "9999999999999999999" }),
      (e) => e.status === 400,
    );
  } finally {
    await store.close();
  }
});
