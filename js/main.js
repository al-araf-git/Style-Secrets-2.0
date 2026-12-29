const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const root = document.documentElement;
let picks = [];
let orderVisible = false;

/* ---------- top bar ---------- */
const bar = $(".bar");
const menu = $("#menu");
let lastY = scrollY;
function onScroll() {
  const y = scrollY;
  bar.classList.toggle("is-stuck", y > 40);
  if (Math.abs(y - lastY) > 6) {
    bar.classList.toggle("is-hidden", y > lastY && y > 400);
    lastY = y;
  }
}
addEventListener("scroll", onScroll, { passive: true });
onScroll();
bar.addEventListener("focusin", () => bar.classList.remove("is-hidden"));

function setMenu(open) {
  root.classList.toggle("menu-open", open);
  menu.setAttribute("aria-expanded", open);
  menu.setAttribute("aria-label", open ? "Close menu" : "Menu");
  document.body.style.overflow = open ? "hidden" : "";
  $("main").inert = $("footer").inert = open;
}
menu.addEventListener("click", () => setMenu(!root.classList.contains("menu-open")));
$$("#sheet a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && root.classList.contains("menu-open")) { setMenu(false); menu.focus(); }
});
matchMedia("(width >= 48rem)").addEventListener("change", () => setMenu(false));

/* ---------- hero: the lenses blink and show another pair ---------- */
const specs = $("#specs");
const pairs = [["a12", "b19"], ["a21", "d15"], ["b12", "a22"], ["d29", "d59"]];
let pair = 0, heroVisible = true, blinking = false;
const load = (src) => { const i = new Image(); i.src = src; return i.decode().catch(() => {}); };

async function blink() {
  if (blinking) return;
  blinking = true;
  const next = pairs[(pair + 1) % pairs.length];
  await Promise.all(next.map((c) => load(`images/${c}.jpg`)));
  pair = (pair + 1) % pairs.length;
  specs.classList.add("blink");
  setTimeout(() => {
    $$("image", specs).forEach((img, i) => img.setAttribute("href", `images/${next[i]}.jpg`));
    $("#nowL").textContent = next[0].toUpperCase();
    $("#nowR").textContent = next[1].toUpperCase();
    specs.classList.remove("blink");
    blinking = false;
  }, 300);
}
new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; dock(); }).observe(specs);
let timer = calm ? 0 : setInterval(() => heroVisible && !document.hidden && blink(), 4800);
$("#next").addEventListener("click", () => { clearInterval(timer); blink(); });

/* the pointer is the sun: the shadow falls away from it */
if (!calm && matchMedia("(hover: hover)").matches) {
  $("#top > section").addEventListener("pointermove", (e) => {
    specs.style.setProperty("--sx", `${(0.5 - e.clientX / innerWidth) * 110}px`);
    specs.style.setProperty("--sy", `${26 + (1 - e.clientY / innerHeight) * 50}px`);
  });
}

/* ---------- frames ---------- */
const cards = $$("#grid > li");
const defaultWide = new Set(cards.filter((c) => c.classList.contains("wide")));
const lensName = { brown: "brown fade", grey: "grey fade", black: "solid black", rose: "rose fade" };

const clearer = new IntersectionObserver((entries) => {
  entries.filter((e) => e.isIntersecting).forEach((e, i) => {
    e.target.style.setProperty("--wait", `${i * 110}ms`);
    e.target.classList.add("clear");
    clearer.unobserve(e.target);
  });
}, { threshold: 0.1 });
$$(".tile").forEach((t) => clearer.observe(t));

function filter(lens) {
  const before = new Map(cards.filter((c) => !c.hidden).map((c) => [c, c.getBoundingClientRect()]));
  const shown = cards.filter((c) => lens === "all" || c.dataset.lens === lens);
  // widen just enough cards to leave no gaps in a four-column row
  const spare = (4 - (shown.length % 4)) % 4;
  cards.forEach((c) => {
    c.hidden = !shown.includes(c);
    if (!c.hidden) $(".tile", c).classList.add("clear");
    c.style.display = c.hidden ? "none" : "";
    c.classList.toggle("wide", lens === "all" ? defaultWide.has(c) : shown.indexOf(c) > -1 && shown.indexOf(c) < spare);
  });
  $$(".filter").forEach((b) => b.setAttribute("aria-pressed", b.dataset.lens === lens));
  $("#status").textContent = `${shown.length} frames shown`;
  if (calm) return;
  shown.forEach((c) => {
    const a = before.get(c), b = c.getBoundingClientRect();
    if (a) c.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: "none" }], { duration: 480, easing: "cubic-bezier(.7,0,.2,1)" });
    else c.animate([{ opacity: 0, transform: "scale(.92)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: "ease-out" });
  });
}
$$(".filter").forEach((b) => b.addEventListener("click", () => filter(b.dataset.lens)));

$$(".turn").forEach((b) => b.addEventListener("click", () => {
  const tile = b.closest(".tile"), lid = $(".lid", tile);
  lid.classList.add("shut");
  setTimeout(() => { tile.classList.toggle("turned"); lid.classList.remove("shut"); }, 260);
}));

/* ---------- picks and message ---------- */
try { picks = JSON.parse(localStorage.getItem("picks")) || []; } catch {}
picks = picks.filter((p) => cards.some((c) => c.dataset.code === p));
const msg = $("#msg");
let edited = false;
msg.addEventListener("input", () => (edited = true));

const list = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
const compose = () => picks.length
  ? `Hi Style Secrets, I'd like ${list(picks)}.\nWhat is the price, and do you deliver to my area?\n\nMy area: `
  : "Hi Style Secrets, I'm looking for sunglasses.\nCan you show me what you have in stock?";

