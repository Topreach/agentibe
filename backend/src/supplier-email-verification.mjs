import {
  randomBytes,
  randomUUID,
  createHash,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
const hash = (s) => createHash("sha256").update(s).digest("hex");
const fail = (s, status = 400) => Object.assign(Error(s), { status });
export class SupplierEmailVerification {
  constructor({
    auth,
    configuration,
    recovery,
    clock = () => Date.now(),
  } = {}) {
    Object.assign(this, { auth, configuration, recovery, clock });
    this.db = auth.db;
    this.running = false;
    this.db.exec(
      `CREATE TABLE IF NOT EXISTS supplier_email_tokens(id TEXT PRIMARY KEY,token_hash TEXT UNIQUE NOT NULL,user_id TEXT NOT NULL,email TEXT NOT NULL,expires INTEGER NOT NULL,used INTEGER,status TEXT NOT NULL,iv TEXT NOT NULL,tag TEXT NOT NULL,cipher TEXT NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,next_attempt INTEGER NOT NULL DEFAULT 0);CREATE INDEX IF NOT EXISTS supplier_email_token_owner ON supplier_email_tokens(user_id,status);`,
    );
  }
  status(id) {
    const user = this.db
      .prepare("SELECT id,email FROM supplier_users WHERE id=?")
      .get(id);
    if (!user) throw fail("Supplier account not found", 404);
    return {
      email: user.email,
      verified: this.auth.publicUser(user).emailVerified,
    };
  }
  seal(id, data) {
    const iv = randomBytes(12),
      cipher = createCipheriv("aes-256-gcm", this.configuration.key, iv);
    cipher.setAAD(Buffer.from("supplier-email-verification:" + id));
    const bytes = Buffer.concat([
      cipher.update(JSON.stringify(data), "utf8"),
      cipher.final(),
    ]);
    return {
      iv: iv.toString("hex"),
      tag: cipher.getAuthTag().toString("hex"),
      cipher: bytes.toString("hex"),
    };
  }
  open(row) {
    const d = createDecipheriv(
      "aes-256-gcm",
      this.configuration.key,
      Buffer.from(row.iv, "hex"),
    );
    d.setAAD(Buffer.from("supplier-email-verification:" + row.id));
    d.setAuthTag(Buffer.from(row.tag, "hex"));
    return JSON.parse(
      Buffer.concat([
        d.update(Buffer.from(row.cipher, "hex")),
        d.final(),
      ]).toString("utf8"),
    );
  }
  request(id, address = "local") {
    const status = this.status(id);
    if (status.verified)
      return { ok: true, message: "Your company email is already verified." };
    this.recovery.limit("verification-ip:" + address, 20);
    this.recovery.limit("verification-user:" + id, 3);
    const origin = this.recovery.origin();
    if (
      !this.configuration.mailStatus().outboundEnabled ||
      this.configuration.read("smtp").data?.verification?.status !== "verified"
    )
      throw fail(
        "Email verification is unavailable. Your administrator must configure email delivery.",
        503,
      );
    const token = randomBytes(32).toString("hex"),
      key = randomUUID(),
      expires = this.clock() + 1800000,
      sealed = this.seal(key, {
        to: status.email,
        subject: "Verify your Agentibe Seller Bot company email",
        body:
          "Confirm this company email using the secure link below:\n\n" +
          origin +
          "/supplier/verify-email#token=" +
          token +
          "\n\nThe link expires in 30 minutes and works once. It confirms access to this inbox; it does not verify your business or activate your website. If you did not request this, ignore the message.",
      });
    this.db
      .prepare(
        "INSERT INTO supplier_email_tokens(id,token_hash,user_id,email,expires,used,status,iv,tag,cipher) VALUES(?,?,?,?,?,NULL,?,?,?,?)",
      )
      .run(
        key,
        hash(token),
        id,
        status.email,
        expires,
        "queued",
        sealed.iv,
        sealed.tag,
        sealed.cipher,
      );
    return {
      ok: true,
      message:
        "Verification requested. Check your company inbox and spam folder.",
    };
  }
  verify(input, address = "local") {
    this.recovery.limit("verification-confirm:" + address, 20);
    if (
      input?.confirm !== true ||
      typeof input.token !== "string" ||
      !/^[a-f0-9]{64}$/.test(input.token)
    )
      throw fail("Confirm using a valid verification link.");
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const row = this.db
          .prepare("SELECT * FROM supplier_email_tokens WHERE token_hash=?")
          .get(hash(input.token)),
        user =
          row &&
          this.db
            .prepare("SELECT id,email FROM supplier_users WHERE id=?")
            .get(row.user_id);
      if (
        !row ||
        row.used !== null ||
        row.expires <= this.clock() ||
        user?.email !== row.email
      )
        throw fail(
          "This verification link is invalid or expired. Request a new one.",
        );
      this.db
        .prepare(
          "INSERT INTO supplier_email_verifications VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET email=excluded.email,verified_at=excluded.verified_at",
        )
        .run(user.id, user.email, this.clock());
      this.db
        .prepare(
          "UPDATE supplier_email_tokens SET used=?,status='used',iv='',tag='',cipher='' WHERE user_id=?",
        )
        .run(this.clock(), user.id);
      this.db.exec("COMMIT");
      return {
        verified: true,
        message:
          "Company email verified. Sign in to continue. Website activation remains subject to its connection review.",
      };
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  async processBatch() {
    if (this.running || !this.configuration.mailStatus().outboundEnabled)
      return { processed: 0 };
    this.running = true;
    let processed = 0;
    try {
      const now = this.clock();
      this.db
        .prepare(
          "UPDATE supplier_email_tokens SET status='expired',iv='',tag='',cipher='' WHERE expires<=? AND cipher!=''",
        )
        .run(now);
      this.db
        .prepare("DELETE FROM supplier_email_tokens WHERE expires<?")
        .run(now - 7 * 86400000);
      const rows = this.db
        .prepare(
          "SELECT * FROM supplier_email_tokens WHERE status IN ('queued','retry') AND expires>? AND next_attempt<=? ORDER BY rowid LIMIT 5",
        )
        .all(now, now);
      for (const row of rows) {
        const user = this.db
          .prepare("SELECT email FROM supplier_users WHERE id=?")
          .get(row.user_id);
        if (
          user?.email !== row.email ||
          this.auth.publicUser({ id: row.user_id, email: row.email })
            .emailVerified
        ) {
          this.db
            .prepare(
              "UPDATE supplier_email_tokens SET status='invalidated',iv='',tag='',cipher='' WHERE id=?",
            )
            .run(row.id);
          continue;
        }
        this.db
          .prepare(
            "UPDATE supplier_email_tokens SET status='sending',attempts=attempts+1 WHERE id=? AND status IN ('queued','retry')",
          )
          .run(row.id);
        try {
          await this.configuration.sendEmail({ ...this.open(row), id: row.id });
          this.db
            .prepare(
              "UPDATE supplier_email_tokens SET status='sent',iv='',tag='',cipher='' WHERE id=? AND status='sending'",
            )
            .run(row.id);
          processed++;
        } catch (error) {
          this.db
            .prepare(
              "UPDATE supplier_email_tokens SET status=?,next_attempt=? WHERE id=? AND status='sending'",
            )
            .run(
              error.beforeSend === true && row.attempts < 2
                ? "retry"
                : "uncertain",
              now + 60000,
              row.id,
            );
        }
      }
      return { processed };
    } finally {
      this.running = false;
    }
  }
}
