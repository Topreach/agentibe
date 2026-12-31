(() => {
  const role = document.body.dataset.role === "supplier" ? "supplier" : "buyer";
  async function request(body) {
    const response = await fetch("/api/role-push?role=" + role, {
        method: body ? "POST" : "GET",
        headers: body ? { "Content-Type": "application/json" } : {},
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      }),
      data = await response.json();
    if (!response.ok)
      throw Error(data.error || "Unable to update notifications");
    return data;
  }
  window.mountRolePushControls = async (target) => {
    if (target.querySelector("[data-role-push]")) return;
    const section = document.createElement("section");
    section.dataset.rolePush = "true";
    section.className = "sd-section";
    const title = document.createElement("h3"),
      copy = document.createElement("p"),
      button = document.createElement("button"),
      status = document.createElement("p");
    AgentibeLocale.setText(title,"Device notifications");
    AgentibeLocale.setText(copy,"Receive a private activity alert on this device. Notifications contain no buyer messages or order details. Sign in again after your session expires to resume alerts. On iPhone, add Agentibe to your Home Screen first.");
    button.type = "button";
    AgentibeLocale.setText(button,"Enable notifications");
    status.setAttribute("role", "status");
    section.append(title, copy, button, status);
    target.append(section);
    let config;
    try {
      config = await request();
      if (!section.isConnected) return;
      if (!config.enabled) {
        button.disabled = true;
        AgentibeLocale.setText(status,"Device notifications are awaiting administrator configuration.");
        return;
      }
      if (
        !window.isSecureContext ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      ) {
        button.disabled = true;
        status.textContent =
          "This browser does not support notifications here. Try the installed Agentibe app or a supported browser.";
        return;
      }
      const registration = await navigator.serviceWorker.register("/sw.js"),
        ready = await navigator.serviceWorker.ready;
      let subscription = await ready.pushManager.getSubscription(),
        linked = false;
      if (subscription) {
        const device = await request({
          action: "device_status",
          endpoint: subscription.endpoint,
        });
        linked = device.enabled;
        if (linked) button.textContent = "Disable notifications on this device";
      }
      button.onclick = async () => {
        button.disabled = true;
        try {
          subscription = await ready.pushManager.getSubscription();
          if (subscription && linked) {
            await request({
              action: "unsubscribe",
              endpoint: subscription.endpoint,
            });
            await subscription.unsubscribe();
            linked = false;
            AgentibeLocale.setText(button,"Enable notifications");
            status.textContent = "Notifications disabled on this device.";
          } else {
            const permission = await Notification.requestPermission();
            if (permission !== "granted")
              throw Error(
                "Notifications were not allowed. You can change this in your browser settings.",
              );
            const raw = atob(
                config.publicKey.replace(/-/g, "+").replace(/_/g, "/"),
              ),
              key = Uint8Array.from(raw, (c) => c.charCodeAt(0));
            const created = !subscription;
            if (!subscription)
              subscription = await ready.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: key,
              });
            try {
              await request({
                action: "subscribe",
                confirm: true,
                subscription: subscription.toJSON(),
              });
            } catch (error) {
              if (created) await subscription.unsubscribe();
              throw error;
            }
            linked = true;
            button.textContent = "Disable notifications on this device";
            status.textContent =
              "Notifications enabled for your current signed-in session.";
          }
        } catch (error) {
          status.textContent = error.message;
        } finally {
          button.disabled = false;
        }
      };
    } catch (error) {
      button.disabled = true;
      status.textContent = error.message;
    }
  };
  const mount = () => {
    if (role !== "buyer" || document.body.dataset.authPage === "true") return;
    const rail = document.querySelector(".buyer-canvas-rail");
    if (!rail || rail.querySelector("[data-push-options]")) return;
    const details = document.createElement("details");
    details.dataset.pushOptions = "true";
    const summary = document.createElement("summary");
    AgentibeLocale.setText(summary,"Device notifications");
    details.append(summary);
    details.addEventListener("toggle", () => {
      if (details.open) mountRolePushControls(details);
    });
    rail.append(details);
  };
  new MutationObserver(mount).observe(document.body, {
    childList: true,
    subtree: true,
  });
  mount();
})();
