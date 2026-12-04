/** Opt-in, verified-recipient transactional alerts. Private conversation text stays in Agentibe. */
export class SupplierActivityEmail {
  constructor({ ops } = {}) {
    this.ops = ops;
    this.running = false;
    ops.db.exec(
      "CREATE TABLE IF NOT EXISTS supplier_activity_email_cursor(id INTEGER PRIMARY KEY,cursor INTEGER NOT NULL);",
    );
    const max = ops.dashboard.db
      .prepare("SELECT coalesce(MAX(rowid),0) AS n FROM dashboard_records")
      .get().n;
    ops.db
      .prepare(
        "INSERT OR IGNORE INTO supplier_activity_email_cursor VALUES(1,?)",
      )
      .run(max);
  }
  async processBatch() {
    if (this.running) return { queued: 0 };
    this.running = true;
    let queued = 0;
    try {
      const ops = this.ops,
        cursor = ops.db
          .prepare(
            "SELECT cursor FROM supplier_activity_email_cursor WHERE id=1",
          )
          .get().cursor,
        rows = ops.dashboard.db
          .prepare(
            "SELECT rowid AS position,id,account_id,data FROM dashboard_records WHERE kind='notification' AND rowid>? ORDER BY rowid LIMIT 50",
          )
          .all(cursor);
      for (const row of rows) {
        const key = "supplier-activity:" + row.id;
        if (
          ops.configuration.mailStatus().outboundEnabled &&
          !ops.email.db
            .prepare("SELECT 1 FROM admin_email WHERE dedupe=?")
            .get(key)
        ) {
          const user = ops.suppliers.db
              .prepare("SELECT id,email FROM supplier_users WHERE id=?")
              .get(row.account_id),
            preferences = ops.dashboard.rows(row.account_id, "settings")[0],
            account = ops.accounts.data.accounts[row.account_id],
            note = JSON.parse(row.data);
          if (
            user &&
            ops.suppliers.publicUser(user).emailVerified &&
            preferences?.email === true &&
            !["suspended", "removed"].includes(account?.status) &&
            Date.parse(note.at) > Date.now() - 86400000
          ) {
            const general = ops.configuration.read("general").data || {},
              rawOrigin =
                process.env.AGENTIBE_PUBLIC_ORIGIN || general.publicUrl;
            let origin;
            try {
              const u = new URL(rawOrigin);
              if (
                u.protocol === "https:" &&
                !u.username &&
                !u.password &&
                u.pathname === "/" &&
                !u.search &&
                !u.hash
              )
                origin = u.origin;
            } catch {}
            if (origin) {
              const template =
                  ops.configuration.read("template:supplier_activity").data ||
                  ops.configuration.templateDefaults().supplier_activity,
                values = {
                  brand_name: general.brandName || "Agentibe",
                  company_name:
                    account?.profile.businessName || "Your business",
                  case_subject: "New account activity",
                  message:
                    "You have a new account update. Open Agentibe to view it securely.",
                  case_url: origin + "/supplier/dashboard",
                  support_email: general.supportEmail || "",
                },
                render = (value) =>
                  value.replace(
                    /{{\s*([a-z_]+)\s*}}/g,
                    (_, key) => values[key] || "",
                  );
              ops.email.record("outbound", "queued", key, {
                to: user.email,
                subject: render(template.subject)
                  .replace(/[\r\n]/g, " ")
                  .slice(0, 200),
                body: render(template.body),
                channel: "supplier_activity",
                supplierId: row.account_id,
              });
              queued++;
            }
          }
        }
        ops.db
          .prepare(
            "UPDATE supplier_activity_email_cursor SET cursor=? WHERE id=1",
          )
          .run(row.position);
      }
      return { queued };
    } finally {
      this.running = false;
    }
  }
}
