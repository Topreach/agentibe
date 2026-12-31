function renderSupplierEmailVerification() {
  document.body.dataset.workspace = "login";
  let token = new URLSearchParams(location.hash.slice(1)).get("token");
  if (location.hash) history.replaceState(null, "", location.pathname);
  main.innerHTML =
    "<section class=\"role-auth-layout supplier-auth-layout\"><div class=\"auth-brand-story\"><span class=\"auth-emblem\">a</span><h1 data-i18n=\"mf9ae2d31\">Your company.<br data-i18n=\"m590595c4\">Your verified inbox.</h1><p data-i18n=\"m37bf0e4e\">Protect access to your Agentibe Seller Bot account.</p></div><div class=\"role-auth-card\"><a class=\"auth-back\" href=\"/supplier/login\" data-i18n=\"m5b7ba2af\">Back to sign in</a><h2 data-i18n=\"m90e3c64c\">Verify your company email</h2><p data-i18n=\"m54fc9058\">Confirm access to the company inbox that received this link. This does not activate a website or verify its business claims.</p><button type=\"button\" class=\"primary\" data-i18n=\"me6767adb\">Verify company email</button><p role=\"status\" aria-live=\"polite\"></p></div></section>";
  const button = main.querySelector("button"),
    status = main.querySelector("[role=status]");
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    button.disabled = true;
    AgentibeLocale.setText(status,"Open the verification link sent to your company email, or request another from Account & Settings.");
    return;
  }
  button.onclick = async () => {
    button.disabled = true;
    try {
      const result = await api("/api/supplier-email-verification", {
        action: "verify",
        confirm: true,
        token,
      });
      token = null;
      status.textContent = result.message;
    } catch (error) {
      status.textContent = error.message;
      button.disabled = false;
    }
  };
}
async function mountSupplierEmailVerification(target, { hideVerified = false } = {}) {
  const card = document.createElement("section");
  card.className = "sd-section";
  const title = document.createElement("h2");
  AgentibeLocale.setText(title,"Company email verification");
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  status.dataset.i18nStatus="true";
  status.setAttribute("aria-live", "polite");
  card.append(title, status);
  target.prepend(card);
  try {
    const response = await fetch("/api/supplier-email-verification", {
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const data = await response.json();
    if (!response.ok)
      throw Error(data.error || "Unable to check email verification");
    if (!card.isConnected) return;
    if (typeof data.email !== "string" || typeof data.verified !== "boolean")
      throw Error("Email verification status is unavailable. Please refresh or contact support.");
    if (data.verified && hideVerified) {
      card.remove();
      return;
    }
    AgentibeLocale.setMessage(status,data.verified?'{email} · Email verified':'{email} · Verification required. Check your inbox and spam folder for a signup email, or request a new link below.',{email:data.email});
    if (!data.verified) {
      const button = document.createElement("button");
      button.type = "button";
      AgentibeLocale.setText(button,"Send verification email");
      card.append(button);
      button.onclick = async () => {
        button.disabled = true;
        try {
          const result = await api("/api/supplier-email-verification", {
            action: "request",
          });
          status.textContent = result.message;
          if (result.queued) AgentibeLocale.setText(button,"Resend verification email");
        } catch (error) {
          status.textContent = error.message;
        } finally {
          button.disabled = false;
        }
      };
    }
  } catch (error) {
    status.textContent = error.message;
  }
}
