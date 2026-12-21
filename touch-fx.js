/* Touch effect: while a finger (or mouse button) is down, the touched element gets a soft glow
   and small hearts float up from the touch point. New hearts stop when the touch ends; hearts already in the air keep floating away slowly. */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TARGETS = "button,a,input,textarea,select,label,.product-card,.tile,.rv,.tab,.steps li,.story-list li,.cart-row,.mosaic figure,.story-photos img,.foot-logo,.admin-item,.panel,.tab-group";
  const COLORS = ["#ff8db5", "#f6a5c0", "#c23a73", "#8f1a4e", "#ffffff"];
  const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-8-5.200-8-11.200A4.600 4.600 0 0 1 12 7a4.600 4.600 0 0 1 8 2.800C20 15.800 12 21 12 21z"/></svg>';
  const MAX_HEARTS = 40;

  const layer = document.createElement("div");
  layer.id = "fx-layer";
  layer.setAttribute("aria-hidden", "true");
  document.body.appendChild(layer);

  let glowEl = null, timer = 0, x = 0, y = 0;

  function spawn(){
    if (reduce || layer.childElementCount >= MAX_HEARTS) return;
    const h = document.createElement("span");
    const size = 15 + Math.random() * 17;
    h.className = "fx-heart";
    h.innerHTML = HEART;
    h.style.cssText =
      `left:${x + (Math.random() - .5) * 18}px;top:${y}px;width:${size}px;height:${size}px;` +
      `color:${COLORS[Math.floor(Math.random() * COLORS.length)]};` +
      `--dx:${((Math.random() - .5) * 150).toFixed(0)}px;--dy:${(-(170 + Math.random() * 190)).toFixed(0)}px;` +
      `--r:${((Math.random() - .5) * 80).toFixed(0)}deg`;
    h.addEventListener("animationend", () => h.remove());
    layer.appendChild(h);
  }

  function start(e){
    if (e.pointerType === "mouse" && e.button !== 0) return;
    x = e.clientX; y = e.clientY;
    glowEl = e.target.closest?.(TARGETS) || null;
    glowEl?.classList.add("fx-glow");
    spawn(); spawn();
    clearInterval(timer);
    timer = setInterval(spawn, 80);
  }
  function move(e){ x = e.clientX; y = e.clientY; }
  function stop(){
    clearInterval(timer); timer = 0;
    glowEl?.classList.remove("fx-glow"); glowEl = null;
    /* hearts already in the air keep floating and fade out on their own */
  }

  addEventListener("pointerdown", start, {passive: true});
  addEventListener("pointermove", move, {passive: true});
  addEventListener("pointerup", stop, {passive: true});
  addEventListener("pointercancel", stop, {passive: true});
  addEventListener("blur", stop);
})();