function render() {
  $$("[data-count]").forEach((n) => (n.textContent = picks.length));
  cards.forEach((c) => {
    const b = $(".pick", c), on = picks.includes(c.dataset.code);
    b.setAttribute("aria-pressed", on);
    b.textContent = on ? "Picked" : "Pick";
  });
  $("#empty").hidden = picks.length > 0;
  $("#picks").replaceChildren(...picks.map((code) => {
    const li = document.createElement("li");
    li.innerHTML = `<button type="button" class="flex items-center gap-3 rounded-full bg-blush py-1.5 pr-4 pl-1.5 font-bold hover:bg-satin" aria-label="Remove ${code}"><img src="images/${code.toLowerCase()}.jpg" alt="" class="size-11 rounded-full object-cover">${code}<span aria-hidden="true" class="text-xl leading-none">×</span></button>`;
    li.firstChild.addEventListener("click", () => toggle(code));
    return li;
  }));
  $("#dockText").textContent = `${picks.length} ${picks.length === 1 ? "frame" : "frames"} picked`;
  dock();
  if (!edited) msg.value = compose();
}
function toggle(code) {
  // keep anything the customer typed after "My area:"
  const area = msg.value.split("My area: ")[1];
  picks = picks.includes(code) ? picks.filter((p) => p !== code) : [...picks, code];
  try { localStorage.setItem("picks", JSON.stringify(picks)); } catch {}
  edited = false;
  render();
  if (area && picks.length) { msg.value += area; }
  $$("[data-count]").forEach((n) => { n.classList.remove("bump"); void n.offsetWidth; n.classList.add("bump"); });
}
cards.forEach((c) => $(".pick", c).addEventListener("click", () => toggle(c.dataset.code)));

function dock() { $("#dock").classList.toggle("show", picks.length > 0 && !orderVisible && !heroVisible); }
new IntersectionObserver(([e]) => { orderVisible = e.isIntersecting; dock(); }).observe($("#order"));

let toastTimer;
function toast(text) {
  const t = $("#toast");
  t.textContent = text;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
}
async function copy() {
  try { await navigator.clipboard.writeText(msg.value); }
  catch { msg.select(); if (!document.execCommand("copy")) return toast("Couldn't copy. Select the text and copy it."); }
  toast("Message copied");
}
$("#send").addEventListener("click", (e) => {
  e.currentTarget.href = `https://m.me/100087104097444?text=${encodeURIComponent(msg.value)}`;
  copy();
});
render();

/* ---------- river: drag the glasses ---------- */
const river = $("#river"), wear = $("#wear"), followers = $$("[data-follow]", river);
const SCALE = 0.46, W = 1200 * SCALE, H = 450 * SCALE;
const pos = { x: 800 - W / 2, y: 330 };

function place() {
  // stay inside the part of the drawing this screen can see
  const box = river.getBoundingClientRect();
  const half = Math.min(800, (box.width / Math.max(box.width / 1600, box.height / 900)) / 2);
  const pad = Math.min(half, W / 2);
  pos.x = Math.min(800 + half - pad - W / 2 + 60, Math.max(800 - half + pad - W / 2 - 60, pos.x));
  pos.y = Math.min(900 - H - 20, Math.max(20, pos.y));
  followers.forEach((f) => f.setAttribute("transform", `translate(${pos.x} ${pos.y}) scale(${SCALE})`));
}
const toScene = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(river.getScreenCTM().inverse());
let grab = null, touched = false;
wear.addEventListener("pointerdown", (e) => {
  const p = toScene(e);
  grab = { x: p.x - pos.x, y: p.y - pos.y };
  touched = true;
  wear.setPointerCapture(e.pointerId);
});
wear.addEventListener("pointermove", (e) => {
  if (!grab) return;
  const p = toScene(e);
  pos.x = p.x - grab.x; pos.y = p.y - grab.y;
  place();
});
["pointerup", "pointercancel"].forEach((t) => wear.addEventListener(t, () => (grab = null)));
wear.addEventListener("keydown", (e) => {
  const step = { ArrowLeft: [-30, 0], ArrowRight: [30, 0], ArrowUp: [0, -30], ArrowDown: [0, 30] }[e.key];
  if (!step) return;
  e.preventDefault();
  touched = true;
  pos.x += step[0]; pos.y += step[1];
  place();
});
addEventListener("resize", place);
place();

/* on first sight the glasses sweep across once, to show they move */
let swept = calm;
new IntersectionObserver(([e]) => {
  river.classList.toggle("still", !e.isIntersecting);
  if (!e.isIntersecting || swept) return;
  swept = true;
  const start = performance.now(), home = { ...pos };
  (function step(now) {
    if (touched) return;
    const t = Math.min(1, Math.max(0, (now - start) / 2200)), k = Math.sin(t * Math.PI * 2) * (1 - t);
    pos.x = home.x + k * 260; pos.y = home.y - k * 90;
    place();
    if (t < 1) requestAnimationFrame(step);
  })(start);
}, { threshold: 0.35 }).observe(river);

let lens = "brown";
$$(".swatch").forEach((b) => b.addEventListener("click", () => {
  lens = b.dataset.lens;
  $("#tints").setAttribute("fill", `url(#t-${lens})`);
  $$(".swatch").forEach((s) => s.setAttribute("aria-pressed", s === b));
  $("#see").textContent = `See ${cards.filter((c) => c.dataset.lens === lens).length} ${lensName[lens]} frames`;
}));
$("#see").addEventListener("click", () => filter(lens));
