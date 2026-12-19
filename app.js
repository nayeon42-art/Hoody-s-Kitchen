const sb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_PUBLISHABLE_KEY);

const categories = {
  desserts:    {name:"الحلويات",        text:"تنعمل على الطلب وتوصلك طازجة، لكل مناسبة صغيرة أو كبيرة."},
  pastries:    {name:"المعجنات",        text:"عجينة خفيفة وحشوات بطعم البيت، للفطور أو للضيوف."},
  traditional: {name:"الطبخات البلدية", text:"الأكلات اللي تعودتي عليها على سفرة العيلة، بنفس الاهتمام."},
  seafood:     {name:"الطبخات البحرية", text:"مأكولات بحرية تتحضّر بالتتبيلة اللي تحبينها."}
};
const photo = id => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=800&q=75`;
const fallbackPhotos = {
  desserts:    photo("1750437709423-4b7e3e49c21b"),
  pastries:    photo("1702090888946-d330cd452f5e"),
  traditional: photo("1603496987674-79600a000f55"),
  seafood:     photo("1762631934367-aba7cfbf9f59")
};
const allInfo  = {name:"أطباقنا المميزة", text:"أطباق منزلية محضّرة بعناية، من مطبخنا إلى مائدتك."};
const favInfo  = {name:"مفضلتي",          text:"الأطباق اللي حفظتيها بالقلب."};

const store = {
  get(k, d){ try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)) } catch {} }
};
let products = [], cart = store.get("hk_cart", []), favs = new Set(store.get("hk_favs", [])),
    activeCategory = "all", query = "", onlyFavs = false, lastFocus = null;

const $  = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const money = n => `${Number(n).toFixed(2)} ر.س`;
const safe = (s = "") => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer  = matchMedia("(hover: hover) and (pointer: fine)").matches;

const heart = '<svg class="ic" viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';
const plus  = '<svg class="ic" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>';

function dishes(n){
  if (n === 0) return "لا أطباق";
  if (n === 1) return "طبق واحد";
  if (n === 2) return "طبقان";
  return n <= 10 ? `${n} أطباق` : `${n} طبقًا`;
}
function toast(m){
  const t = $("#toast"); t.textContent = m; t.classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2400);
}

/* ---------- data ---------- */
async function loadProducts(){
  const host = $("#products");
  const {data, error} = await sb.from("products")
    .select("id,name,description,price,category,image_url")
    .eq("is_available", true)
    .order("created_at", {ascending: false});
  if (error){
    host.innerHTML = '<div class="empty-state">تعذر تحميل القائمة. تأكدي من إعداد قاعدة البيانات ثم حدّثي الصفحة.</div>';
    return;
  }
  products = data || [];
  cart = cart.filter(i => products.some(p => p.id === i.id)).map(i => {
    const p = products.find(x => x.id === i.id);
    return {...i, name: p.name, price: Number(p.price)};
  });
  renderTileCounts();
  renderProducts(true);
  renderCart();
}

/* ---------- menu ---------- */
function card(p, i){
  const f = favs.has(p.id);
  const src = p.image_url || fallbackPhotos[p.category] || "";
  const pic = src ? `<img src="${safe(src)}" alt="${safe(p.name)}" loading="lazy" onerror="this.remove()">` : "";
  return `<article class="product-card" style="--i:${i}">
    <div class="product-media">
      <div class="product-photo">${pic}
        <button class="fav-btn${f ? " on" : ""}" data-fav="${p.id}" aria-pressed="${f}" aria-label="المفضلة">${heart}</button>
        <span class="cat-chip">${categories[p.category]?.name || ""}</span>
      </div>
      <span class="price-tag">${money(p.price)}</span>
    </div>
    <div class="product-info">
      <h3>${safe(p.name)}</h3>
      <p>${safe(p.description || "محضّر بعناية في مطبخنا.")}</p>
      <button class="add-btn" data-add="${p.id}">${plus}أضيفي للسلة</button>
    </div>
  </article>`;
}
function renderProducts(animate = false){
  const q = query.trim().toLowerCase();
  const shown = products.filter(p =>
    (activeCategory === "all" || p.category === activeCategory) &&
    (!onlyFavs || favs.has(p.id)) &&
    (!q || `${p.name} ${p.description || ""}`.toLowerCase().includes(q)));
  const info = onlyFavs ? favInfo : activeCategory === "all" ? allInfo : categories[activeCategory];
  $("#menu-title").textContent = info.name;
  $("#menu-desc").textContent = info.text;
  $("#menu-count").textContent = dishes(shown.length);
  const host = $("#products");
  host.classList.toggle("animate", animate && !reduceMotion);
  host.innerHTML = shown.length
    ? shown.map(card).join("")
    : `<div class="empty-state">${onlyFavs ? "ما أضفتي شي للمفضلة بعد. اضغطي القلب على أي طبق."
        : q ? "ما لقينا طبق بهذا الاسم. جربي كلمة ثانية."
        : "ما فيه أطباق معروضة في هذا القسم حاليًا. نضيفها قريبًا."}</div>`;
  updateFavCount();
}
function renderTileCounts(){
  $$("[data-count]").forEach(el => {
    const n = products.filter(p => p.category === el.dataset.count).length;
    el.textContent = n ? dishes(n) : "قريبًا";
  });
}
function updateFavCount(){ $("#fav-count").textContent = favs.size; $("#fav-count").hidden = !favs.size; }
function setCategory(c, scroll){
  activeCategory = (activeCategory === c && c !== "all") ? "all" : c;
  $$("[data-category]").forEach(b => b.classList.toggle("active", b.dataset.category === activeCategory));
  renderProducts(true);
  if (scroll) $("#menu").scrollIntoView({behavior: reduceMotion ? "auto" : "smooth"});
}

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
  $("#cart-items").innerHTML = cart.length
    ? cart.map(x => `<div class="cart-row"><div><strong>${safe(x.name)}</strong><span class="muted">${money(x.price)} × ${x.qty} = ${money(x.price * x.qty)}</span></div><div class="qty-controls"><button data-dec="${x.id}" aria-label="إنقاص">−</button><b>${x.qty}</b><button data-inc="${x.id}" aria-label="زيادة">+</button><button class="rm" data-remove="${x.id}" aria-label="حذف">×</button></div></div>`).join("")
    : '<p class="muted">سلتك فارغة حاليًا.</p>';
}
function openCart(){
  lastFocus = document.activeElement;
  $("#cart-drawer").inert = false;
  $("#cart-drawer").classList.add("open"); $("#cart-overlay").classList.add("open");
  document.body.classList.add("lock");
  $("#close-cart").focus({preventScroll: true});
}
function closeCart(){
  $("#cart-drawer").classList.remove("open"); $("#cart-overlay").classList.remove("open");
  $("#cart-drawer").inert = true;
  document.body.classList.remove("lock");
  lastFocus?.focus?.({preventScroll: true});
}

/* ---------- events ---------- */
document.addEventListener("click", e => {
  const t = e.target.closest("[data-add],[data-fav],[data-category],[data-inc],[data-dec],[data-remove]"); if (!t) return;
  const d = t.dataset;
  if (d.add) return addToCart(d.add);
  if (d.fav){
    favs.has(d.fav) ? favs.delete(d.fav) : favs.add(d.fav);
    store.set("hk_favs", [...favs]);
    if (onlyFavs) return renderProducts();
    const on = favs.has(d.fav);
    t.classList.toggle("on", on); t.setAttribute("aria-pressed", on);
    return updateFavCount();
  }
  if (d.category !== undefined) return setCategory(d.category, t.classList.contains("tile"));
  const id = d.inc || d.dec || d.remove, x = cart.find(i => i.id === id); if (!x) return;
  if (d.inc) x.qty++; else if (d.dec) x.qty--; else x.qty = 0;
  cart = cart.filter(i => i.qty > 0); renderCart();
});
$("#search").addEventListener("input", e => { query = e.target.value; renderProducts(); });
$("#fav-toggle").onclick = e => {
  onlyFavs = !onlyFavs;
  e.currentTarget.setAttribute("aria-pressed", onlyFavs);
  renderProducts(true);
  if (onlyFavs) $("#menu").scrollIntoView({behavior: reduceMotion ? "auto" : "smooth"});
};
$$("[data-open-cart]").forEach(b => b.onclick = openCart);
$("#close-cart").onclick = closeCart; $("#cart-overlay").onclick = closeCart;
document.addEventListener("keydown", e => { if (e.key === "Escape" && $("#cart-drawer").classList.contains("open")) closeCart(); });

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
  btn.disabled = false; btn.textContent = "إرسال الطلب";
  if (error){ msg.textContent = "تعذر إرسال الطلب. حاولي مرة أخرى أو تواصلي مع المتجر."; msg.className = "form-message error"; return; }
  cart = []; renderCart(); form.reset();
  msg.textContent = `تم استلام طلبك بنجاح. رقم الطلب: ${String(data).slice(0, 8)}`; msg.className = "form-message";
});

/* ---------- 3D motion (pointer / scroll) ---------- */
if (finePointer && !reduceMotion){
  const grid = $("#products");
  grid.addEventListener("pointermove", e => {
    const c = e.target.closest(".product-card"); if (!c) return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    c.style.setProperty("--ry", (x * 10).toFixed(2) + "deg");
    c.style.setProperty("--rx", (-y * 8).toFixed(2) + "deg");
  });
  grid.addEventListener("pointerout", e => {
    const c = e.target.closest(".product-card");
    if (c && !c.contains(e.relatedTarget)){ c.style.removeProperty("--rx"); c.style.removeProperty("--ry"); }
  });
  const hero = $(".hero"), tilt = $("#tilt");
  hero.addEventListener("pointermove", e => {
    const r = hero.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    tilt.style.setProperty("--ry", (x * 26).toFixed(2) + "deg");
    tilt.style.setProperty("--rx", (-y * 20).toFixed(2) + "deg");
  });
  hero.addEventListener("pointerleave", () => { tilt.style.removeProperty("--rx"); tilt.style.removeProperty("--ry"); });
}
if (!reduceMotion){
  const lid = $("#lid"), wrap = lid.parentElement; let tick = 0;
  const update = () => {
    tick = 0;
    const r = wrap.getBoundingClientRect(), vh = innerHeight;
    const p = Math.min(1, Math.max(0, (vh - r.top) / (vh * .8)));
    lid.style.setProperty("--lid", ((1 - p) * -34).toFixed(2) + "deg");
  };
  addEventListener("scroll", () => { if (!tick) tick = requestAnimationFrame(update); }, {passive: true});
  addEventListener("resize", update);
  update();
}

renderCart(); loadProducts();
