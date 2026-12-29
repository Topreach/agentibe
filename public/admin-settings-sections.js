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
  panel.classList.add("admin-security-panel");
  panel.innerHTML =
    '<div class="settings-panel-heading"><span class="kicker">YOUR PRIVATE ADMIN ACCOUNT</span><h2>Security that stays with you.</h2><p>Manage your authenticator, recovery codes, password and active sessions. Google sign-in is unavailable for administrators.</p></div><p role="status" data-security-status>Loading your security settings…</p><div data-security-settings></div>';
  const status = panel.querySelector("[data-security-status]"),
    body = panel.querySelector("[data-security-settings]");
  const current = () =>
    panel.isConnected &&
    (tab === "security" ||
      (tab === "configuration" && configurationTab === "security"));
  function proof(state) {
    return (
      '<label>Current admin password<input name="password" type="password" autocomplete="current-password" maxlength="128" required></label>' +
      (state.mfaEnabled
        ? '<label>Fresh authenticator or unused recovery code<input name="code" autocomplete="one-time-code" maxlength="48" required></label><p class="field-help">Each code is accepted once. If you just signed in, wait for the next authenticator code.</p>'
        : "")
    );
  }
  function show(state) {
    body.innerHTML =
      '<div class="admin-security-summary"><article><span>Two-step verification</span><strong>' +
      esc(state.mfaEnabled ? "Enabled" : "Not set up") +
      "</strong><small>" +
      esc(
        state.mfaRequired
          ? "Required for production access"
          : "Set up before production use",
      ) +
      "</small></article><article><span>Recovery codes remaining</span><strong>" +
      Number(state.recoveryCodesRemaining || 0) +
      "</strong><small>Private, one-use backup codes</small></article><article><span>Your operator role</span><strong>" +
      esc(state.operatorRole || "owner") +
      '</strong><small>Permissions are enforced by the server</small></article></div><section class="card"><h3>Authenticator & recovery</h3><p>Scan the setup code with an authenticator app. Keep recovery codes somewhere safe and separate from your device.</p><details><summary>' +
      (state.mfaEnabled
        ? "Replace your authenticator"
        : "Set up your authenticator") +
      '</summary><form data-admin-security-action="enroll">' +
      proof(state) +
      '<p>For replacement, the old authenticator remains valid until the new one is confirmed. Existing sessions and recovery codes are revoked after confirmation.</p><label class="check"><input name="confirm" type="checkbox" required><span>I want to set up and verify an authenticator.</span></label><button class="primary" type="submit">Start secure setup</button><p role="status"></p></form></details>' +
      (state.mfaEnabled
        ? '<details><summary>Generate new recovery codes</summary><form data-admin-security-action="recovery_codes">' +
          proof(state) +
          '<label class="check"><input name="confirm" type="checkbox" required><span>Replace all previous recovery codes.</span></label><button class="primary" type="submit">Generate new codes</button><p role="status"></p></form></details>'
        : "") +
      '</section><section class="card"><h3>Change your password</h3><form data-admin-security-action="change_password">' +
      proof(state) +
      '<label>New password<input name="newPassword" type="password" autocomplete="new-password" minlength="15" maxlength="128" required></label><label>Confirm new password<input name="confirmPassword" type="password" autocomplete="new-password" minlength="15" maxlength="128" required></label><label class="check"><input name="confirm" type="checkbox" required><span>Change my password and sign out all existing sessions.</span></label><button class="primary" type="submit">Change password</button><p role="status"></p></form></section><section class="card"><h3>Your active sessions</h3>' +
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
      '<p class="field-help">Sessions expire after 30 minutes without authenticated activity, and after eight hours at most.</p><details><summary>Sign out other sessions</summary><form data-admin-security-action="revoke_other_sessions">' +
      proof(state) +
      '<label class="check"><input name="confirm" type="checkbox" required><span>Sign out my other administrator sessions. Keep this browser signed in.</span></label><button class="primary" type="submit">Sign out other sessions</button><p role="status"></p></form></details></section><section class="card"><h3>Recent account security activity</h3>' +
      table(
        ["Event", "Time"],
        (state.audit || []).map(
          (a) =>
            "<tr><td>" +
            label(a.action) +
            "</td><td>" +
            date(a.at) +
            "</td></tr>",
        ),
      ) +
      "</section>" +
      (state.operatorRole === "owner"
        ? '<section class="card"><h3>Operator permissions</h3><p>Review existing administrators and assign only the access they need. New administrators are provisioned privately from the server terminal.</p><button type="button" data-manage-operators>Manage operators</button><div data-operator-management></div></section>'
        : "");
    body.querySelectorAll("[data-admin-security-action]").forEach((form) => {
      form.onsubmit = async (event) => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        const button = form.querySelector("[type=submit]"),
          feedback = form.querySelector("[role=status]");
        if (
          form.elements.newPassword &&
          form.elements.newPassword.value !==
            form.elements.confirmPassword.value
        ) {
          feedback.textContent = "The new passwords must match.";
          return;
        }
        button.disabled = true;
        configurationBusy = true;
        feedback.textContent = "Verifying your request…";
        const input = {
          action: form.dataset.adminSecurityAction,
          password: form.elements.password.value,
          code: form.elements.code?.value,
          confirm: form.elements.confirm.checked,
          ...(form.elements.newPassword
            ? {
                newPassword: form.elements.newPassword.value,
                confirmPassword: form.elements.confirmPassword.value,
              }
            : {}),
        };
        try {
          const response = await api("/api/admin/security", input);
          form.reset();
          if (!current()) return;
          if (response.next) {
            location.href = "/admin/login";
            return;
          }
          if (response.recoveryCodes) {
            renderAdminRecoveryCodes(response.recoveryCodes);
            return;
          }
          if (response.result?.signInRequired) {
            location.href = "/admin/login";
            return;
          }
          show(response.security);
          status.textContent =
            response.result.revoked + " other sessions signed out.";
        } catch (error) {
          form.elements.password.value = "";
          if (form.elements.code) form.elements.code.value = "";
          if (current()) feedback.textContent = error.message;
        } finally {
          configurationBusy = false;
          button.disabled = false;
        }
      };
    });
    body
      .querySelector("[data-manage-operators]")
      ?.addEventListener("click", async (event) => {
        event.currentTarget.disabled = true;
        await loadAdminOperators(
          body.querySelector("[data-operator-management]"),
          state,
        );
        event.currentTarget.disabled = false;
      });
  }
  try {
    const state = await api("/api/admin/security");
    if (!current()) return;
    show(state);
    status.textContent = "Security settings are current.";
  } catch (error) {
    if (current()) status.textContent = error.message;
  }
}
async function loadAdminOperators(target, state) {
  target.innerHTML = '<p role="status">Loading operators…</p>';
  try {
    const response = await api("/api/admin/operators");
    if (!target.isConnected) return;
    target.innerHTML =
      table(
        ["Administrator", "Role", "Status", "Authenticator"],
        response.operators.map(
          (o) =>
            "<tr><td>" +
            esc(o.email) +
            "</td><td>" +
            esc(o.operatorRole) +
            "</td><td>" +
            esc(o.active ? "Active" : "Disabled") +
            "</td><td>" +
            esc(o.mfaEnabled ? "Enabled" : "Setup required") +
            "</td></tr>",
        ),
      ) +
      '<form data-operator-role-form><label>Administrator<select name="id">' +
      response.operators
        .map(
          (o) =>
            '<option value="' + esc(o.id) + '">' + esc(o.email) + "</option>",
        )
        .join("") +
      '</select></label><label>Role<select name="operatorRole"><option value="owner">Owner — all platform controls</option><option value="operations">Operations — suppliers and integrations</option><option value="support">Support — customer cases and replies</option><option value="finance">Finance — commission and reconciliation</option><option value="auditor">Auditor — read-only access</option></select></label><label class="check"><input name="active" type="checkbox"><span>Account is active</span></label><label>Your current password<input name="password" type="password" autocomplete="current-password" required maxlength="128"></label>' +
      (state.mfaEnabled
        ? '<label>Your fresh authenticator or recovery code<input name="code" autocomplete="one-time-code" required maxlength="48"></label>'
        : "") +
      '<label class="check"><input name="confirm" type="checkbox" required><span>Apply this role and revoke the selected administrator’s sessions.</span></label><button class="primary" type="submit">Update operator permissions</button><p role="status"></p></form>';
    const form = target.querySelector("form"),
      select = () => {
        const selected = response.operators.find(
          (o) => o.id === form.elements.id.value,
        );
        form.elements.operatorRole.value = selected.operatorRole;
        form.elements.active.checked = selected.active;
      };
    form.elements.id.onchange = select;
    select();
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const button = form.querySelector("[type=submit]"),
        status = form.querySelector("[role=status]");
      button.disabled = true;
      configurationBusy = true;
      try {
        const response = await api("/api/admin/operators", {
          id: form.elements.id.value,
          operatorRole: form.elements.operatorRole.value,
          active: form.elements.active.checked,
          password: form.elements.password.value,
          code: form.elements.code?.value,
          confirm: form.elements.confirm.checked,
        });
        form.reset();
        if (response.result.currentSessionRevoked) {
          location.href = "/admin/login";
          return;
        }
        await loadAdminOperators(target, state);
      } catch (error) {
        status.textContent = error.message;
        form.elements.password.value = "";
        if (form.elements.code) form.elements.code.value = "";
      } finally {
        configurationBusy = false;
        button.disabled = false;
      }
    };
  } catch (error) {
    if (target.isConnected) target.textContent = error.message;
  }
}

