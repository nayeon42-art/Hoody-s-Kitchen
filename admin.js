const sb=window.supabase.createClient(window.SUPABASE_URL,window.SUPABASE_PUBLISHABLE_KEY);
const $=s=>document.querySelector(s);
const cat={desserts:"الحلويات",pastries:"المعجنات",traditional:"الطبخات البلدية",seafood:"الطبخات البحرية"};
const statusLabel={pending:"بانتظار المراجعة",approved:"مقبول",rejected:"مرفوض",completed:"مكتمل"};
const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const addr=t=>safe(t).replace(/(https:\/\/(?:www\.)?google\.com\/maps\?q=[-\d.,]+)/g,'<a href="$1" target="_blank" rel="noopener">📍 افتحي الموقع على الخريطة</a>');
const money=n=>`${Number(n).toFixed(2)} ر.س`;
async function showDashboard(){
 const {data:{session}}=await sb.auth.getSession();
 if(!session){$("#login-panel").hidden=false;$("#dashboard").hidden=true;return}
 const {data:admin,error}=await sb.from("admin_users").select("user_id").eq("user_id",session.user.id).maybeSingle();
 if(error||!admin){await sb.auth.signOut();$("#login-panel").hidden=false;$("#dashboard").hidden=true;$("#login-message").textContent="هذا الحساب غير مخوّل لإدارة المتجر.";$("#login-message").className="form-message error";return}
 $("#login-panel").hidden=true;$("#dashboard").hidden=false;loadAdminProducts();loadOrders();
}
$("#login-form").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const {error}=await sb.auth.signInWithPassword({email:f.get("email"),password:f.get("password")});$("#login-message").textContent=error?"تعذر تسجيل الدخول. تحققي من البريد وكلمة المرور.":"تم تسجيل الدخول.";$("#login-message").className=error?"form-message error":"form-message";if(!error)showDashboard()});
$("#logout").onclick=async()=>{await sb.auth.signOut();showDashboard()};
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{document.querySelectorAll("[data-tab]").forEach(x=>{x.classList.toggle("active",x===b);x.setAttribute("aria-selected",x===b)});$("#products-tab").hidden=b.dataset.tab!=="products";$("#orders-tab").hidden=b.dataset.tab!=="orders";$("#reviews-tab").hidden=b.dataset.tab!=="reviews";if(b.dataset.tab==="reviews")loadReviews()});
$("#image-file").addEventListener("change",e=>{$("#file-name").textContent=e.target.files.length>1?e.target.files.length+" صور مختارة":e.target.files[0]?.name||"اختاري صورة أو أكثر للطبق من جهازك (اختياري)"});
/* shrink the photo in the browser before upload (max 1100px, JPEG) so the store stays fast */
function shrink(file){return new Promise((ok,no)=>{const img=new Image(),u=URL.createObjectURL(file);img.onload=()=>{const k=Math.min(1,1100/Math.max(img.width,img.height)),c=document.createElement("canvas");c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext("2d").drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(b=>b?ok(b):no(new Error("blob")),"image/jpeg",.85)};img.onerror=()=>no(new Error("img"));img.src=u})}
$("#product-form").addEventListener("submit",async e=>{
 e.preventDefault();const form=e.currentTarget,f=new FormData(form),msg=$("#product-message"),btn=form.querySelector("button");
 const say=(t,bad)=>{msg.textContent=t;msg.className=bad?"form-message error":"form-message"};
 btn.disabled=true;say("جارٍ الحفظ...");
 let image_url="",images=[];const files=[...$("#image-file").files].slice(0,6);
 if(files.length){
  try{
   for(const file of files){
    const blob=await shrink(file),path=`${Date.now()}-${Math.random().toString(36).slice(2,8)}.jpg`;
    const {error:upErr}=await sb.storage.from("product-images").upload(path,blob,{contentType:"image/jpeg",cacheControl:"31536000"});
    if(upErr)throw upErr;
    images.push(sb.storage.from("product-images").getPublicUrl(path).data.publicUrl);
   }
   image_url=images[0];
  }catch(err){say("تعذر رفع الصورة. تأكدي إنك شغلتي كود المخزن (storage) في Supabase.",true);btn.disabled=false;return}
 }
 const payload={name:f.get("name"),category:f.get("category"),price:Number(f.get("price")),image_url,images,description:f.get("description")||"",is_available:true};
 const {error}=await sb.from("products").insert(payload);
 btn.disabled=false;
 say(error?"تعذرت إضافة الطبق. تحققي من صلاحيات المالك والبيانات.":"تمت إضافة الطبق.",!!error);
 if(!error){form.reset();$("#file-name").textContent="اختاري صورة أو أكثر للطبق من جهازك (اختياري)";loadAdminProducts()}
});
async function loadAdminProducts(){
 const host=$("#admin-products");
 const {data,error}=await sb.from("products").select("*").order("created_at",{ascending:false});
 if(error){host.textContent="تعذر تحميل الأطباق.";return}
 host.innerHTML=data.length?data.map(p=>`<div class="admin-item"><div class="item-main">${p.image_url?`<img class="thumb" src="${safe(p.image_url)}" alt="" loading="lazy">`:""}<strong>${safe(p.name)}</strong><div class="meta"><span>${safe(cat[p.category]||"")}</span><span>${money(p.price)}</span><span class="state${p.is_available?"":" off"}">${p.is_available?"ظاهر للزبائن":"مخفي"}</span></div></div><div class="admin-actions"><button data-toggle="${p.id}" data-value="${p.is_available}">${p.is_available?"إخفاء":"إظهار"}</button><button data-delete="${p.id}" class="reject">حذف</button></div></div>`).join(""):'<p class="muted">لم تتم إضافة أطباق بعد. استخدمي النموذج فوق لإضافة أول طبق.</p>';
}
$("#admin-products").addEventListener("click",async e=>{const t=e.target.closest("[data-toggle]"),d=e.target.closest("[data-delete]");if(t){await sb.from("products").update({is_available:t.dataset.value!=="true"}).eq("id",t.dataset.toggle);loadAdminProducts()}if(d&&confirm("حذف هذا الطبق؟")){await sb.from("products").delete().eq("id",d.dataset.delete);loadAdminProducts()}});
async function loadOrders(){
 const host=$("#orders-list");host.textContent="جاري تحميل الطلبات...";
 const {data,error}=await sb.from("orders").select("*,order_items(product_name,quantity,unit_price)").order("created_at",{ascending:false});
 if(error){host.textContent="تعذر تحميل الطلبات.";return}
 host.innerHTML=data.length?data.map(o=>{
  const st=safe(o.status);
  const items=(o.order_items||[]).map(i=>`${safe(i.product_name)} × ${i.quantity}`).join("، ");
  const actions=o.status==="pending"
   ?`<button class="approve" data-status="approved" data-id="${o.id}">قبول</button><button class="reject" data-status="rejected" data-id="${o.id}">رفض</button>`
   :o.status==="approved"?`<button class="approve" data-status="completed" data-id="${o.id}">تم التوصيل</button>`:"";
  return `<article class="admin-item ticket status-${st}"><div class="item-main"><div class="ticket-top"><strong>${safe(o.customer_name)}</strong><span class="ticket-total">${money(o.total)}</span></div><div class="meta"><span dir="ltr">${safe(o.customer_phone)}</span><span>${o.customer_email?safe(o.customer_email):"بدون إيميل"}</span><span>${addr(o.delivery_address)}</span></div><div class="order-details">${items}${o.notes?"<br>ملاحظات: "+safe(o.notes):""}</div><span class="status s-${st}">${statusLabel[o.status]||st}</span>${o.delivery_eta?`<p class="eta">موعد التوصيل: ${safe(o.delivery_eta)}</p>`:""}</div><div class="admin-actions">${actions}</div></article>`;
 }).join(""):'<p class="muted">لا توجد طلبات حتى الآن. أول طلب يوصل بيظهر هنا.</p>';
}
$("#orders-list").addEventListener("click",async e=>{
 const b=e.target.closest("[data-status]");if(!b)return;
 const status=b.dataset.status,id=b.dataset.id,upd={status};
 if(status==="approved"){const eta=prompt("متى موعد التوصيل المتوقع؟ (مثال: غدًا الساعة 5 مساءً)");if(eta===null)return;upd.delivery_eta=eta.trim()}
 if(status==="rejected"){const why=prompt("سبب الرفض (اختياري، يوصل للعميل):");if(why===null)return;upd.status_note=why.trim()}
 b.disabled=true;
 const {error}=await sb.from("orders").update(upd).eq("id",id);
 if(error){alert("تعذر تحديث حالة الطلب.");b.disabled=false;return}
 const {data,error:mailError}=await sb.functions.invoke("send-order-email",{body:{order_id:id}});
 if(mailError||data?.error)alert("تم تحديث الحالة لكن تعذر إرسال الإيميل للعميل.");
 else if(data?.skipped)alert("تم تحديث الحالة. هذا الطلب ما فيه إيميل للعميل.");
 loadOrders();
});
$("#refresh-orders").onclick=loadOrders;
async function loadReviews(){
 const host=$("#reviews-list");host.textContent="جاري تحميل التقييمات...";
 const {data,error}=await sb.from("reviews").select("id,author_name,rating,comment,created_at,products(name)").order("created_at",{ascending:false}).limit(300);
 if(error){host.textContent="تعذر تحميل التقييمات. تأكدي إنك شغلتي ملف reviews-setup.sql.";return}
 host.innerHTML=data.length?data.map(r=>`<div class="admin-item"><div class="item-main"><strong>${safe(r.author_name)} · ${"★".repeat(r.rating)}${"☆".repeat(5-r.rating)}</strong><div class="meta"><span>${safe(r.products?.name||"طبق محذوف")}</span><span>${new Date(r.created_at).toLocaleDateString("ar-SA")}</span></div>${r.comment?`<div class="order-details">${safe(r.comment)}</div>`:'<div class="muted">بدون تعليق</div>'}</div><div class="admin-actions"><button data-del-review="${r.id}" class="reject">حذف</button></div></div>`).join(""):'<p class="muted">ما فيه تقييمات بعد.</p>';
}
$("#reviews-list").addEventListener("click",async e=>{const d=e.target.closest("[data-del-review]");if(!d||!confirm("حذف هذا التقييم نهائيًا؟"))return;d.disabled=true;const {error}=await sb.from("reviews").delete().eq("id",d.dataset.delReview);if(error){alert("تعذر الحذف.");d.disabled=false;return}loadReviews()});
$("#refresh-reviews").onclick=loadReviews;
showDashboard();

/* ---- push notifications for new orders ---- */
$("#notify-admin").addEventListener("click",async e=>{
 const b=e.currentTarget,m=$("#notify-msg");b.disabled=true;
 const r=await HKPush.getSubscription();
 if(!r.ok){b.disabled=false;m.textContent=r.reason==="ios-install"?"على الآيفون ثبّتي التطبيق أولًا (مشاركة ← إضافة إلى الشاشة الرئيسية) وافتحيه من الأيقونة.":r.reason==="denied"?"الإشعارات محظورة. فعّليها من إعدادات المتصفح.":"هذا الجهاز ما يدعم الإشعارات.";return}
 const {error}=await sb.from("push_subscriptions").insert({...r.row,role:"admin"});
 if(error&&error.code!=="23505"){b.disabled=false;m.textContent="تعذر التفعيل. تأكدي إنك شغلتي push-setup.sql.";return}
 b.textContent="✓ الإشعارات مفعّلة على هذا الجهاز";m.textContent="";
});
