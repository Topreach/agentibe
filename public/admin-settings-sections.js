async function loadAdminBillingSettings(panel) {
  panel.innerHTML =
    '<div class="settings-panel-heading"><span class="kicker">SUPPLIER BILLING</span><h2>Payments stay with the supplier.</h2><p>Agentibe records verified sales and collects the supplier’s agreed commission separately. Buyers do not pay Agentibe for their orders.</p></div><p role="status" data-billing-status>Checking provider configuration…</p><div data-billing-settings></div>';
  const status = panel.querySelector("[data-billing-status]");
  try {
    const state = await api("/api/admin/collection");
    if (!panel.isConnected || configurationTab !== "billing") return;
    const selected = state.providers.find((p) => p.id === state.provider);
    panel.querySelector("[data-billing-settings]").innerHTML =
      '<dl class="admin-config-facts"><div><dt>Buyer checkout</dt><dd>Supplier website</dd></div><div><dt>Commission payer</dt><dd>Supplier, after a verified attributed sale</dd></div><div><dt>Selected provider</dt><dd>' +
      esc(state.provider || "Not selected") +
      "</dd></div><div><dt>Provider mode</dt><dd>" +
      esc(selected?.mode || "Not selected") +
      "</dd></div><div><dt>Automatic collection</dt><dd>" +
      badge(state.enabled ? "enabled" : "disabled") +
      '</dd></div></dl><section class="settings-info"><h3>Provider setup</h3><p>' +
      (state.providers.length
        ? "Registered adapters: " +
          state.providers
            .map((p) => esc(p.id) + " (" + esc(p.mode) + ")")
            .join(", ") +
          "."
        : "No commission provider adapter is loaded. Collection cannot be enabled yet.") +
      '</p><p>Provider credentials are configured in the server environment, never in buyer pages or public source files. Selecting a provider does not authorise a charge.</p><details><summary>Stripe server settings</summary><ul><li><code>AGENTIBE_COMMISSION_PROVIDER</code>: stripe</li><li><code>AGENTIBE_STRIPE_MODE</code>: test or live</li><li><code>AGENTIBE_STRIPE_SECRET_KEY</code>: private provider credential</li><li><code>AGENTIBE_STRIPE_WEBHOOK_SECRET</code>: signed billing-event verification</li><li><code>AGENTIBE_PUBLIC_ORIGIN</code>: public HTTPS origin</li><li><code>AGENTIBE_ALLOW_LIVE_COMMISSION</code>: explicit live-mode permission</li></ul><p>Configure secrets through the server’s protected environment file and restart the service. Validate sandbox payments, failures, refunds and reconciliation before authorising live collection.</p></details></section><ol class="admin-setup-steps"><li><strong>Connect and validate the provider</strong><span>Confirm the business account is eligible and signed billing events reach Agentibe.</span></li><li><strong>Agree supplier billing terms</strong><span>Each supplier accepts the applicable rate and current collection mandate.</span></li><li><strong>Enable collection deliberately</strong><span>Use the Commission workspace to prepare statements and reconcile provider-confirmed outcomes.</span></li></ol><button type="button" class="primary" data-open-commission>Open commission controls →</button>';
    panel.querySelector("[data-open-commission]").onclick = () =>
      root.querySelector('[data-tab="finance"]').click();
    status.textContent =
      "Configuration inspected. No payment or provider request was made.";
  } catch (error) {
    if (panel.isConnected)
      status.textContent =
        error.message || "Provider configuration could not be loaded.";
  }
}

async function loadAdminSecuritySettings(panel) {
  panel.innerHTML =
    '<div class="settings-panel-heading"><span class="kicker">PRIVATE ADMINISTRATION</span><h2>Control your admin access.</h2><p>Admin credentials are independent of buyer and supplier accounts. Google sign-in and public registration do not grant administrator access.</p></div><p data-security-status role="status">Loading your active sessions…</p><div data-security-settings></div>';
  const status = panel.querySelector("[data-security-status]"),
    body = panel.querySelector("[data-security-settings]");
  function show(state) {
    body.innerHTML =
      '<dl class="admin-config-facts"><div><dt>Admin email</dt><dd>' +
      esc(state.email) +
      "</dd></div><div><dt>Authentication</dt><dd>Private email and password</dd></div><div><dt>Public admin signup</dt><dd>Unavailable</dd></div><div><dt>Google admin sign-in</dt><dd>Unavailable — buyer-only authentication</dd></div></dl><h3>Your active sessions</h3>" +
      table(
        ["Session", "Expires"],
        state.sessions.map(
          (s) =>
            "<tr><td>" +
            esc(s.current ? "This browser" : "Another admin session") +
            "</td><td>" +
            date(s.expiresAt) +
            "</td></tr>",
        ),
      ) +
      '<p class="field-help">Only your own sessions are shown. Device names, IP addresses and session tokens are not exposed.</p><form data-revoke-admin-sessions><h3>Sign out other sessions</h3><p>Confirm your current password. This browser stays signed in.</p><label>Current admin password<input name="password" type="password" autocomplete="current-password" required maxlength="128"></label><label class="check"><input name="confirm" type="checkbox" required><span>Sign out my other administrator sessions.</span></label><button class="primary" type="submit">Sign out other sessions</button><p role="status"></p></form><aside class="warning"><strong>Production security work remains.</strong><p>Administrator MFA, granular operator roles and self-service admin recovery are not implemented. Record and complete these release gates before broad production access.</p></aside>';
    const form = body.querySelector("[data-revoke-admin-sessions]");
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const button = form.querySelector("button"),
        feedback = form.querySelector("[role=status]");
      button.disabled = true;
      configurationBusy = true;
      feedback.textContent =
        "Verifying your password and signing out other sessions…";
      try {
        const response = await api("/api/admin/security", {
          action: "revoke_other_sessions",
          password: form.elements.password.value,
          confirm: form.elements.confirm.checked,
        });
        form.reset();
        if (!panel.isConnected) return;
        show(response.security);
        status.textContent =
          response.result.revoked + " other admin sessions signed out.";
      } catch (error) {
        form.elements.password.value = "";
        if (panel.isConnected)
          feedback.textContent =
            error.message || "Sessions could not be updated.";
      } finally {
        configurationBusy = false;
        button.disabled = false;
      }
    };
  }
  try {
    const state = await api("/api/admin/security");
    if (!panel.isConnected || configurationTab !== "security") return;
    show(state);
    status.textContent = "Session information is current.";
  } catch (error) {
    if (panel.isConnected)
      status.textContent =
        error.message || "Session information could not be loaded.";
  }
}
