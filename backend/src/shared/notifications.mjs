import { createHash } from "node:crypto";
const invalid = () =>
  Object.assign(Error("Invalid notification request."), { status: 400 });
const text = (value, max) => {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > max ||
    /[\u0000-\u001f]/.test(value)
  )
    throw invalid();
  return value.trim();
};
export class SharedNotifications {
  constructor(store, { role = "supplier", onDelivery = null } = {}) {
    if (!["buyer", "supplier"].includes(role)) throw invalid();
    this.store = store;this.onDelivery=onDelivery;
    this.queue = role + "_notification";
  }
  async schedule(tenantId, requestId, input, { client } = {}) {
    if (
      !input ||
      Object.keys(input).some(
        (key) => !["title", "message", "websiteId"].includes(key),
      )
    )
      throw invalid();
    const payload = {
      title: text(input.title, 160),
      message: text(input.message, 3000),
    };
    if (input.websiteId !== undefined)
      payload.websiteId = text(input.websiteId, 160);
    return this.store.enqueue(tenantId, this.queue, requestId, payload, {
      client,
    });
  }
  async deliver(jobId, leaseToken) {
    return this.store.completeTransaction(jobId, leaseToken, (client, job) =>
      this.write(client, job),
    );
  }
  handler() {
    return (_payload, context) =>
      context.commit((client, job) => this.write(client, job));
  }
  async write(client, job) {
    if (job.queue !== this.queue) throw invalid();
    const payload = job.payload;
    text(payload.title, 160);
    text(payload.message, 3000);
    const id = "notice-" + createHash("sha256").update(job.id).digest("hex");
    await this.store.put(
      this.queue,
      job.tenant_id,
      id,
      {
        ...payload,
        read: false,
        createdAt: new Date().toISOString(),
        requestId: job.request_id,
      },
      { client },
    );
    if(this.onDelivery)await this.onDelivery(client,job);
    return { notificationId: id };
  }
  async page(tenantId, options) {
    return this.store.page(this.queue, tenantId, options);
  }
  async markRead(tenantId, id) {
    // Conditional update lets multiple devices mark read without overwriting
    // another change or fetching the entire supplier notification history.
    const result = await this.store.pool.query(
      "UPDATE agentibe_shared_documents SET data=jsonb_set(data,'{read}','true'::jsonb),revision=revision+1,updated_at=clock_timestamp() WHERE domain=$3 AND tenant_id=$1 AND id=$2 RETURNING id,revision,data",
      [text(tenantId, 160), text(id, 160), this.queue],
    );
    if (!result.rows.length)
      throw Object.assign(Error("Notification not found."), { status: 404 });
    return result.rows[0];
  }
}
