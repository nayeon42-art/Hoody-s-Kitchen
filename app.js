const sb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_PUBLISHABLE_KEY);

const photo = (id, w = 800) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75`;
const categories = {
  desserts:    {name:"الحلويات",        text:"تنعمل على الطلب وتوصلك طازجة، لكل مناسبة صغيرة أو كبيرة.", img:photo("1750437709423-4b7e3e49c21b")},
  pastries:    {name:"المعجنات",        text:"عجينة خفيفة وحشوات بطعم البيت، للفطور أو للضيوف.",           img:photo("1702090888946-d330cd452f5e")},
  traditional: {name:"الطبخات البلدية", text:"الأكلات اللي تعودتي عليها على سفرة العيلة، بنفس الاهتمام.",   img:photo("1603496987674-79600a000f55")},
  seafood:     {name:"الطبخات البحرية", text:"مأكولات بحرية تتحضّر بالتتبيلة اللي تحبينها.",               img:photo("1762631934367-aba7cfbf9f59")}
};
const order = Object.keys(categories);

const store = {
  get(k, d){ try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)) } catch {} }
};
let stats = {}, products = [], cart = store.get("hk_cart", []), favs = new Set(store.get("hk_favs", [])),
    query = "", onlyFavs = false, cat = "all", lastFocus = null, firstPaint = true;

const $  = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const money = n => `${Number(n).toFixed(2)} ر.س`;
const safe = (s = "") => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer  = matchMedia("(hover: hover) and (pointer: fine)").matches;

const heart = '<svg class="ic" viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';
const plus  = '<svg class="ic" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>';

function toast(m){
  const t = $("#toast"); t.textContent = m; t.classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2300);
}

/* ---------- data ---------- */
async function loadProducts(){
  const host = $("#products");
  const q = cols => sb.from("products").select(cols).eq("is_available", true).order("created_at", {ascending: false});
  let {data, error} = await q("id,name,description,price,category,image_url,images");
  if (error) ({data, error} = await q("id,name,description,price,category,image_url"));
  loadStats();
  if (error){
    $("#menu-count").textContent = "";
    host.innerHTML = `<div class="state"><b>تعذر تحميل القائمة</b>تأكدي من اتصالك بالإنترنت ثم حاولي مرة ثانية.<br><button class="btn-3d" data-retry>إعادة المحاولة</button></div>`;
    return;
  }
  products = data || [];
  cart = cart.filter(i => products.some(p => p.id === i.id)).map(i => {
    const p = products.find(x => x.id === i.id);
    return {...i, name: p.name, price: Number(p.price)};
  });
  renderShelf(); renderMenu(); renderCart();
}

/* ---------- ratings ---------- */
const star5 = '<span class="stars" aria-hidden="true">★★★★★</span>';
const starsEl = v => `<span class="stars" style="--v:${v}" aria-hidden="true">★★★★★</span>`;
async function loadStats(){
  const {data, error} = await sb.from("reviews").select("product_id,rating,comment").limit(5000);
  if (error) return;
  stats = {};
  data.forEach(r => {
    const s = stats[r.product_id] ||= {n: 0, sum: 0, c: 0};
    s.n++; s.sum += r.rating; if (r.comment) s.c++;
  });
  if (products.length) $$("[data-rate-slot]").forEach(el => el.innerHTML = rateHTML(el.dataset.rateSlot));
}
function rateHTML(id){
  const s = stats[id];
  if (!s) return `<span class="rate none">لا تقييمات بعد</span>`;
  const avg = s.sum / s.n;
  return `${starsEl(avg)}<b>${avg.toFixed(1)}</b><span class="rate-n">${s.n} تقييم</span><span class="rate-c">${s.c} تعليق</span>`;
}

/* ---------- hero photos + category shelf ---------- */
$$("[data-cat-img]").forEach(i => i.src = categories[i.dataset.catImg].img);
function renderShelf(){
  $("#shelf").innerHTML = order.map(k => {
    const n = products.filter(p => p.category === k).length;
    return `<button class="tile${cat === k ? " on" : ""}" data-category="${k}" aria-pressed="${cat === k}"><span class="tile-photo" style="background-image:url('${categories[k].img}')"></span><b>${categories[k].name}</b><small>${n} ${n === 1 ? "طبق" : "أطباق"}</small></button>`;
  }).join("");
}

/* ---------- menu ---------- */
function card(p, i){
  const f = favs.has(p.id);
  const src = p.image_url || categories[p.category]?.img || "";
  const img = src ? `<img src="${safe(src)}" alt="${safe(p.name)}" loading="lazy" onerror="this.remove()">` : "";
  return `<article class="product-card${firstPaint && !reduceMotion ? " pop" : ""}" style="--i:${i}" data-open="${p.id}" tabindex="0" role="button" aria-label="عرض تفاصيل ${safe(p.name)}">
    <div class="product-photo">${img}
      <button class="fav-btn${f ? " on" : ""}" data-fav="${p.id}" aria-pressed="${f}" aria-label="إضافة ${safe(p.name)} للمفضلة">${heart}</button>
      <span class="cat-chip">${categories[p.category]?.name || "أطباق"}</span>
    </div>
    <span class="price-tag">${money(p.price)}</span>
    <h3>${safe(p.name)}</h3>
    <div class="rate-row" data-rate-slot="${p.id}">${rateHTML(p.id)}</div>
    <p class="desc">${safe(p.description || "محضّر بعناية في مطبخنا.")}</p>
    <div class="slot" data-slot="${p.id}">${slotHTML(p)}</div>
  </article>`;
}
function slotHTML(p){
  const it = cart.find(x => x.id === p.id);
  return it
    ? `<div class="stepper" role="group" aria-label="كمية ${safe(p.name)}"><button data-dec="${p.id}" aria-label="إنقاص">−</button><b>${it.qty}</b><button data-inc="${p.id}" aria-label="زيادة">+</button></div>`
    : `<button class="add-btn" data-add="${p.id}" aria-label="أضيفي ${safe(p.name)} للسلة">${plus}<span>أضيفي للسلة</span></button>`;
}
function syncSlots(){
  $$("[data-slot]").forEach(el => {
    const p = products.find(x => x.id === el.dataset.slot);
    if (p) el.innerHTML = slotHTML(p);
  });
}
function renderMenu(){
  const q = query.trim().toLowerCase();
  const list = products.filter(p =>
    (cat === "all" || p.category === cat) && (!onlyFavs || favs.has(p.id)) &&
    (!q || `${p.name} ${p.description || ""}`.toLowerCase().includes(q)));
  updateFavCount();
  $$(".chip,.tile").forEach(b => { const on = b.dataset.category === cat; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  $("#menu-title").textContent = onlyFavs ? "مفضلتك" : cat === "all" ? "أطباقنا المميزة" : categories[cat].name;
  $("#menu-desc").textContent = onlyFavs ? "الأطباق اللي حفظتيها بالقلب." : cat === "all" ? "أطباق منزلية محضّرة بعناية، من مطبخنا إلى مائدتك." : categories[cat].text;
  $("#menu-count").textContent = `${list.length} ${list.length === 1 ? "طبق" : "أطباق"}`;
  $("#products").innerHTML = list.length
    ? list.map(card).join("")
    : !products.length
      ? `<div class="state"><b>القائمة قيد التجهيز</b>نضيف الأطباق قريبًا. مرّي علينا بعد شوي.</div>`
      : `<div class="state"><b>${onlyFavs ? "ما أضفتي شي للمفضلة بعد" : "ما لقينا طبق بهذا الاسم"}</b>${onlyFavs ? "اضغطي القلب على أي طبق عشان تحفظينه هنا." : "جربي كلمة ثانية أو قسم ثاني."}</div>`;
  firstPaint = false;
}
function setCategory(k, scroll){
  cat = k; renderMenu();
  if (scroll) $("#menu").scrollIntoView({behavior: reduceMotion ? "auto" : "smooth"});
}
function updateFavCount(){ $("#fav-count").textContent = favs.size; $("#fav-count").hidden = !favs.size; }

/* ---------- cart ---------- */
function addToCart(id){
  const p = products.find(x => x.id === id); if (!p) return;
  const it = cart.find(x => x.id === id);
  it ? it.qty++ : cart.push({id: p.id, name: p.name, price: Number(p.price), qty: 1});
  renderCart(); toast(`تمت إضافة ${p.name} للسلة`);
  const c = $("#open-cart"); c.classList.remove("bump"); void c.offsetWidth; c.classList.add("bump");
}
function renderCart(){
  store.set("hk_cart", cart);
  const count = cart.reduce((a, x) => a + x.qty, 0);
  const total = money(cart.reduce((a, x) => a + x.price * x.qty, 0));
  $("#cart-count").textContent = count;
  $("#fab-count").textContent = count;
  $("#fab-total").textContent = total;
  $("#cart-fab").hidden = !count;
  $("#cart-total").textContent = total;
  $("#submit-order").disabled = !count;
  $("#go-checkout").disabled = !count;
  if (!count) setStep(1);
  $("#cart-items").innerHTML = cart.length
    ? cart.map(x => `<div class="cart-row"><div><strong>${safe(x.name)}</strong><span class="muted">${money(x.price)} × ${x.qty} = ${money(x.price * x.qty)}</span></div><div class="qty-controls"><button data-dec="${x.id}" aria-label="إنقاص">−</button><b>${x.qty}</b><button data-inc="${x.id}" aria-label="زيادة">+</button><button class="rm" data-remove="${x.id}" aria-label="حذف ${safe(x.name)}">×</button></div></div>`).join("")
    : '<div class="cart-empty"><b>سلتك فارغة</b>أضيفي أطباق من القائمة وترجعين هنا.</div>';
  syncSlots();
}
function openCart(){
  lastFocus = document.activeElement;
  const d = $("#cart-drawer"); d.inert = false; d.classList.add("open");
  $("#cart-overlay").classList.add("open"); document.body.classList.add("lock");
  $("#close-cart").focus({preventScroll: true});
}
function closeCart(){
  const d = $("#cart-drawer"); d.classList.remove("open"); d.inert = true;
  $("#cart-overlay").classList.remove("open"); document.body.classList.remove("lock");
  lastFocus?.focus?.({preventScroll: true});
  setTimeout(() => { if (!d.classList.contains("open")){ d.classList.remove("done"); $("#order-done").hidden = true; setStep(1); } }, 600);
}

function setStep(n){
  $("#cart-drawer").classList.toggle("step2", n === 2);
  $("#checkout-form").hidden = n !== 2;
}
$("#go-checkout").onclick = () => { setStep(2); $("#checkout-form [name=customer_name]").focus({preventScroll: true}); };
$("#back-step").onclick = () => setStep(1);
$("#loc-btn").onclick = () => {
  const b = $("#loc-btn"), s = b.querySelector("span");
  if (!navigator.geolocation){ s.textContent = "المتصفح ما يدعم تحديد الموقع"; return; }
  s.textContent = "جارٍ تحديد موقعك...";
  navigator.geolocation.getCurrentPosition(pos => {
    const link = `https://www.google.com/maps?q=${pos.coords.latitude.toFixed(6)},${pos.coords.longitude.toFixed(6)}`;
    const a = $("#addr"); a.value = a.value.replace(/\n?https:\/\/www\.google\.com\/maps\?q=\S+/, "").trim();
    a.value = (a.value + "\n" + link).trim();
    b.classList.add("ok"); s.textContent = "تمت إضافة موقعك ✓ (اضغطي مرة ثانية للتحديث)";
  }, () => { s.textContent = "ما قدرنا نحدد موقعك. اسمحي للموقع بالوصول أو اكتبي العنوان."; },
  {enableHighAccuracy: true, timeout: 12000});
};

