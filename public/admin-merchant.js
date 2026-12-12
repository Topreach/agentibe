async function loadMerchantOperations(target) {
  target.innerHTML = '<p class="muted">Loading supplier sale confirmation…</p>';
  try {
    const state = await api("/api/admin/merchant-attribution?"+new URLSearchParams([...[["cursor",auxiliaryCursor("attribution")],["eventsCursor",auxiliaryCursor("attribution-events")],["connectionsCursor",auxiliaryCursor("attribution-connections")]].filter(([,value])=>value)]));
    if (tab !== "attribution" || !target.isConnected) return;
    target.innerHTML =
      '<section class="card"><h2>Confirm sales. Bill the seller.</h2><p>Buyers pay on the supplier’s website. Signed supplier reports enter this queue; a report or browser pixel alone does not accrue commission. Confirm against an approved read-only order source or independently checked evidence.</p><p>Reporting integration → order confirmation → supplier commission. Changing the order source pauses commercial discovery until it is approved again.</p></section><section class="card"><h2>Add sale reporting</h2><form data-merchant-provision><label>Published website connection<select name="connectionId" required></select></label><label>Website authority evidence<input name="evidenceRef" required maxlength="1000"></label><label class="check"><input name="confirm" type="checkbox" required> Create server-side sale reporting credentials for this website.</label><button class="primary" type="submit">Create reporting integration</button><p role="status"></p></form></section><h2>Website reporting integrations</h2>' +
      table(
        ["Website", "Reporting", "Order source", "Actions"],
        state.integrations.map(
          (i) =>
            "<tr><td>" +
            esc(i.origin) +
            "<small>" +
            esc(who(i.supplierId)) +
            "</small><small>" +
            esc(i.id) +
            "</small></td><td>" +
            badge(i.enabled ? "enabled" : "disabled") +
            "</td><td>" +
            badge(
              i.orderSource?.enabled
                ? "approved v" + i.orderSource.revision
                : "not configured",
            ) +
            "<small>" +
            esc(
              i.orderSource?.test?.status === "reachable"
                ? "Read access checked: " + i.orderSource.test.checkedAt
                : "Known-order check required",
            ) +
            '</small></td><td><button type="button" data-merchant-enable="' +
            esc(i.id) +
            '">' +
            (i.enabled ? "Disable" : "Enable") +
            ' reporting</button> <button type="button" data-merchant-source="' +
            esc(i.id) +
            '">Configure order confirmation</button> <button type="button" data-merchant-activate="' +
            esc(i.id) +
            '">Activate supplier referrals</button></td></tr>',
        ),
      ) +
      "<h2>Sale and refund confirmation queue</h2>" +
      table(
        ["Supplier / order", "Report", "Confirmation", "Evidence", ""],
        state.events.map(
          (e) =>
            "<tr><td>" +
            esc(who(e.supplierId)) +
            "<small>" +
            esc(e.orderId || "Referral capture") +
            "</small><small>" +
            esc(e.transactionId || "") +
            "</small></td><td>" +
            badge(e.type) +
            (e.currency && e.eligibleMinor !== null
              ? "<small>" + money(e.eligibleMinor, e.currency) + "</small>"
              : "") +
            "</td><td>" +
            badge(e.status) +
            "<small>" +
            esc(e.checkStatus) +
            " · " +
            e.attempts +
            " checks</small>" +
            (e.code ? "<small>" + esc(e.code) + "</small>" : "") +
            "</td><td>" +
            esc(e.evidenceRef || "Awaiting order confirmation") +
            "</td><td>" +
            (e.status === "awaiting_confirmation"
              ? '<button type="button" data-merchant-verify="' +
                esc(e.id) +
                '">Check order source</button>' + (state.manualConfirmationSupported===false ? '' : ' <button type="button" data-merchant-evidence="'+esc(e.id)+'">Review evidence</button>')
              : "") +
            "</td></tr>",
        ),
      ) +
      '<p class="muted">Latest ' +
      state.limits.events +
      " reports and " +
      state.limits.connections +
      " website connections. Buyer card details and chat messages are excluded.</p>";
    mountAuxiliaryPager(target,'attribution',state.page,()=>{auxiliaryAdminPages.delete('attribution-events');loadMerchantOperations(target);},'Reporting integrations');
    mountAuxiliaryPager(target,'attribution-events',state.pages?.events,()=>loadMerchantOperations(target),'Sale and refund reports');
    mountAuxiliaryPager(target,'attribution-connections',state.pages?.connections,()=>loadMerchantOperations(target),'Published website choices');
    const form = target.querySelector("[data-merchant-provision]"),
      select = form.elements.connectionId;
    for (const c of state.connections) {
      const option = document.createElement("option");
      option.value = c.id;
      option.textContent = who(c.supplierId) + " · " + c.origin;
      select.append(option);
    }
    if (!state.connections.length || adminUser?.readOnly) {
      form.querySelectorAll('input,select,button').forEach(field => field.disabled = true);
      const note = document.createElement('p');
      note.className = 'settings-info';
      note.textContent = adminUser?.readOnly ? 'Read-only access. Reporting settings cannot be changed by your operator role.' : 'A published website connection is required before sale reporting can be configured.';
      form.before(note);
    }
    if (adminUser?.readOnly) target.querySelectorAll('[data-merchant-enable],[data-merchant-source],[data-merchant-activate],[data-merchant-verify],[data-merchant-evidence]').forEach(button => { button.disabled = true; button.title = 'Read-only operator access'; });
    form.onsubmit = async (event) => {
      event.preventDefault();
      const button = form.querySelector("button");
      button.disabled = true;
      try {
        const connection = state.connections.find((c) => c.id === select.value);
        const response = await api("/api/admin/merchant-attribution", {
          action: "provision",
          supplierId: connection.supplierId,
          connectionId: connection.id,
          evidenceRef: form.elements.evidenceRef.value,
          confirm: form.elements.confirm.checked,
        });
        await loadMerchantOperations(target);
        dialog.replaceChildren();
        const h = document.createElement("h2"),
          p = document.createElement("p"),
          code = document.createElement("textarea"),
          close = document.createElement("button");
        h.textContent = "Copy the supplier signing secret once";
        p.textContent =
          response.result.notice + " Integration: " + response.result.id;
        code.readOnly = true;
        code.value = response.result.signingSecret;
        close.textContent = "Done";
        close.onclick = () => {
          code.value = "";
          dialog.close();
          dialog.replaceChildren();
        };
        const copy = document.createElement("button");
        copy.type = "button";
        copy.textContent = "Copy signing secret";
        copy.onclick = async () => {
          try {
            await navigator.clipboard.writeText(code.value);
            copy.textContent = "Copied";
          } catch {
            code.select();
          }
        };
        dialog.addEventListener(
          "close",
          () => {
            code.value = "";
          },
          { once: true },
        );
        dialog.append(h, p, code, copy, close);
        dialog.showModal();
      } catch (error) {
        form.querySelector("[role=status]").textContent = error.message;
        button.disabled = false;
      }
    };
    async function action(button, input) {
      button.disabled = true;
      try {
        await api("/api/admin/merchant-attribution", input);
        await loadMerchantOperations(target);
      } catch (error) {
        toast(error.message);
        button.disabled = false;
      }
    }
    target.querySelectorAll("[data-merchant-enable]").forEach(
      (button) =>
        (button.onclick = () => {
          const i = state.integrations.find(
            (x) => x.id === button.dataset.merchantEnable,
          );
          if (
            confirm(
              (i.enabled ? "Disable" : "Enable") +
                " signed sale reporting for " +
                i.origin +
                "?",
            )
          )
            action(button, {
              action: "set_enabled",
              id: i.id,
              enabled: !i.enabled,
              confirm: true,
            });
        }),
    );
    target.querySelectorAll("[data-merchant-verify]").forEach(
      (button) =>
        (button.onclick = () =>
          action(button, {
            action: "verify",
            eventId: button.dataset.merchantVerify,
            confirm: true,
          })),
    );
    target
      .querySelectorAll("[data-merchant-source]")
      .forEach(
        (button) =>
          (button.onclick = () =>
            merchantDialog(
              target,
              "Approve read-only order confirmation",
              "configure_source",
              button.dataset.merchantSource,
              '<p>Use a dedicated order lookup API on this supplier website. This is separate from its catalogue/search credential. Approve only the minimal order and refund fields needed to reconcile an Agentibe referral.</p><label>Order source<select name="kind"><option value="universal_order_v1">Approved confirmation endpoint · any platform</option><option value="shopify_admin">Shopify Admin · paid order confirmation</option><option value="woocommerce">WooCommerce REST · paid order confirmation</option></select></label><p>Shopify requires a separate Admin API token with read_orders, not its Storefront search token. WooCommerce needs a read-only consumer key and secret. Native refund or delivery reports remain in review unless an approved confirmation endpoint provides that evidence.</p><label>WooCommerce consumer key (WooCommerce only)<input name="username" autocomplete="off"></label><label>Order lookup base endpoint (Shopify fills this automatically)<input name="endpoint" type="url" placeholder="https://supplier.com/agentibe/v1/orders"></label><label>Dedicated read-only token / WooCommerce consumer secret<input name="token" type="password" required minlength="32" maxlength="512" autocomplete="new-password"></label><label>Order source approval evidence<input name="evidenceRef" required maxlength="1000"></label>',
            )),
      );
    target
      .querySelectorAll("[data-merchant-source]")
      .forEach((sourceButton) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = "Test order-source connection";
        button.onclick = () =>
          merchantDialog(
            target,
            "Test read-only order lookup",
            "test_source",
            sourceButton.dataset.merchantSource,
            '<p>Use a known order from this supplier. The check reads order access only; it records no sale, delivery or commission.</p><label>Known order ID<input name="orderId" required maxlength="160"></label>',
          );
        sourceButton.after(button);
      });
    target
      .querySelectorAll("[data-merchant-activate]")
      .forEach(
        (button) =>
          (button.onclick = () =>
            merchantDialog(
              target,
              "Activate supplier-site checkout referrals",
              "activate",
              button.dataset.merchantActivate,
              '<p>Requires a current matching search test, verified supplier identity, approved order confirmation and current supplier commission mandate. Buyer payments remain on this supplier website.</p><label>Website ownership evidence<input name="authorityRef" required maxlength="1000"></label><label>Connection and attribution acceptance evidence<input name="acceptanceRef" required maxlength="1000"></label><label class="check"><input name="mediaDisplayApproved" type="checkbox"> Media display permission has been checked.</label>',
            )),
      );
    target.querySelectorAll("[data-merchant-evidence]").forEach(
      (button) =>
        (button.onclick = () => {
          const report = state.events.find(
            (e) => e.id === button.dataset.merchantEvidence,
          );
          merchantDialog(
            target,
            "Independently verified order evidence",
            "confirm_manual",
            report.id,
            merchantEvidenceFields(report),
          );
        }),
    );
  } catch (error) {
    if (target.isConnected) target.textContent = error.message;
  }
}
function merchantDialog(target, title, action, id, fields) {
  dialog.innerHTML =
    '<div class="dialog-head"><h2>' +
    esc(title) +
    '</h2><button type="button" data-close>×</button></div><form class="settings-form">' +
    fields +
    '<label class="check"><input name="confirm" type="checkbox" required> I checked the evidence and authorise this action.</label><button type="submit" class="primary">Save verified action</button><p role="status"></p></form>';
  dialog.querySelector("[data-close]").onclick = () => dialog.close();
  const form = dialog.querySelector("form");
  dialog.addEventListener(
    "close",
    () => {
      for (const field of form.querySelectorAll("input[type=password]"))
        field.value = "";
    },
    { once: true },
  );
  if (form.elements.kind) {
    const change = () => {
      const kind = form.elements.kind.value;
      form.elements.username.closest("label").hidden = kind !== "woocommerce";
      form.elements.username.required = kind === "woocommerce";
      form.elements.endpoint.closest("label").hidden = kind === "shopify_admin";
      form.elements.endpoint.required = kind !== "shopify_admin";
      form.elements.endpoint.placeholder =
        kind === "woocommerce"
          ? "https://supplier.com/wp-json/wc/v3/orders"
          : "https://supplier.com/agentibe/v1/orders";
    };
    form.elements.kind.onchange = change;
    change();
  }
  form.onsubmit = async (event) => {
    event.preventDefault();
    const button = form.querySelector("[type=submit]");
    button.disabled = true;
    try {
      const input = {
        action,
        ...Object.fromEntries(new FormData(form)),
        confirm: form.elements.confirm.checked,
      };
      if (action === "confirm_manual") {
        input.eventId = id;
        input.order = JSON.parse(input.order);
      } else input.integrationId = id;
      if (form.elements.mediaDisplayApproved)
        input.mediaDisplayApproved = form.elements.mediaDisplayApproved.checked;
      await api("/api/admin/merchant-attribution", input);
      for (const field of form.querySelectorAll("input[type=password]"))
        field.value = "";
      dialog.close();
      await loadMerchantOperations(target);
    } catch (error) {
      form.querySelector("[role=status]").textContent = error.message;
      button.disabled = false;
    }
  };
  dialog.showModal();
}

