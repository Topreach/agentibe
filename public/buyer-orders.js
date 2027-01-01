(() => {
  const dialog = document.createElement("dialog");
  dialog.className = "buyer-assistant-dialog";
  function money(n, currency) {
    const format = new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
    });
    return format.format(
      n / 10 ** format.resolvedOptions().maximumFractionDigits,
    );
  }
  async function open() {
    if (!dialog.isConnected) document.body.append(dialog);
    dialog.replaceChildren();
    const heading = document.createElement("h2"),
      copy = document.createElement("p"),
      close = document.createElement("button"),
      refresh = document.createElement("button"),
      status = document.createElement("p");
    AgentibeLocale.setText(heading,"Purchases & reviews");
    copy.textContent =
      "Payments are made on the supplier’s website. Confirmed order updates appear here. Reviews become available after fulfilment is confirmed.";
    close.type = "button";
    AgentibeLocale.setText(close,"Close");
    close.onclick = () => dialog.close();
    refresh.type = "button";
    refresh.textContent = "Refresh purchases";
    refresh.onclick = open;
    status.setAttribute("role", "status");
    dialog.append(heading, copy, close, refresh, status);
    if (!dialog.open) dialog.showModal();
    try {
      const response = await fetch("/api/buyer-orders", {
          cache: "no-store",
          signal: AbortSignal.timeout(15000),
        }),
        data = await response.json();
      if (!response.ok)
        throw Error(data.error || "Purchases could not be loaded");
      if (!data.orders.length && !(data.confirmations || []).length)
        status.textContent =
          "Your confirmed purchases will appear here after the supplier reports and confirms your order.";
      for (const referral of data.confirmations || []) {
        const section = document.createElement("section"),
          title = document.createElement("h3"),
          summary = document.createElement("p"),
          prompt = document.createElement("p");
        title.textContent = referral.title;
        summary.textContent =
          "You visited this supplier on " +
          new Date(referral.issuedAt).toLocaleDateString() +
          ".";
        prompt.textContent =
          "Did you complete this purchase? Your report helps reconcile the order with the supplier. It is not independent payment confirmation or a payment-protection guarantee.";
        const form = document.createElement("form");
        form.innerHTML =
          '<label>Amount paid (in ' +
          (referral.currency || "") +
          ')<input name="amount" type="number" min="0" step="any" required placeholder="0.00"></label><label>Supplier order reference — optional<input name="orderRef" maxlength="120" placeholder="Order or receipt number"></label><label><input type="checkbox" name="confirm" required> I confirm I completed this purchase.</label><button type="submit">Confirm purchase</button><p role="status"></p>';
        form.onsubmit = async (event) => {
          event.preventDefault();
          const button = form.querySelector("button");
          button.disabled = true;
          try {
            const amount = Math.round(
              Number(form.elements.amount.value) * 100,
            );
            if (!Number.isSafeInteger(amount) || amount <= 0)
              throw Error("Enter the amount you paid.");
            await api("/api/buyer-orders", {
              action: "confirm_purchase",
              referralKey: referral.referralKey,
              totalMinor: amount,
              currency: referral.currency,
              supplierOrderId: form.elements.orderRef.value || undefined,
              confirm: form.elements.confirm.checked,
            });
            await open();
          } catch (error) {
            form.querySelector("[role=status]").textContent = error.message;
            button.disabled = false;
          }
        };
        section.append(title, summary, prompt, form);
        dialog.append(section);
      }
      for (const order of data.orders) {
        const section = document.createElement("section"),
          title = document.createElement("h3"),
          summary = document.createElement("p"),
          state = document.createElement("p");
        title.textContent = order.supplierName + " · " + order.orderId;
        summary.textContent =
          order.items.map((i) => i.quantity + " × " + i.title).join(", ") +
          " · " +
          money(order.totalMinor, order.currency);
        state.textContent =
          order.status.replaceAll("_", " ") +
          " · " +
          (order.fulfillment === "confirmed"
            ? "Fulfilment confirmed"
            : "Awaiting fulfilment confirmation");
        section.append(title, summary, state);
        if(window.buyerFavouriteButton)section.append(window.buyerFavouriteButton({orderKey:order.key}));
        if (order.review) {
          const review = document.createElement("p");
          review.textContent =
            "Your review: " +
            order.review.rating +
            "/5 · " +
            order.review.text +
            " · " +
            order.review.status.replaceAll("_", " ");
          section.append(review);
        } else if (order.fulfillment === "confirmed") {
          const form = document.createElement("form");
          form.innerHTML =
            '<label>Your rating<select name="rating" required><option value="">Choose rating</option><option value="5">5 — Excellent</option><option value="4">4 — Good</option><option value="3">3 — Fair</option><option value="2">2 — Poor</option><option value="1">1 — Very poor</option></select></label><label>Your experience<textarea name="text" rows="3" maxlength="3000" required></textarea></label><label><input type="checkbox" name="confirm" required> This review describes my experience with this purchase.</label><button type="submit">Submit purchase review</button><p role="status"></p>';
          form.onsubmit = async (event) => {
            event.preventDefault();
            const button = form.querySelector("button");
            button.disabled = true;
            try {
              await api("/api/buyer-orders", {
                action: "review",
                orderKey: order.key,
                rating: Number(form.elements.rating.value),
                text: form.elements.text.value,
                confirm: form.elements.confirm.checked,
              });
              await open();
            } catch (error) {
              form.querySelector("[role=status]").textContent = error.message;
              button.disabled = false;
            }
          };
          section.append(form);
        }
        dialog.append(section);
      }
    } catch (error) {
      status.textContent = error.message;
    }
  }
  window.openBuyerOrders = open;
  const mount = () => {
    if (
      document.body.dataset.role !== "buyer" ||
      document.body.dataset.authPage === "true"
    )
      return;
    const rail = document.querySelector(".buyer-canvas-rail");
    if (!rail || rail.querySelector("[data-buyer-orders]")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.buyerOrders = "true";
    AgentibeLocale.setText(button,"Purchases & reviews");
    button.onclick = open;
    rail.querySelector(".rail-history-heading")?.before(button);
  };
  new MutationObserver(mount).observe(document.body, {
    childList: true,
    subtree: true,
  });
  mount();
})();