/* ---------- dish detail ---------- */
let dishId = null, myRate = 0, dishFocus = null;
const photosOf = p => {
  const list = (p.images && p.images.length ? p.images : [p.image_url]).filter(Boolean);
  return list.length ? list : [categories[p.category]?.img].filter(Boolean);
};
function openDish(id){
  const p = products.find(x => x.id === id); if (!p) return;
  dishId = id; myRate = 0; dishFocus = document.activeElement;
  const ph = photosOf(p);
  $("#dish-modal").innerHTML = `
    <button class="icon-button dm-close" data-close-dish aria-label="إغلاق">×</button>
    <div class="dm-gallery">
      <div class="dm-main">${ph[0] ? `<img id="dm-img" src="${safe(ph[0])}" alt="${safe(p.name)}" onerror="this.remove()">` : ""}</div>
      ${ph.length > 1 ? `<div class="dm-thumbs">${ph.map((u, i) => `<button class="${i ? "" : "on"}" data-photo="${safe(u)}" aria-label="صورة ${i + 1}"><img src="${safe(u)}" alt=""></button>`).join("")}</div>` : ""}
    </div>
    <div class="dm-body">
      <h2>${safe(p.name)}</h2>
      <div class="dm-price">${money(p.price)}</div>
      <p class="muted">${safe(p.description || "محضّر بعناية في مطبخنا.")}</p>
      <div class="dm-add" data-slot="${p.id}">${slotHTML(p)}</div>
      <h3 class="dm-h">التقييمات والتعليقات</h3>
      <div id="dm-sum"></div>
      <form id="review-form" class="review-form">
        <div class="pick" role="radiogroup" aria-label="تقييمك" dir="ltr">${[1,2,3,4,5].map(n => `<button type="button" data-pick="${n}" role="radio" aria-checked="false" aria-label="${n} من 5">★</button>`).join("")}</div>
        <input name="author" maxlength="40" required placeholder="اسمك" autocomplete="name">
        <textarea name="comment" maxlength="500" rows="2" placeholder="اكتبي تعليقك (اختياري)"></textarea>
        <button class="btn-3d" type="submit">إرسال التقييم</button>
        <small class="form-message" id="review-msg" role="status"></small>
      </form>
      <div id="dm-list" class="rv-list"><p class="muted">جارٍ تحميل التعليقات...</p></div>
    </div>`;
  const m = $("#dish-modal"); m.inert = false; m.classList.add("open");
  $("#dish-overlay").classList.add("open"); document.body.classList.add("lock");
  m.querySelector("[data-close-dish]").focus({preventScroll: true});
  loadReviews(id);
}
function closeDish(){
  const m = $("#dish-modal"); m.classList.remove("open"); m.inert = true;
  $("#dish-overlay").classList.remove("open");
  if (!$("#cart-drawer").classList.contains("open")) document.body.classList.remove("lock");
  dishFocus?.focus?.({preventScroll: true}); dishId = null;
}
async function loadReviews(id){
  const {data, error} = await sb.from("reviews").select("id,author_name,rating,comment,created_at")
    .eq("product_id", id).order("created_at", {ascending: false}).limit(100);
  if (dishId !== id) return;
  const list = $("#dm-list"), sum = $("#dm-sum");
  if (error){ list.innerHTML = '<p class="muted">التقييمات غير متاحة حاليًا.</p>'; sum.innerHTML = ""; return; }
  const n = data.length, avg = n ? data.reduce((a, r) => a + r.rating, 0) / n : 0;
  const cnt = [5,4,3,2,1].map(k => data.filter(r => r.rating === k).length);
  const withText = data.filter(r => r.comment);
  stats[id] = n ? {n, sum: data.reduce((a, r) => a + r.rating, 0), c: withText.length} : undefined;
  $$(`[data-rate-slot="${id}"]`).forEach(el => el.innerHTML = rateHTML(id));
  sum.innerHTML = n ? `<div class="sum">
      <div class="big"><b>${avg.toFixed(1)}</b>${starsEl(avg)}<span>${n} تقييم · ${withText.length} تعليق</span></div>
      <div class="bars">${cnt.map((c, i) => `<div class="bar"><span>${5 - i}★</span><i><u style="width:${(c / n * 100).toFixed(0)}%"></u></i><em>${c}</em></div>`).join("")}</div>
    </div>` : '<p class="muted">كوني أول من تقيّم هذا الطبق.</p>';
  list.innerHTML = withText.length ? withText.map(r => `<article class="rv"><div class="rv-top"><b>${safe(r.author_name)}</b>${starsEl(r.rating)}<time>${new Date(r.created_at).toLocaleDateString("ar-SA")}</time></div><p>${safe(r.comment)}</p></article>`).join("") : "";
}
document.addEventListener("click", e => {
  const o = e.target.closest("[data-open]");
  if (e.target.closest("[data-pick]")){
    const n = +e.target.closest("[data-pick]").dataset.pick; myRate = n;
    $$("[data-pick]").forEach(b => { const on = +b.dataset.pick <= n; b.classList.toggle("on", on); b.setAttribute("aria-checked", +b.dataset.pick === n); });
    return;
  }
  if (e.target.closest("[data-close-dish]") || e.target.id === "dish-overlay") return closeDish();
  const ph = e.target.closest("[data-photo]");
  if (ph){ $("#dm-img").src = ph.dataset.photo; $$(".dm-thumbs button").forEach(b => b.classList.toggle("on", b === ph)); return; }
  if (o && !e.target.closest("button,a,input")) openDish(o.dataset.open);
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && dishId) closeDish();
  if ((e.key === "Enter" || e.key === " ") && e.target.matches?.("[data-open]")){ e.preventDefault(); openDish(e.target.dataset.open); }
});
document.addEventListener("submit", async e => {
  if (e.target.id !== "review-form") return;
  e.preventDefault();
  const f = new FormData(e.target), msg = $("#review-msg"), say = (t, bad) => { msg.textContent = t; msg.className = "form-message" + (bad ? " error" : ""); };
  if (!myRate) return say("اختاري عدد النجوم أولًا.", true);
  const done = store.get("hk_reviewed", []);
  if (done.includes(dishId)) return say("سبق وقيّمتي هذا الطبق. شكرًا لك!", true);
  const btn = e.target.querySelector("button[type=submit]"); btn.disabled = true;
  const {error} = await sb.from("reviews").insert({product_id: dishId, author_name: String(f.get("author")).trim(), rating: myRate, comment: String(f.get("comment") || "").trim()});
  btn.disabled = false;
  if (error) return say("تعذر إرسال التقييم. حاولي مرة أخرى.", true);
  store.set("hk_reviewed", [...done, dishId]);
  e.target.reset(); myRate = 0; $$("[data-pick]").forEach(b => b.classList.remove("on"));
  say("وصلنا تقييمك، شكرًا لك!"); loadReviews(dishId);
});

