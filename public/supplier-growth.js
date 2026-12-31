function mountSupplierGrowth(target, data) {
  const preferences = data.growth?.preferences || {
    socialProfiles: {},
    monthlyAdvice: false,
  };
  let savedAdvice = !!preferences.monthlyAdvice,
    busy = false;
  let reports = [...(data.growth?.reports || [])].sort((a, b) =>
    b.period.localeCompare(a.period),
  );
  const root = document.createElement("section");
  root.className = "sd-growth sg-workspace";
  root.innerHTML = `<header class="sg-hero"><div><span class="sg-eyebrow" data-i18n="m38acaa7f">YOUR BUSINESS, MOVING FORWARD</span><h2 data-i18n="m42e324c8">Turn insight into<br data-i18n="mc84a9768">your next opportunity.</h2><p data-i18n="mfaf3e773">Understand your market, strengthen your presence and give buyers a better experience.</p><div class="sg-hero-actions"><button type="button" data-growth-open="market" data-i18n="made4caa9">Explore your market <span aria-hidden="true">↗</span></button><button type="button" data-growth-open="advice" data-i18n="mcb505a8e">View your action plan</button></div></div><div class="sg-hero-aside"><span class="sg-orbit" aria-hidden="true">↗</span><strong>Clarity. Direction. Progress.</strong><p data-i18n="mde9c1f2d">Practical suggestions, with the evidence behind them.</p><span class="sg-scope" data-i18n="mf56158d1">Company-wide insights</span></div></header>
  <nav class="sg-nav" aria-label="Business growth sections"><button type="button" data-growth-view="overview" aria-pressed="true" data-i18n="m6a494fba">Overview</button><button type="button" data-growth-view="market" aria-pressed="false" data-i18n="m8bd758a2">Market comparison</button><button type="button" data-growth-view="advice" aria-pressed="false" data-i18n="m2ce67483">Monthly action plan</button><button type="button" data-growth-view="presence" aria-pressed="false" data-i18n="m955d7290">Business presence</button></nav>
  <section data-growth-panel="overview"><div class="sg-section-heading"><div><span class="sg-eyebrow" data-i18n="mb3a72f18">YOUR STARTING POINT</span><h3 data-i18n="m48348652">A clear view of your business.</h3></div><p data-growth-period></p></div><div class="sg-metrics" data-growth-metrics></div><p class="sg-footnote" data-i18n="m82b69053">Activity counts are from the latest saved monthly report across your company. Connection counts describe your current setup.</p><div class="sg-paths"><article><span class="sg-number" data-i18n="mee8df292">01 / DISCOVER</span><h3 data-i18n="md79cb758">Know where you stand.</h3><p data-i18n="mfaac7ffb">Compare public prices, descriptions and delivery terms from similar businesses in your chosen market.</p><button type="button" data-growth-open="market" data-i18n="mba9ad60f">Compare competitors <span aria-hidden="true">→</span></button></article><article><span class="sg-number" data-i18n="m9ac57652">02 / IMPROVE</span><h3 data-i18n="m7278c6ad">Choose your next move.</h3><p data-i18n="m138078a7">Review a focused action plan based on recorded buyer enquiries, feedback and connection activity.</p><button type="button" data-growth-open="advice" data-i18n="mf1e9ab84">Open action plan <span aria-hidden="true">→</span></button></article><article><span class="sg-number" data-i18n="mf26d087f">03 / CONNECT</span><h3 data-i18n="mb9eadf42">Make your presence count.</h3><p data-i18n="m999ef824">Keep company profile links together and stay close to new demand with Seller Bot alerts.</p><button type="button" data-growth-open="presence" data-i18n="mfa629137">Manage presence <span aria-hidden="true">→</span></button></article></div><aside class="sg-evidence-note"><span aria-hidden="true">◎</span><div><strong>Useful insight starts with reliable information.</strong><p data-i18n="madd03721">Market reports link to public sources. Monthly advice uses Agentibe activity, with missing information clearly identified. You decide what to act on.</p></div></aside></section>
  <section data-growth-panel="market" hidden></section>
  <section data-growth-panel="advice" hidden><div class="sg-section-heading"><div><span class="sg-eyebrow">FROM ACTIVITY TO ACTION</span><h3>Your monthly action plan.</h3><p>A short list of improvements, grounded in your recorded activity.</p></div><button type="button" class="primary" data-generate-growth>Prepare monthly advice</button></div><div class="sg-report-toolbar"><label>Saved reports<select data-growth-history aria-label="Saved monthly reports"></select></label><span data-growth-advice-state class="sg-state"></span></div><p data-growth-advice-status role="status" aria-live="polite"></p><div data-growth-results></div></section>
  <section data-growth-panel="presence" hidden><div class="sg-section-heading"><div><span class="sg-eyebrow">VISIBLE. AVAILABLE. CONNECTED.</span><h3>Your business presence.</h3><p>Keep public profiles and communication preferences in one place.</p></div></div><div class="sg-presence-layout"><form class="sg-profile-form"><h4>Company profile links</h4><p>Save your public business pages. These links do not import reviews or publish to social accounts.</p><div class="sd-growth-grid" data-growth-profiles></div><div class="sg-preference"><label class="growth-consent"><input type="checkbox" name="monthlyAdvice"><span><strong>Monthly business advice</strong><small>Use aggregate Agentibe activity counts with OpenAI to prepare a monthly action plan. Buyer messages, credentials and contact details are excluded.</small></span></label><p>Reports cover the previous calendar month in UTC and are saved here. No automatic social posting or email campaign.</p></div><div class="sg-form-footer"><button class="primary" type="submit" data-i18n="m521527d2">Save preferences</button><p role="status" aria-live="polite" data-growth-status></p></div></form><aside class="sg-presence-aside"><article><span class="sg-number">STAY RESPONSIVE</span><h4>Be there when buyers need you.</h4><p>Set up Seller Bot on your device and manage your notification preferences.</p><a class="primary" href="/supplier/mobile">Get Seller Bot <span aria-hidden="true">↗</span></a><a href="/supplier/devices">Manage alert devices →</a></article><article><span class="sg-number">BUILD CONFIDENCE</span><h4>Learn from buyer feedback.</h4><p>See purchase-linked reviews and respond thoughtfully to your customers.</p><button type="button" data-growth-reviews>View buyer reviews →</button></article></aside></div></section>`;
  target.append(root);
  const panels = [...root.querySelectorAll("[data-growth-panel]")],
    nav = [...root.querySelectorAll("[data-growth-view]")];
  function select(view, focus = false) {
    panels.forEach((p) => (p.hidden = p.dataset.growthPanel !== view));
    nav.forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.growthView === view));
      b.classList.toggle("is-active", b.dataset.growthView === view);
    });
    if (focus) {
      const heading = root.querySelector(`[data-growth-panel="${view}"] h3`);
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    }
  }
  nav.forEach((b) => (b.onclick = () => select(b.dataset.growthView)));
  root
    .querySelectorAll("[data-growth-open]")
    .forEach((b) => (b.onclick = () => select(b.dataset.growthOpen, true)));
  root.querySelector("[data-growth-reviews]").onclick = () =>
    sdxNavigate("reviews");
  const market = root.querySelector('[data-growth-panel="market"]');
  if (typeof mountSupplierCompetition === "function")
    mountSupplierCompetition(market, data);
  else
    market.textContent =
      "Market comparison could not be loaded. Refresh this page to try again.";
  const metrics = root.querySelector("[data-growth-metrics]"),
    period = root.querySelector("[data-growth-period]");
  function updateMetrics(report) {
    period.textContent = report
      ? "Activity month: " + report.period
      : "Save a monthly report to see activity";
    metrics.replaceChildren();
    const facts = report?.facts;
    const connected = (data.connections || []).filter(
      (c) =>
        c.connectionComplete ||
        (c.configured &&
          c.test?.status === "search_reachable" &&
          c.test.sampleCount > 0 &&
          c.health?.status !== "unavailable"),
    ).length;
    for (const [label, value, note] of [
      ["Buyer enquiries", facts?.enquiries, "Recorded in the report month"],
      [
        "Awaiting your reply",
        facts?.unansweredEnquiries,
        "From that month’s enquiries",
      ],
      [
        "Published reviews",
        facts?.publishedReviews,
        "Published in the report month",
      ],
      ["Connected websites", connected, "Current read-only connections"],
    ]) {
      const card = document.createElement("article"),
        name = document.createElement("span"),
        number = document.createElement("strong"),
        detail = document.createElement("small");
      name.textContent = label;
      number.textContent = Number.isFinite(value)
        ? new Intl.NumberFormat().format(value)
        : "—";
      detail.textContent = note;
      card.append(name, number, detail);
      metrics.append(card);
    }
  }
  updateMetrics(reports[0]);
  const form = root.querySelector(".sg-profile-form"),
    status = root.querySelector("[data-growth-status]"),
    grid = root.querySelector("[data-growth-profiles]"),
    adviceStatus = root.querySelector("[data-growth-advice-status]"),
    result = root.querySelector("[data-growth-results]"),
    historySelect = root.querySelector("[data-growth-history]"),
    generateButton = root.querySelector("[data-generate-growth]");
  for (const [key, name] of [
    ["facebook", "Facebook"],
    ["instagram", "Instagram"],
    ["linkedin", "LinkedIn"],
    ["youtube", "YouTube"],
    ["tiktok", "TikTok"],
    ["x", "X / Twitter"],
  ]) {
    const label = document.createElement("label"),
      input = document.createElement("input");
    label.textContent = name;
    input.type = "url";
    input.name = key;
    input.maxLength = 1000;
    input.placeholder = "https://";
    input.autocomplete = "url";
    input.value = preferences.socialProfiles?.[key] || "";
    label.append(input);
    grid.append(label);
  }
  form.elements.monthlyAdvice.checked = savedAdvice;
  function adviceState() {
    generateButton.disabled = busy || !savedAdvice;
    root.querySelector("[data-growth-advice-state]").textContent = savedAdvice
      ? "Monthly advice enabled"
      : "Monthly advice paused";
  }
  function show(report) {
    result.replaceChildren();
    if (!report) {
      const empty = document.createElement("div");
      empty.className = "sg-empty";
      const h = document.createElement("h4"),
        p = document.createElement("p"),
        b = document.createElement("button");
      h.textContent = "Your next steps start here.";
      p.textContent = savedAdvice
        ? "Prepare your first report to see a focused plan based on last month’s Agentibe activity."
        : "Enable monthly advice in Business presence, then prepare your first action plan.";
      b.type = "button";
      b.textContent = "Manage advice preferences →";
      b.onclick = () => select("presence", true);
      empty.append(h, p, b);
      result.append(empty);
      return;
    }
    const summary = document.createElement("article"),
      stamp = document.createElement("span"),
      h = document.createElement("h4"),
      p = document.createElement("p");
    summary.className = "sg-report-summary";
    stamp.className = "sg-eyebrow";
    stamp.textContent = "ACTIVITY MONTH " + report.period;
    h.textContent = "Your business, in perspective.";
    p.textContent = report.advice.summary;
    summary.append(stamp, h, p);
    result.append(summary);
    const list = document.createElement("ol");
    list.className = "sg-action-list";
    for (const [index, action] of report.advice.actions.entries()) {
      const li = document.createElement("li"),
        number = document.createElement("span"),
        body = document.createElement("div"),
        title = document.createElement("h4"),
        reason = document.createElement("p"),
        step = document.createElement("p"),
        label = document.createElement("strong");
      number.className = "sg-action-number";
      number.textContent = String(index + 1).padStart(2, "0");
      title.textContent = action.title;
      reason.textContent = action.reason;
      label.textContent = "Next step: ";
      step.append(label, document.createTextNode(action.nextStep));
      body.append(title, reason, step);
      li.append(number, body);
      list.append(li);
    }
    result.append(list);
    const details = document.createElement("details"),
      caption = document.createElement("summary"),
      meta = document.createElement("p");
    details.className = "sg-report-evidence";
    caption.textContent = "Report basis and limitations";
    meta.textContent =
      "Generated " +
      new Date(report.generatedAt).toLocaleString() +
      ". AI suggestions for your review; no changes have been made to your business.";
    details.append(caption, meta);
    for (const limitation of report.facts?.limitations || []) {
      const p = document.createElement("p");
      p.textContent = limitation;
      details.append(p);
    }
    result.append(details);
  }
  function savedReports() {
    historySelect.replaceChildren();
    if (!reports.length) {
      const o = document.createElement("option");
      o.textContent = "No saved reports yet";
      historySelect.append(o);
      historySelect.disabled = true;
    } else {
      historySelect.disabled = false;
      reports.forEach((r, i) => {
        const o = document.createElement("option");
        o.value = String(i);
        o.textContent =
          r.period + " · " + new Date(r.generatedAt).toLocaleDateString();
        historySelect.append(o);
      });
    }
  }
  historySelect.onchange = () => show(reports[Number(historySelect.value)]);
  savedReports();
  show(reports[0]);
  adviceState();
  form.oninput = () => {
    status.textContent = "You have unsaved changes.";
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const button = form.querySelector("[type=submit]");
    button.disabled = true;
    form.setAttribute("aria-busy", "true");
    status.textContent = "Saving preferences…";
    const socialProfiles = {};
    for (const input of form.querySelectorAll("input[type=url]"))
      socialProfiles[input.name] = input.value;
    try {
      const enabled = form.elements.monthlyAdvice.checked;
      const result=await api("/api/supplier-dashboard", dashboardCommandInput(form,{
        action: "growth_preferences",
        socialProfiles,
        monthlyAdvice: enabled,
        confirmAI: enabled,
        expectedRevision:data.growth.preferences?.revision??'0',
      }));
      if(result.result?.revision)data.growth.preferences.revision=result.result.revision;
      if (!root.isConnected) return;
      savedAdvice = enabled;
      adviceState();
      if (!reports.length) show(null);
      status.textContent = "Preferences saved.";
    } catch (error) {
      if (root.isConnected)
        status.textContent =
          error.message || "Preferences could not be saved. Try again.";
    } finally {
      button.disabled = false;
      form.removeAttribute("aria-busy");
    }
  };
  generateButton.onclick = async () => {
    if (busy || !savedAdvice) return;
    busy = true;
    adviceState();
    result.setAttribute("aria-busy", "true");
    adviceStatus.textContent =
      "Preparing your action plan. Your existing reports remain available.";
    generateButton.textContent = "Preparing advice…";
    try {
      const response = await api("/api/supplier-dashboard", {
        action: "growth_advice",
      });
      if (!root.isConnected) return;
      let report = response.result;
      if(report.job){
        adviceStatus.textContent='Your request is queued. You can leave this page; we will notify you when it is ready.';
        let state=report;
        for(let attempt=0;attempt<65;attempt++){
          if(!root.isConnected)return;
          await new Promise(resolve=>setTimeout(resolve,2000));
          state=(await api('/api/supplier-dashboard',{action:'competitor_status',jobId:report.job.id})).result;
          if(state.job.state==='completed'&&state.report){report=state.report;break;}
          if(state.job.state==='failed')throw Error(state.job.error||'Advice could not be completed.');
        }
        if(report.job)throw Error('Advice is still being prepared. Check your notifications and saved reports shortly.');
      }
      reports = [report, ...reports.filter((r) => r.id !== report.id)].sort(
        (a, b) => b.period.localeCompare(a.period),
      );
      savedReports();
      historySelect.value = String(
        reports.findIndex((r) => r.id === report.id),
      );
      show(report);
      updateMetrics(reports[0]);
      adviceStatus.textContent = "Your monthly action plan is ready.";
    } catch (error) {
      if (root.isConnected)
        adviceStatus.textContent =
          error.message || "Advice could not be prepared. Try again.";
    } finally {
      busy = false;
      generateButton.textContent = "Prepare monthly advice";
      result.removeAttribute("aria-busy");
      if (root.isConnected) adviceState();
    }
  };
  select("overview");
}

