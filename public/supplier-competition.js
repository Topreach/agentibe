function mountSupplierCompetition(target, data) {
  const section = document.createElement("section");
  section.className = "sd-section competitor-insights";
  section.innerHTML =
    "<div class=\"competitor-heading\"><span class=\"sd-section-kicker\">COMPETITOR INSIGHTS</span><h3>See your market. Find your next improvement.</h3><p>Compare public product or service information from businesses in your chosen area. Get practical suggestions for your own business.</p></div><form class=\"competitor-form\"><div class=\"sd-growth-grid\"><label>Your business website<select name=\"websiteId\" required></select></label><label>What do you offer?<select name=\"offeringType\"><option value=\"goods\">Products</option><option value=\"services\" data-i18n=\"m63b30055\">Services</option><option value=\"both\" data-i18n=\"mb8939340\">Products and services</option></select></label><label class=\"competitor-wide\">Product or service to compare<input name=\"offering\" required maxlength=\"300\" placeholder=\"For example: ergonomic office chairs, or mobile app development\"></label><label>Research area<select name=\"scope\"><option value=\"local\" data-i18n=\"m9c890c5d\">City / local area</option><option value=\"country\" data-i18n=\"m4f4fe71\">Country</option><option value=\"global\">International</option></select></label><label data-i18n=\"m4f4fe71\">Country<select name=\"country\"><option value=\"\" data-i18n=\"mdb9a6cda\">Choose country</option></select></label><label data-i18n=\"m9c890c5d\">City / local area<input name=\"city\" maxlength=\"100\" placeholder=\"For example: Manama\"></label><label>Reference currency (optional)<input name=\"currency\" maxlength=\"3\" placeholder=\"For example: BHD\"></label><label class=\"competitor-wide\">Your public offer description (optional)<textarea name=\"publicDescription\" maxlength=\"800\" rows=\"3\" placeholder=\"Public features, pricing basis or delivery terms you want to compare\"></textarea></label></div><label class=\"growth-consent sg-research-permission\"><input name=\"confirmPublicResearch\" type=\"checkbox\" required><span><strong>Allow public market research <small data-i18n=\"m51e4b240\">Required</small></strong><span>Use my business website, offering and selected location with OpenAI web search to prepare this comparison. I will not include private customer information.</span></span></label><p class=\"hint\">Up to five suggested competitors. Three new checks per day; matching reports are reused for 24 hours. Public prices are snapshots, not confirmed quotations.</p><button class=\"primary\" type=\"submit\">Find competitors & compare</button><p role=\"status\" aria-live=\"polite\" data-competition-status></p></form><div data-competition-history></div><div data-competition-result><div class=\"sg-empty\"><h4>Your market, in perspective.</h4><p>Choose an offering and a location above. Your comparison will show sourced public information and practical areas to improve.</p></div></div>";
  target.append(section);
  const form = section.querySelector("form"),
    status = section.querySelector("[data-competition-status]"),
    result = section.querySelector("[data-competition-result]"),
    history = section.querySelector("[data-competition-history]");
  const connections = data.connections || [];
  for (const site of connections) {
    const option = document.createElement("option");
    option.value = site.id;
    try {
      option.textContent = new URL(site.url).hostname;
    } catch {
      option.textContent = site.url;
    }
    form.elements.websiteId.append(option);
  }
  if (!connections.length) {
    form.querySelector("[type=submit]").disabled = true;
    status.textContent =
      "Add your business website in Websites & APIs before researching competitors.";
  }
  const names = new Intl.DisplayNames([document.documentElement.lang || "en"], {
      type: "region",
      fallback: "none",
    }),
    countries = [];
  for (let a = 65; a <= 90; a++)
    for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b),
        name = names.of(code);
      if (name && code !== "ZZ") countries.push({ code, name });
    }
  countries.sort((a, b) => a.name.localeCompare(b.name));
  for (const country of countries) {
    const option = document.createElement("option");
    option.value = country.code;
    option.textContent = country.name;
    form.elements.country.append(option);
  }
  form.elements.country.value =
    data.registration?.country || data.account?.profile?.country || "";
  form.elements.city.value = data.account?.profile?.area || "";
  function area() {
    form.elements.country.required = form.elements.scope.value !== "global";
    form.elements.country.closest("label").hidden =
      form.elements.scope.value === "global";
    form.elements.city.required = form.elements.scope.value === "local";
    form.elements.city.closest("label").hidden =
      form.elements.scope.value !== "local";
  }
  form.elements.scope.onchange = area;
  area();
  const link = (parent, source, label) => {
    try {
      const url = new URL(source.url);
      if (url.protocol !== "https:" || url.username || url.password) return;
      const a = document.createElement("a");
      a.href = url.href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = label || source.title || url.hostname;
      parent.append(a);
    } catch {}
  };
  function show(report) {
    result.replaceChildren();
    const heading = document.createElement("h4"),
      scope = document.createElement("p"),
      overview = document.createElement("p");
    heading.textContent = "Comparison: " + report.request.offering;
    scope.textContent = [
      report.request.city,
      report.request.country || "International",
      new Date(report.checkedAt).toLocaleString(),
    ]
      .filter(Boolean)
      .join(" · ");
    overview.textContent = "AI overview: " + report.overview;
    result.append(heading, scope, overview);
    if (!report.competitors.length) {
      const empty = document.createElement("p");
      empty.textContent =
        "No sufficiently sourced competitors were found. Try a more specific offering or change your research area.";
      result.append(empty);
    }
    const wrap = document.createElement("div");
    wrap.className = "competitor-table-wrap";
    const table = document.createElement("table");
    table.className = "competitor-table";
    wrap.tabIndex = 0;
    wrap.setAttribute("role", "region");
    wrap.setAttribute(
      "aria-label",
      "Competitor comparison table. Scroll horizontally for more columns.",
    );
    const caption = document.createElement("caption");
    caption.textContent =
      "Publicly reported information · no cheapest or quality ranking";
    table.append(caption);
    const head = document.createElement("thead"),
      header = document.createElement("tr");
    for (const title of [
      "Business",
      "Location / service area",
      "Published price & basis",
      "Product / service description",
      "Advertised delivery / turnaround",
    ]) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = title;
      header.append(th);
    }
    head.append(header);
    table.append(head);
    const body = document.createElement("tbody");
    const rows = [
      {
        name: "Your business · " + report.request.companyName,
        website: report.request.website,
        ...report.ownBusiness,
      },
      ...report.competitors,
    ];
    for (const company of rows) {
      const row = document.createElement("tr"),
        name = document.createElement("th");
      name.scope = "row";
      link(name, { url: company.website }, company.name);
      if (company.matchReason) {
        const reason = document.createElement("small");
        reason.textContent = "Suggested match: " + company.matchReason;
        name.append(reason);
      }
      row.append(name);
      for (const field of ["location", "price", "description", "delivery"]) {
        const cell = document.createElement("td"),
          fact = company[field],
          text = document.createElement("p");
        text.textContent =
          fact?.value || "Not confirmed in the available sources";
        cell.append(text);
        const citations = document.createElement("div");
        citations.className = "competitor-sources";
        for (const [i, source] of (fact?.sources || []).entries())
          link(citations, source, "Source " + (i + 1));
        cell.append(citations);
        row.append(cell);
      }
      body.append(row);
    }
    table.append(body);
    wrap.append(table);
    result.append(wrap);
    if (report.request.publicDescription) {
      const declared = document.createElement("p");
      declared.textContent =
        "Your supplied description (not independently verified): " +
        report.request.publicDescription;
      result.append(declared);
    }
    const plan = document.createElement("section"),
      title = document.createElement("h4");
    title.textContent = "Suggested improvements · for your review";
    plan.append(title);
    for (const suggestion of report.suggestions) {
      const item = document.createElement("article"),
        h = document.createElement("h5"),
        action = document.createElement("p"),
        basis = document.createElement("p");
      h.textContent = suggestion.title;
      action.textContent = suggestion.action;
      basis.textContent = "AI rationale: " + suggestion.basis;
      item.append(h, action, basis);
      plan.append(item);
    }
    result.append(plan);
    const details = document.createElement("details"),
      summary = document.createElement("summary");
    summary.textContent = "Research limits and sources";
    details.append(summary);
    for (const limitation of report.limitations) {
      const p = document.createElement("p");
      p.textContent = limitation;
      details.append(p);
    }
    for (const source of report.sources) {
      const p = document.createElement("p");
      link(p, source);
      details.append(p);
    }
    result.append(details);
  }
  function savedReports(reports) {
    history.replaceChildren();
    if (!reports.length) return;
    const label = document.createElement("label");
    label.textContent = "Saved competitor reports";
    const select = document.createElement("select"),
      placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Choose a saved report";
    select.append(placeholder);
    for (const [index, report] of reports.entries()) {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent =
        report.request.offering +
        " · " +
        (report.request.city || report.request.country || "International") +
        " · " +
        new Date(report.checkedAt).toLocaleDateString();
      select.append(option);
    }
    select.onchange = () => {
      if (select.value !== "") show(reports[Number(select.value)]);
    };
    label.append(select);
    history.append(label);
  }
  let reports = [...(data.growth?.competitorReports || [])].sort((a, b) =>
    b.checkedAt.localeCompare(a.checkedAt),
  );
  savedReports(reports);
  if (reports[0]) show(reports[0]);
  async function waitForReport(payload) {
    let current = payload;
    for (let i = 0; i < 120; i++) {
      if (!section.isConnected) return null;
      if (!current.job) return current;
      if (current.job.state === "completed") {
        if (!current.report)
          throw Error(
            "The completed report is unavailable. Refresh this section.",
          );
        return current.report;
      }
      if (current.job.state === "failed")
        throw Error(
          current.job.error || "Research did not complete. Please try again.",
        );
      status.textContent =
        "Researching public sources. You can leave this section; the saved report will be available here when ready.";
      await new Promise((resolve) => setTimeout(resolve, 2000));
      if (!section.isConnected) return null;
      current = (
        await api("/api/supplier-dashboard", {
          action: "competitor_status",
          jobId: current.job.id,
        })
      ).result;
    }
    throw Error(
      "Research is taking longer than expected. Reopen Business growth to check its status.",
    );
  }
  function acceptReport(report) {
    show(report);
    reports = [report, ...reports.filter((r) => r.id !== report.id)].slice(
      0,
      10,
    );
    savedReports(reports);
    status.textContent = report.cached
      ? "Showing your saved report from the last 24 hours."
      : report.competitors.length +
        " suggested competitors with sourced public information.";
  }
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const button = form.querySelector("[type=submit]");
    button.disabled = true;
    form.setAttribute("aria-busy", "true");
    status.textContent =
      "Researching public sources and preparing your comparison. This may take one to two minutes…";
    const input = {
      action: "competitor_research",
      confirmPublicResearch: form.elements.confirmPublicResearch.checked,
    };
    for (const field of [
      "websiteId",
      "offeringType",
      "offering",
      "scope",
      "country",
      "city",
      "currency",
      "publicDescription",
    ])
      input[field] = form.elements[field].value;
    try {
      const response = await api("/api/supplier-dashboard", input);
      if (!section.isConnected) return;
      const report = await waitForReport(response.result);
      if (report && section.isConnected) acceptReport(report);
    } catch (error) {
      if (section.isConnected) status.textContent = error.message;
    } finally {
      form.removeAttribute("aria-busy");
      if (section.isConnected) button.disabled = false;
    }
  };
  const latestJob = [...(data.growth?.competitionJobs || [])].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  )[0];
  if (latestJob?.state === "failed")
    status.textContent = "Latest research check: " + latestJob.error;
  const pending = [...(data.growth?.competitionJobs || [])]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .find((job) => ["queued", "running"].includes(job.state));
  if (pending) {
    const button = form.querySelector("[type=submit]");
    button.disabled = true;
    waitForReport({ job: pending })
      .then((report) => {
        if (report && section.isConnected) acceptReport(report);
      })
      .catch((error) => {
        if (section.isConnected) status.textContent = error.message;
      })
      .finally(() => {
        if (section.isConnected) button.disabled = !connections.length;
      });
  }
}