/* ---------- events ---------- */
document.addEventListener("click", e => {
  const t = e.target.closest("[data-add],[data-fav],[data-category],[data-inc],[data-dec],[data-remove],[data-retry]"); if (!t) return;
  const d = t.dataset;
  if (d.retry !== undefined) return loadProducts();
  if (d.add) return addToCart(d.add);
  if (d.category) return setCategory(d.category !== cat || !t.classList.contains("tile") ? d.category : "all", t.classList.contains("tile"));
  if (d.fav){
    favs.has(d.fav) ? favs.delete(d.fav) : favs.add(d.fav);
    store.set("hk_favs", [...favs]);
    if (onlyFavs) return renderMenu();
    const on = favs.has(d.fav);
    t.classList.toggle("on", on); t.setAttribute("aria-pressed", on);
    return updateFavCount();
  }
  const id = d.inc || d.dec || d.remove, x = cart.find(i => i.id === id); if (!x) return;
  if (d.inc) x.qty++; else if (d.dec) x.qty--; else x.qty = 0;
  cart = cart.filter(i => i.qty > 0); renderCart();
});
$("#search").addEventListener("input", e => { query = e.target.value; renderMenu(); });
$("#fav-toggle").onclick = e => {
  onlyFavs = !onlyFavs;
  e.currentTarget.setAttribute("aria-pressed", onlyFavs);
  renderMenu();
  $("#menu").scrollIntoView({behavior: reduceMotion ? "auto" : "smooth"});
};
$$("[data-open-cart]").forEach(b => b.onclick = openCart);
$("#close-cart").onclick = closeCart; $("#cart-overlay").onclick = closeCart; $("#done-close").onclick = closeCart;
document.addEventListener("keydown", e => { if (e.key === "Escape" && $("#cart-drawer").classList.contains("open")) closeCart(); });