function mountSupplierEnquiryReplies(target, data) {
  for (const enquiry of data.enquiries || []) {
    if (!enquiry.buyerAccountId && enquiry.canReply !== true) continue;
    const section = document.createElement("section");
    section.className = "sd-section";
    const h = document.createElement("h3");
    h.textContent = enquiry.offerTitle || "Buyer conversation";
    section.append(h);
    for (const message of enquiry.messages || []) {
      const p = document.createElement("p");
      p.textContent =
        (message.role === "supplier" ? "You: " : "Buyer: ") + message.message;
      section.append(p);
    }
    const form = document.createElement("form");
    form.innerHTML =
      '<label>Your reply<textarea name="message" maxlength="3000" required></textarea></label><label><input type="checkbox" name="confirm" required> Send this reply to the buyer in Agentibe.</label><button class="primary" type="submit">Send reply</button><p role="status"></p>';
    let replyAttempt=null;
    form.onsubmit = async (event) => {
      event.preventDefault();
      const button = form.querySelector("button"),
        status = form.querySelector("[role=status]");
      button.disabled = true;
      try {
        const currentMessage=form.elements.message.value;if(!replyAttempt||replyAttempt.message!==currentMessage)replyAttempt={message:currentMessage,id:crypto.randomUUID()};
        await api("/api/supplier-dashboard", {
          action: "enquiry_reply",
          requestId: replyAttempt.id,
          enquiryId: enquiry.id,
          message: form.elements.message.value,
          confirm: form.elements.confirm.checked,
        });
        await mountSupplierDashboard();
      } catch (error) {
        status.textContent = error.message;
        button.disabled = false;
      }
    };
    section.append(form);
    mountSupplierQuotationControls(section, enquiry, data);
    target.prepend(section);
  }
}