function merchantEvidenceFields(report) {
  let example;
  if (report.type === "order.fulfilled")
    example = {
      orderId: "actual-order-id",
      transactionId: "actual-delivery-reference",
      paymentStatus: "paid",
      fulfillmentStatus: "completed",
    };
  else if (report.type === "sale.refunded")
    example = {
      orderId: "actual-order-id",
      transactionId: "actual-refund-id",
      paymentStatus: "refunded",
      eligibleRefundMinor: 1000,
    };
  else
    example = {
      orderId: "actual-order-id",
      transactionId: "actual-payment-id",
      paymentStatus: "paid",
      currency: "USD",
      totalMinor: 1100,
      eligibleMinor: 1000,
      lines: [{ productId: "actual-product-id", quantity: 1 }],
    };
  return (
    '<p>Independently check the real order, transaction and amounts. The reported values are claims until checked. Completed delivery or service evidence is required for fulfilment; dispatch alone is insufficient. For category-priced refunds include the original lineRefunds allocations. Never paste card details, buyer contacts or a full provider response.</p><label>Authoritative evidence reference<input name="evidenceRef" required maxlength="1000"></label><label>Verified order JSON<textarea name="order" rows="10" required placeholder="' +
    esc(JSON.stringify(example, null, 2)) +
    '"></textarea></label>'
  );
}