let adminHealthRequest=0;
async function loadApplicationHealth(panel){
 const request=++adminHealthRequest;
 panel.innerHTML='<section class="admin-health-heading"><div><span class="kicker">SYSTEM STATUS</span><h2>Application health</h2><p>Checks reflect this application and its shared services. External delivery and production acceptance require separate tests.</p></div><button type="button" class="secondary" data-health-refresh>Refresh checks</button></section><p role="status" data-health-status>Checking application services…</p><div data-health-body></div>';
 const refresh=panel.querySelector('[data-health-refresh]');refresh.onclick=()=>loadApplicationHealth(panel);refresh.disabled=true;
 const started=performance.now();
 try{
  const result=await api('/api/admin/readiness');if(!panel.isConnected||request!==adminHealthRequest)return;
  const checks=Array.isArray(result.checks)?result.checks:[],attention=checks.filter(c=>!['ready','configured'].includes(c.status)).length;
  panel.querySelector('[data-health-status]').textContent='Checked '+new Date(result.checkedAt||Date.now()).toLocaleString()+' · Response '+Math.round(performance.now()-started)+' ms';
  panel.querySelector('[data-health-body]').innerHTML='<div class="admin-health-summary"><article><span>Checks completed</span><strong>'+checks.length+'</strong></article><article><span>Need attention or validation</span><strong>'+attention+'</strong></article><article><span>Release acceptance</span><strong>'+(result.productionReleaseApproved?'Approved':'Not certified')+'</strong></article></div><div class="admin-health-checks">'+checks.map(c=>'<article class="admin-health-check"><div><h3>'+esc(c.label)+'</h3><p>'+esc(c.detail)+'</p></div><span class="health-state '+(['ready','configured'].includes(c.status)?'health-ready':'health-attention')+'">'+label(c.status)+'</span></article>').join('')+'</div><p class="field-help">This response time measures the admin health request, not buyer search or supplier API latency. Refresh is manual; this screen does not send emails, charge suppliers or query supplier catalogues.</p>';
  try{
   const mon=await api('/api/admin/monitoring');if(!panel.isConnected||request!==adminHealthRequest)return;
   const alerts=Array.isArray(mon.alerts)?mon.alerts:[],metrics=[['Worker heartbeat',mon.worker?.alive===true?'Alive '+(mon.worker?.lastHeartbeatSecondsAgo??'?')+'s ago':'Missing'],['Jobs queued / dead',(mon.jobs?.queued??0)+' / '+(mon.jobs?.dead??0)],['Connections unhealthy',(mon.connections?.unavailable??0)+' of '+(mon.connections?.enabled??0)],['Stale push feeds',mon.feed?.stale??0],['Outbound notify backlog',mon.notifications?.queued??0],['Buyer-AI failures today',(mon.ai?.errors??0)+' of '+(mon.ai?.total??0)],['Orders last 24h',mon.commerce?.orders24h??0],['Buyer reports overdue',mon.commerce?.buyerReportsOverdue??0],['Overdue invoices',mon.commerce?.invoicesOverdue??0]];
   panel.querySelector('[data-health-body]').insertAdjacentHTML('beforeend','<div class="admin-health-checks"><h3 style="grid-column:1/-1">Live operations metrics</h3>'+metrics.map(([n,v])=>'<article class="admin-health-check"><div><h3>'+esc(String(n))+'</h3></div><span class="health-state '+(n==='Worker heartbeat'&&mon.worker?.alive!==true?'health-attention':'health-ready')+'">'+esc(String(v))+'</span></article>').join('')+'</div><div class="admin-health-checks"><h3 style="grid-column:1/-1">Operations alerts</h3>'+(alerts.length?alerts.map(a=>'<article class="admin-health-check"><div><h3>'+esc(a.id)+'</h3><p>'+esc(a.detail||'')+'</p></div><span class="health-state '+(['critical','warning'].includes(a.severity)?'health-attention':'health-ready')+'">'+esc(label(a.severity||'warning'))+'</span></article>').join(''):'<article class="admin-health-check"><div><h3>No active alerts</h3><p>All monitored signals are within their expected bounds.</p></div><span class="health-state health-ready">Clear</span></article>')+'</div>');
  }catch{if(panel.isConnected&&request===adminHealthRequest)panel.querySelector('[data-health-body]').insertAdjacentHTML('beforeend','<p class="field-help">Live operations metrics are unavailable on this runtime.</p>');}
 }catch(error){if(panel.isConnected&&request===adminHealthRequest){panel.querySelector('[data-health-status]').textContent='Health checks could not complete: '+error.message;panel.querySelector('[data-health-status]').setAttribute('role','alert');}}
 finally{if(panel.isConnected&&request===adminHealthRequest)refresh.disabled=false;}
}