function mountSupplierQuotationControls(section, enquiry, data) {
  const quotes = (data.quotations || [])
    .filter((q) => q.enquiryId === enquiry.id)
    .slice(-5);
  for (const quote of quotes) {
    const card = document.createElement("article"),
      h = document.createElement("h4"),
      terms = document.createElement("p"),
      state = document.createElement("p");
    h.textContent =
      "Quotation · " +
      new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: quote.currency,
      }).format(
        quote.amountMinor /
          10 **
            new Intl.NumberFormat("en", {
              style: "currency",
              currency: quote.currency,
            }).resolvedOptions().maximumFractionDigits,
      );
    terms.textContent = quote.terms;
    state.textContent =
      quote.status.replaceAll("_", " ") +
      " · expires " +
      new Date(quote.validUntil).toLocaleString();
    card.append(h, terms, state);
    if (quote.status === "draft_not_sent") {
      const form = document.createElement("form");
      form.innerHTML =
        '<label>Quotation checkout URL on your website<input type="url" name="checkoutUrl" required placeholder="https://yourwebsite.com/quote/..."></label><label><input name="confirm" type="checkbox" required> Send these exact terms and this subtotal to the buyer.</label><button type="submit" class="primary">Send quotation</button><p role="status"></p>';
      form.onsubmit = async (event) => {
        event.preventDefault();
        const button = form.querySelector("button");
        button.disabled = true;
        try {
          await api("/api/supplier-dashboard", {
            action: "quote_send",
            quoteId: quote.id,
            checkoutUrl: form.elements.checkoutUrl.value,
            confirm: form.elements.confirm.checked,
          });
          await mountSupplierDashboard();
        } catch (error) {
          form.querySelector("[role=status]").textContent = error.message;
          button.disabled = false;
        }
      };
      card.append(form);
    }
    if (quote.status === "sent") {
      const button = document.createElement("button"),
        status = document.createElement("p");
      button.type = "button";
      button.textContent = "Withdraw quotation";
      status.setAttribute("role", "status");
      button.onclick = async () => {
        button.disabled = true;
        try {
          await api("/api/supplier-dashboard", {
            action: "quote_withdraw",
            quoteId: quote.id,
            confirm: true,
          });
          await mountSupplierDashboard();
        } catch (error) {
          status.textContent = error.message;
          button.disabled = false;
        }
      };
      card.append(button, status);
    }
    section.append(card);
  }
}