let lastOrderId = null;
$("#notify-btn").onclick = async e => {
  const b = e.currentTarget, m = $("#notify-msg"); b.disabled = true;
  const r = await HKPush.getSubscription();
  if (!r.ok){
    b.disabled = false;
    m.textContent = r.reason === "ios-install" ? "على الآيفون ثبّتي التطبيق أولًا (مشاركة ← إضافة إلى الشاشة الرئيسية) ثم افتحيه من الأيقونة وجربي مرة ثانية."
      : r.reason === "denied" ? "الإشعارات محظورة. فعّليها من إعدادات المتصفح لهذا الموقع." : "جهازك ما يدعم الإشعارات. بنرسل لك التحديث على الإيميل.";
    return;
  }
  const {error} = await sb.from("push_subscriptions").insert({...r.row, role: "customer", order_id: lastOrderId});
  if (error && error.code !== "23505"){ b.disabled = false; m.textContent = "تعذر تفعيل الإشعارات. جربي مرة ثانية."; return; }
  b.hidden = true; m.textContent = "تم! بنرسل لك إشعار لما يتحدث طلبك.";
};
$("#checkout-form").addEventListener("submit", async e => {
  e.preventDefault();
  const msg = $("#checkout-message"), btn = $("#submit-order");
  if (!cart.length){ msg.textContent = "السلة فارغة. أضيفي طبقًا أولًا."; msg.className = "form-message error"; return; }
  const form = e.currentTarget, f = new FormData(form);
  btn.disabled = true; btn.textContent = "جارٍ إرسال الطلب..."; msg.textContent = "";
  const {data, error} = await sb.rpc("place_kitchen_order", {
    p_customer_name: f.get("customer_name"),
    p_customer_phone: f.get("customer_phone"),
    p_delivery_address: f.get("delivery_address"),
    p_notes: f.get("notes") || "",
    p_items: cart.map(x => ({product_id: x.id, quantity: x.qty}))
  });
  if (!error && data && f.get("customer_email"))
    await sb.rpc("attach_order_email", {p_order_id: data, p_email: String(f.get("customer_email")).trim()});
  btn.textContent = "إرسال الطلب";
  if (error){ btn.disabled = false; msg.textContent = "تعذر إرسال الطلب. حاولي مرة أخرى أو تواصلي مع المتجر."; msg.className = "form-message error"; return; }
  cart = []; renderCart(); form.reset();
  $("#done-id").textContent = String(data).slice(0, 8);
  lastOrderId = data; $("#notify-msg").textContent = ""; $("#notify-btn").hidden = !(window.HKPush && (HKPush.supported() || /iphone|ipad|ipod/i.test(navigator.userAgent))); $("#notify-btn").disabled = false;
  $("#order-done").hidden = false; $("#cart-drawer").classList.add("done");
  $("#done-close").focus({preventScroll: true});
});

/* ---------- 3D motion ---------- */
if (finePointer && !reduceMotion){
  const hero = $(".hero"), tilt = $("#tilt");
  hero.addEventListener("pointermove", e => {
    const r = hero.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    tilt.style.setProperty("--ry", (x * 18).toFixed(2) + "deg");
    tilt.style.setProperty("--rx", (-y * 14).toFixed(2) + "deg");
  });
  hero.addEventListener("pointerleave", () => { tilt.style.removeProperty("--rx"); tilt.style.removeProperty("--ry"); });
}
if (!reduceMotion){
  const ph = $("#lid"), wrap = ph.parentElement; let tick = 0;
  const update = () => {
    tick = 0;
    const r = wrap.getBoundingClientRect(), vh = innerHeight;
    const p = Math.min(1, Math.max(0, (vh - r.top) / (vh * .9)));
    ph.style.setProperty("--lid", ((1 - p) * 14).toFixed(2) + "deg");
  };
  addEventListener("scroll", () => { if (!tick) tick = requestAnimationFrame(update); }, {passive: true});
  addEventListener("resize", update);
  update();
}

renderCart(); loadProducts();
