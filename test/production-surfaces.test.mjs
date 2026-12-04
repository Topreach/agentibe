import test from "node:test";
import assert from "node:assert/strict";
import { createPreviewServer } from "../scripts/dev-server.mjs";
test("new account surfaces and operational endpoints preserve privacy, role gates and same-origin checks", async () => {
  const server = createPreviewServer();
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const origin = "http://127.0.0.1:" + server.address().port;
  try {
    const health = await fetch(origin + "/health/live");
    assert.equal(health.status, 200);
    assert.equal((await health.json()).status, "ok");
    const verification = await fetch(origin + "/supplier/verify-email");
    assert.equal(verification.status, 200);
    const html = await verification.text();
    assert.ok(!html.includes('/buyer-chat.js'));
    const buyerHtml=await(await fetch(origin+'/buy')).text();assert.ok(!buyerHtml.includes('/supplier-dashboard.js'));assert.ok(buyerHtml.includes('/buyer-chat.js'));assert.ok(buyerHtml.includes('/role-push.js'));
    assert.match(html, /data-auth-page="true"/);
    assert.match(html, /supplier-email-verification.js/);
    for (const path of [
      "/api/admin/readiness",
      "/api/admin/security",
      "/api/admin/merchant-attribution",
      "/api/buyer-orders",
      "/api/supplier-email-verification",
      "/api/role-push?role=buyer",
      "/api/role-push?role=supplier",
    ])
      assert.equal((await fetch(origin + path)).status, 401, path);
    for (const path of [
      "/api/supplier-email-verification",
      "/api/role-push?role=buyer",
    ]) {
      const response = await fetch(origin + path, {
        method: "POST",
        headers: {
          Origin: "https://attacker.example",
          "Content-Type": "application/json",
        },
        body: "{}",
      });
      assert.equal(response.status, 403);
    }
    assert.equal((await fetch(origin + "/role-push.js")).status, 200);
  } finally {
    await new Promise((r) => server.close(r));
  }
});
