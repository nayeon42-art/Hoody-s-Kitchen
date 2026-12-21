/* App install + push notifications (shared by the store and the admin page). */
(() => {
  const isAdmin = location.pathname.endsWith("admin.html");
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;

  if ("serviceWorker" in navigator && location.protocol !== "file:")
    navigator.serviceWorker.register("sw.js").catch(() => {});

  /* ---- install button: any element with [data-install] ---- */
  let deferred = null;
  const btns = () => document.querySelectorAll("[data-install]");
  const hint = () => document.querySelectorAll("[data-install-hint]");
  const bars = () => document.querySelectorAll("[data-install-bar]");
  const dismissed = () => Date.now() - (+localStorage.getItem("hk_inst_off") || 0) < 7 * 864e5;
  const showBar = () => { if (!dismissed()) bars().forEach(b => b.hidden = false); };
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; btns().forEach(b => b.hidden = false); showBar(); });
  addEventListener("appinstalled", () => { deferred = null; btns().forEach(b => b.hidden = true); bars().forEach(b => b.hidden = true); });
  document.addEventListener("DOMContentLoaded", () => {
    if (standalone) return;
    if (ios){ hint().forEach(h => h.hidden = false); }
    btns().forEach(b => b.addEventListener("click", async () => {
      if (!deferred) return;
      deferred.prompt(); await deferred.userChoice; deferred = null;
      btns().forEach(x => x.hidden = true); bars().forEach(x => x.hidden = true);
    }));
    document.querySelectorAll("[data-dismiss]").forEach(b => b.addEventListener("click", () => {
      localStorage.setItem("hk_inst_off", Date.now()); bars().forEach(x => x.hidden = true);
    }));
  });

  /* ---- push ---- */
  const b64 = s => { const p = "=".repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(r, c => c.charCodeAt(0)); };
  const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && !!window.VAPID_PUBLIC_KEY;

  /* Returns {ok:true, sub} or {ok:false, reason} */
  async function getSubscription(){
    if (!supported()) return {ok: false, reason: ios && !standalone ? "ios-install" : "unsupported"};
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return {ok: false, reason: "denied"};
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64(window.VAPID_PUBLIC_KEY)});
    const j = sub.toJSON();
    return {ok: true, row: {endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth}};
  }
  window.HKPush = {supported, getSubscription, isAdmin};
})();

/* hide the opening screen once the page and font are ready (min 1.2s so it is readable) */
(() => {
  const sp = document.getElementById("splash"); if (!sp) return;
  const t0 = performance.now();
  const ready = Promise.race([
    Promise.all([document.fonts?.load('1em Pacifico') ?? 0, new Promise(r => document.readyState === "complete" ? r() : addEventListener("load", r))]),
    new Promise(r => setTimeout(r, 2500))
  ]);
  ready.then(() => setTimeout(() => sp.classList.add("out"), Math.max(0, 1200 - (performance.now() - t0))));
})();
