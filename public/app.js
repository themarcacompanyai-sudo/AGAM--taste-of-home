import { journey, animateJourney, platterStage, cta } from "./story.js";
import { describe, dishMedia } from "./dishes.js";
import {
  main,
  $,
  h,
  label,
  input,
  select,
  options,
  toast,
  api,
} from "./ui.js";
import {
  money,
  calculate,
  slots,
  today,
  types,
  feeLabels,
} from "./model.js";

const path = location.pathname,
  params = new URLSearchParams(location.search),
  slug = path.split("/").pop();
const cat = path.startsWith("/catering"),
  menuPath = cat ? "/catering/menu" : "/order-food",
  key = cat ? "eventCart" : "cart";
function load(k, kind) {
  const c = JSON.parse(localStorage[k] || "null") || { kind, items: {} };
  // Carts saved before delivery was retired become takeaway carts.
  if (c.kind !== kind) c.kind = kind;
  return c;
}
const cart = load(key, cat ? "catering" : "takeaway");
const save = () => (localStorage[key] = JSON.stringify(cart));
const count = (c) => Object.values(c.items).reduce((n, v) => n + v, 0);
const foodCount = () => count(load("cart", "takeaway"));
let db, s, c, foods, categories;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

const icons = {
  search: "M17 17l4.5 4.5M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  bag: "M5 8h14l-1 13H6L5 8Zm4 0V6a3 3 0 0 1 6 0v2",
  menu: "M3 7h18M3 12h18M3 17h12",
  close: "M5 5l14 14M19 5 5 19",
};
const icon = (k) =>
  `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
const guide = $("#guide")?.innerHTML || "";
const track = (event) => (window.dataLayer ??= []).push({ event });
const nav = {
  "/": "Home",
  "/order-food": "Order Food",
  "/catering": "Catering",
  "/our-story": "Our Story",
  "/gallery": "Gallery",
  "/contact": "Contact",
};
const current = (p) =>
  p === "/" ? path === "/" : path === p || path.startsWith(p + "/") || (p === "/order-food" && (path.startsWith("/menu/") || path.startsWith("/food/") || path === "/takeaway" || path === "/cart" || path === "/checkout"));
const paymentNote = () =>
  s.paymentNote ||
  "No online payment is taken on this website. AGAM confirms your order and agrees the payment arrangement with you directly.";

function header(over) {
  return `<header class="site-header ${over ? "over" : ""}">
  <a href="/" class="logo" aria-label="AGAM Taste of Home, home"><img src="/assets/agam-logo-final.png" alt="AGAM Taste of Home" width="1000" height="461"></a>
  <nav class="site-nav" id="site-nav" aria-label="Main">${Object.entries(nav)
    .map(([p, n]) => `<a href="${p}" ${current(p) ? 'aria-current="page"' : ""}>${n}</a>`)
    .join("")}</nav>
  <div class="tools">
    <a class="icon-btn" aria-label="Search the menu" href="/order-food?search=1">${icon("search")}</a>
    <a class="icon-btn" href="/cart" id="cartlink" aria-label="Takeaway cart, ${foodCount()} items">${icon("bag")}<b class="count" id="count">${foodCount()}</b></a>
    <button class="icon-btn" id="toggle" aria-label="Open menu" aria-controls="site-nav" aria-expanded="false">${icon("menu")}</button>
  </div>
</header>`;
}
function footer() {
  return `<footer class="site-footer"><div class="footgrid">
  <div><a class="logo" href="/"><img src="/assets/agam-logo-final.png" alt="AGAM Taste of Home" width="1000" height="461" loading="lazy"></a><p class="tagline">Every Meal Has a Taste of Home.</p><p>${h(c.story)}</p></div>
  <div><h4>Our kitchen</h4>${[
    ["/order-food", "Order takeaway"],
    ["/catering", "Catering"],
    ["/catering/menu", "Build a catering menu"],
    ["/special-collections", "Special collections"],
    ["/gallery", "Event gallery"],
    ["/our-story", "Our story"],
  ]
    .map(([p, n]) => `<a href="${p}">${n}</a>`)
    .join("")}</div>
  <div><h4>Find AGAM</h4>${contact()}</div>
</div><div class="legal"><span>© ${new Date().getFullYear()} ${h(s.copyright)}</span><span>Takeaway · Catering · Perumbakkam, Chennai</span><button class="plain" id="replay">Replay intro</button></div></footer>`;
}
function contact() {
  const links = [
    ["mapLink", "Google Maps"],
    ["businessProfile", "Google Business Profile"],
    ["maps", "Find us on Google"],
    ["instagram", "Instagram"],
    ["facebook", "Facebook"],
  ].filter(([k]) => s[k]);
  return `<p>${h(s.address)}</p>${s.phone ? `<a href="tel:${h(s.phone.replace(/[^\d+]/g, ""))}">${h(s.phone)}</a>` : ""}${s.email ? `<a href="mailto:${h(s.email)}">${h(s.email)}</a>` : ""}${s.hours ? `<p>${h(s.hours)}</p>` : ""}${links.map(([k, n]) => `<a href="${h(s[k])}" rel="noopener">${n} ↗</a>`).join("")}`;
}

function shell(body, { over = false, guideMode = "none" } = {}) {
  if (guide && guideMode === "append")
    body += guide.replace(/<h1>/, "<h2>").replace(/<\/h1>/, "</h2>");
  if (guide && guideMode === "append-no-h1")
    body += guide.replace(/<h1>.*?<\/h1>/, "");
  if (guide && guideMode === "main") body = guide + body;
  if (
    db.readOnly &&
    (cat || ["/order-food", "/takeaway", "/cart", "/checkout"].includes(path) || /^\/(menu|food)\//.test(path))
  )
    body =
      '<p role="status" class="service-notice">Browse the menu below. Online orders and catering requests are temporarily unavailable.</p>' +
      body;
  main.innerHTML = header(over) + body + footer();
  if (db.visual?.reducedEffects || db.visual?.animations === false)
    document.documentElement.classList.add("calm");
  const navEl = $("#site-nav"),
    toggle = $("#toggle");
  const drawer = (open) => {
    navEl.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", open);
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    toggle.innerHTML = icon(open ? "close" : "menu");
    document.body.classList.toggle("drawer", open);
  };
  toggle.onclick = () => drawer(!navEl.classList.contains("open"));
  navEl.onclick = (e) => e.target.closest("a") && drawer(false);
  document.addEventListener("keydown", (e) => e.key === "Escape" && drawer(false));
  matchMedia("(min-width: 1081px)").addEventListener("change", () => drawer(false));
  const head = $(".site-header");
  const onScroll = () => head.classList.toggle("solid", scrollY > 30);
  onScroll();
  addEventListener("scroll", onScroll, { passive: true });
  // Gentle entrance for sections; skipped for reduced motion.
  if (!reduced) {
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("visible");
            io.unobserve(e.target);
          }
        }),
      { rootMargin: "0px 0px -8% 0px" },
    );
    document
      .querySelectorAll(".section .wrap > *, .card, .service, .gallery figure, .guide > *")
      .forEach((el) => {
        if (el.getBoundingClientRect().top > innerHeight) {
          el.classList.add("reveal");
          io.observe(el);
        }
      });
  }
  tilt();
  lightbox();
}
// 3D tilt on cards for precise pointers only; touch devices keep native scrolling.
function tilt() {
  if (reduced || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  main.addEventListener("pointermove", (e) => {
    const card = e.target.closest(".card");
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty("--ry", ((e.clientX - r.left) / r.width - 0.5) * 7 + "deg");
    card.style.setProperty("--rx", -((e.clientY - r.top) / r.height - 0.5) * 7 + "deg");
  });
  main.addEventListener(
    "pointerout",
    (e) => {
      const card = e.target.closest(".card");
      if (card && !card.contains(e.relatedTarget)) {
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      }
    },
    true,
  );
}
function lightbox() {
  if (!document.querySelector(".gallery")) return;
  const d = document.createElement("dialog");
  d.className = "lightbox";
  main.append(d);
  main.addEventListener("click", (e) => {
    const img = e.target.closest(".gallery button")?.querySelector("img");
    if (!img) return;
    d.innerHTML = '<button class="close" aria-label="Close">×</button>';
    d.append(img.cloneNode());
    d.querySelector("button").onclick = () => d.close();
    d.showModal();
  });
}

// ---------- shared pieces ----------
const categoryOf = (f) => categories.find((k) => f.categories.includes(k.id));
const available = (f) =>
  f.available && (cat ? f.catering : f.enabled && f.takeaway > 0);
const tone = (f) => (categories.indexOf(categoryOf(f)) % 2 ? "maroon" : "green");
function priceLabel(f) {
  if (cat) {
    if (f.price == null) return '<span class="price pending">Quoted by the AGAM team</span>';
    const unit = { person: " / guest", batch: " / batch", package: " / package" }[f.model] || "";
    return `<span class="price">${money(f.price)}${unit}</span>`;
  }
  return f.enabled && f.takeaway > 0
    ? `<span class="price">${money(f.takeaway)}</span>`
    : '<span class="price pending">Price to be announced</span>';
}
function card(f) {
  const k = categoryOf(f),
    on = available(f);
  const action = !on
    ? ""
    : cat
      ? `<button data-add="${f.id}" class="${cart.items[f.id] ? "" : "green"}">${cart.items[f.id] ? "Remove" : "Select"}</button>`
      : `<button data-add="${f.id}" class="green">Add to cart</button>`;
  const badge = !f.available
    ? '<span class="badge off">Unavailable</span>'
    : (cat ? f.highlight : f.featured)
      ? '<span class="badge">Featured</span>'
      : "";
  return `<article class="card">
  <div class="media">${badge}${dishMedia(f, f.name, tone(f))}</div>
  <button class="more" data-quick="${f.id}" aria-label="Open details for ${h(f.name)}"></button>
  <div class="body"><small>${h(k?.name || "")}</small><h3><a href="/food/${h(f.slug)}">${h(f.name)}</a></h3><p>${h(describe(f, f.groupName || ""))}</p>
  ${cat ? `<p>${f.minGuests || 1}–${f.maxGuests || "any"} guests · ${f.model === "batch" ? "batch of " + (f.batch || s.batch) : f.model === "person" ? "per guest" : f.model === "package" ? "package" : "custom quote"}</p>` : ""}</div>
  <div class="foot">${priceLabel(f)}${action}</div>
</article>`;
}
function quickView(f) {
  let d = $("#quick");
  if (!d) {
    d = document.createElement("dialog");
    d.id = "quick";
    main.append(d);
    d.addEventListener("click", (e) => e.target === d && d.close());
  }
  const k = categories.filter((x) => f.categories.includes(x.id));
  d.innerHTML = `<div class="quick"><div class="media">${dishMedia(f, f.name, tone(f))}</div><div class="dialog-body">
  <button class="close" aria-label="Close">×</button>
  <small style="color:var(--maroon)">${h(k.map((x) => x.name).join(" · "))}</small>
  <h2 style="font-size:var(--t-h3)">${h(f.name)}</h2>
  <p>${h(describe(f, f.groupName || ""))}</p>
  ${f.preparation ? `<p class="note">${h(f.preparation)}</p>` : ""}
  ${f.labels ? `<p><b>${h(f.labels)}</b></p>` : ""}
  <div class="row"><span>${cat ? "Catering price" : "Takeaway price"}</span>${priceLabel(f)}</div>
  <div class="row"><span>Availability</span><b>${available(f) ? "Available" : "Currently unavailable"}</b></div>
  ${!cat && f.prepMinutes ? `<div class="row"><span>Preparation time</span><b>${f.prepMinutes} min</b></div>` : ""}
  <div class="actions">${available(f) ? `<button data-add="${f.id}" class="green">${cat ? (cart.items[f.id] ? "Remove" : "Select for catering") : "Add to cart"}</button>` : ""}<a class="link" href="/food/${h(f.slug)}">Full details</a>${!cat && f.catering ? `<a class="link" href="/catering/menu?q=${encodeURIComponent(f.name)}">Catering</a>` : ""}</div>
</div></div>`;
  d.querySelector(".close").onclick = () => d.close();
  d.showModal();
  track("view_item");
}
function badge() {
  const n = foodCount();
  $("#count").textContent = n;
  $("#cartlink").setAttribute("aria-label", "Takeaway cart, " + n + " items");
  if (!reduced)
    $("#count").animate([{ transform: "scale(1.6)" }, { transform: "scale(1)" }], { duration: 300 });
  if ($("#basket")) {
    $("#basket").textContent = (cat ? "Review selection" : "View cart") + " · " + count(cart) + " →";
    $("#basket").parentElement.hidden = !count(cart);
  }
}
main.addEventListener("click", (e) => {
  const quick = e.target.closest("[data-quick]");
  if (quick) return quickView(foods.find((f) => f.id === quick.dataset.quick));
  const btn = e.target.closest("[data-add]");
  if (!btn) return;
  const id = btn.dataset.add;
  if (cat && cart.items[id]) {
    delete cart.items[id];
    toast("Removed from your catering selection");
  } else {
    cart.items[id] = Math.min(100, (cart.items[id] || 0) + 1);
    track(cat ? "catering_menu_selection" : "add_to_cart");
    toast(cat ? "Added to your catering selection" : "Added to cart · " + foods.find((f) => f.id === id)?.name);
  }
  save();
  document.querySelectorAll(`[data-add="${id}"]`).forEach((b) => {
    if (cat) {
      b.textContent = cart.items[id] ? "Remove" : b.closest("dialog") ? "Select for catering" : "Select";
      b.classList.toggle("green", !cart.items[id]);
    }
  });
  badge();
});

// ---------- home ----------
function headline(text) {
  const t = h(text);
  const at = t.indexOf("Taste of Home");
  const [a, b] =
    at > 0
      ? [t.slice(0, at).trim(), t.slice(at)]
      : [t.split(" ").slice(0, Math.ceil(t.split(" ").length / 2)).join(" "), t.split(" ").slice(Math.ceil(t.split(" ").length / 2)).join(" ")];
  return `<span class="line"><span>${a}</span></span><span class="line"><span><em>${b}</em></span></span>`;
}
function hero(event = false) {
  const feast = !event && c.hero === "/assets/agam-food-celebration-thali.webp" && db.visual?.heroMode !== "3d";
  return `<section class="hero ${event ? "maroon" : feast ? "feast" : ""}">
  <div class="motes" aria-hidden="true"></div>
  <div class="copy">
    <span class="eyebrow">${h(c.eyebrow || "Perumbakkam · Chennai")}</span>
    <h1>${headline(event ? c.cateringTitle : c.headline)}</h1>
    <p class="lede">${h(event ? c.cateringText : c.subtitle)}</p>
    <div class="actions">${
      event
        ? `<a class="btn gold" href="/catering/menu">Build your menu</a><a class="btn ghost" href="#how">How quotations work</a>`
        : `<a class="btn gold" href="/order-food">${h(c.orderButton)}</a><a class="btn ghost" href="/catering">${h(c.cateringButton)}</a>`
    }</div>
  </div>
  <div class="hero-visual feast-frame">
    <div class="halo"></div>
    <span class="sparkle" style="top:8%;left:12%" aria-hidden="true">✦</span>
    <span class="sparkle" style="bottom:14%;right:6%;animation-delay:1.5s;font-size:15px" aria-hidden="true">✦</span>
    <div class="plate-photo"><img fetchpriority="high" src="${h(feast ? "/assets/agam-food-feast.webp" : (event ? c.cateringImage : c.hero) || "/assets/agam-food-celebration-thali.webp")}" alt="${h(db.seo[path]?.alt || "South Indian lunch thali with rice and accompaniments")}"></div>
    <div class="plate-box"></div>
  </div>
  ${event ? "" : '<a class="scroll-cue" href="#journey">Scroll to explore</a>'}
</section>`;
}
function services() {
  return `<section class="section bg-cream"><div class="wrap">
  <div class="section-head"><div><small style="color:var(--maroon)">Our services</small><h2>Two ways to enjoy AGAM.</h2></div><p>Order freshly prepared food for pickup, or plan a traditional South Indian menu for your celebration.</p></div>
  <div class="services">
    <a class="service" href="/order-food"><img src="${h(c.takeawayImage)}" alt="" loading="lazy"><small>Takeaway</small><h3>Order &amp; Collect</h3><p>${h(c.takeawayText)}</p><span class="btn gold">${h(c.orderButton)}</span></a>
    <a class="service maroon" href="/catering"><img src="${h(c.cateringImage)}" alt="" loading="lazy"><small>Catering</small><h3>Celebrate with AGAM</h3><p>${h(c.cateringText)}</p><span class="btn ghost" style="color:#fff">${h(c.cateringButton)}</span></a>
  </div></div></section>`;
}
function showcase() {
  const list = categories.filter((k) => k.featured !== false);
  if (!list.length) return "";
  return `<section class="section"><div class="wrap">
  <div class="section-head"><div><small style="color:var(--maroon)">The menu</small><h2>Explore our kitchen.</h2></div><p>Every category has its own character. Open any dish for details, or add it to your takeaway cart.</p></div>
  <div class="tabs" role="tablist">${list
    .map((k, i) => `<button role="tab" aria-selected="${i === 0}" data-tab="${k.id}">${h(k.name)}</button>`)
    .join("")}</div>
  <div id="showcase" class="grid"></div>
  <div class="actions"><a class="btn green" id="showcase-link" href="/menu/${h(list[0].slug)}">View the full menu</a></div>
</div></section>`;
}
function drawShowcase(id) {
  const k = categories.find((x) => x.id === id);
  const rank = (f) => (f.image ? 4 : 0) + (available(f) ? 2 : 0) + (f.featured ? 1 : 0);
  const list = foods
    .filter((f) => f.categories.includes(id))
    .sort((a, b) => rank(b) - rank(a))
    .slice(0, 8);
  $("#showcase").innerHTML = list.map(card).join("");
  $("#showcase-link").href = "/menu/" + k.slug;
  $("#showcase-link").textContent = "View all " + k.name;
  document.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-selected", b.dataset.tab === id));
}
function collectionsBlock() {
  if (!db.collections.length) return "";
  return `<section class="section bg-maroon dark"><div class="wrap">
  <div class="section-head"><div><small>Special-day menus</small><h2>Seasonal &amp; festival collections.</h2></div><a class="link light" href="/special-collections">All collections</a></div>
  <div class="grid">${db.collections.map(collectionCard).join("")}</div></div></section>`;
}
function collectionCard(k) {
  return `<a class="service" style="min-height:340px" href="/order-food?collection=${k.id}"><img src="${h(k.image || c.banner)}" alt="" loading="lazy"><small>${h(k.kind || "Special collection")}</small><h3 style="font-size:var(--t-h3)">${h(k.title)}</h3><p>${h(k.description)}</p><p style="font-size:.8rem">${h(k.start)} – ${h(k.end)}</p></a>`;
}
function cateringBand() {
  const photo = db.events[0]?.images?.[0] || c.banner;
  return `<section class="section bg-maroon dark"><div class="wrap split" style="align-items:center">
  <div><small>Catering</small><h2>${h(c.cateringTitle)}</h2><span class="ornament"></span><p>${h(c.cateringText)} Choose dishes across breakfast, lunch, snacks and dinner, enter your guest count, and receive an automated estimate before the team confirms your quotation.</p><div class="actions"><a class="btn gold" href="/catering">${h(c.cateringButton)}</a><a class="btn ghost" href="/catering/menu">Build a menu</a></div></div>
  <div class="service" style="min-height:420px"><img src="${h(photo)}" alt="${db.events[0] ? h(db.events[0].title) : "Traditional South Indian food by AGAM"}" loading="lazy"></div>
</div></section>`;
}
function storyBlock() {
  return `<section class="section bg-cream"><div class="wrap" style="text-align:center;display:grid;justify-items:center">
  <small style="color:var(--maroon)">Our story</small><h2 class="quote" style="margin:12px 0">${h(c.storyTitle)}</h2><span class="ornament"></span><p>${h(c.story)}</p><a class="link" href="/our-story">Read our story</a></div></section>`;
}
function galleryBlock(limit) {
  const events = limit ? db.events.slice(0, limit) : db.events;
  return events.length
    ? `<div class="gallery">${events
        .map(
          (e) =>
            (e.images?.length ? e.images : [null])
              .slice(0, limit ? 1 : 12)
              .map(
                (i) =>
                  `<figure>${i ? `<button aria-label="Enlarge photo of ${h(e.title)}"><img src="${h(i)}" alt="${h(e.title)}" loading="lazy"></button>` : ""}<figcaption><small style="color:var(--maroon)">${h(e.category)} · ${h(e.date)}</small><h4>${h(e.title)}</h4>${e.guests ? `<p>${e.guests} guests</p>` : ""}<p>${h(e.description)}</p></figcaption></figure>`,
              )
              .join(""),
        )
        .join("")}</div>`
    : '<p class="empty">Photographs from completed AGAM events will appear here once published.</p>';
}
async function home() {
  shell(
    hero() +
      journey(db) +
      services() +
      showcase() +
      collectionsBlock() +
      cateringBand() +
      (db.events.length
        ? `<section class="section bg-cream"><div class="wrap"><div class="section-head"><div><small style="color:var(--maroon)">Gallery</small><h2>Celebrations we've served.</h2></div><a class="link" href="/gallery">Full gallery</a></div>${galleryBlock(3)}</div></section>`
        : "") +
      storyBlock(),
    { over: true, guideMode: "append" },
  );
  document.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => drawShowcase(b.dataset.tab)));
  if ($("#showcase")) drawShowcase(document.querySelector("[data-tab]").dataset.tab);
  heroParallax();
  let stage = null;
  try {
    stage = await platterStage(db.visual);
  } catch (e) {
    console.warn("3D platter unavailable", e.message);
  }
  animateJourney(stage, db);
}
function heroParallax() {
  if (reduced) return;
  const img = $(".hero .plate-photo");
  addEventListener(
    "scroll",
    () => img?.style.setProperty("--parallax", Math.min(scrollY * 0.025, img.clientWidth * 0.009) + "px"),
    { passive: true },
  );
}

// ---------- menu listing ----------
function listing() {
  const selected = categories.find((k) => k.slug === (params.get("category") || slug));
  const collection = db.collections.find((k) => k.id === params.get("collection"));
  const title = collection?.title || selected?.name || (cat ? "Build your catering menu" : "Order Food");
  shell(
    `<section class="page-hero ${cat ? "maroon" : ""}"><div class="wrap"><span class="eyebrow">${cat ? "Catering menu" : collection ? h(collection.kind || "Special collection") : "Takeaway menu"}</span><h1>${h(title)}</h1><p>${cat ? "Select dishes from any category. Enter your guest count on the next step to see serving quantities and an estimate." : collection ? h(collection.description) : "Choose your dishes, add them to the cart and schedule a pickup in Perumbakkam."}</p></div></section>
  <section class="section tight"><div class="wrap">
  <div class="filters">${input("search", "search", "Search dishes", params.get("q") || "", 'id="search" autocomplete="off"')}<label>Category<select id="category"><option value="">All categories</option>${categories.map((k) => `<option value="${k.id}" ${k === selected ? "selected" : ""}>${h(k.name)}</option>`).join("")}</select></label>${select("sort", ["Recommended", "Price: low to high", "Price: high to low", "A–Z"], "Recommended", "Sort")}<label class="check"><input type="checkbox" id="only"> Available only</label><button class="plain" id="clear">Clear</button></div>
  <p class="note">${cat ? "Dishes without a listed price are quoted by the AGAM catering team." : "Only dishes with a takeaway price can be ordered online. " + h(paymentNote())}</p>
  <p class="note">Images marked “Illustration” are AI-generated. Actual presentation may vary.</p>
  <p id="resultcount" aria-live="polite" style="color:var(--muted);font-size:.9rem"></p>
  <div id="results"></div>
  <div class="dock"><a class="btn gold" href="${cat ? "/catering/request" : "/cart"}" id="basket"></a></div>
  </div></section>`,
    { guideMode: "append-no-h1" },
  );
  let limit = 12;
  $("#search").addEventListener("change", () => track("food_search"));
  function draw() {
    const query = $("#search").value.trim().toLowerCase(),
      category = $("#category").value,
      sort = $("[name=sort]").value;
    const price = (f) => (cat ? f.price : f.enabled ? f.takeaway : null);
    const matches = foods.filter(
      (f) =>
        (!cat || f.catering) &&
        (!collection || collection.items?.includes(f.id)) &&
        (!category || f.categories.includes(category)) &&
        (!$("#only").checked || available(f)) &&
        [f.name, f.groupName, f.labels, ...categories.filter((k) => f.categories.includes(k.id)).map((k) => k.name)]
          .join(" ")
          .toLowerCase()
          .includes(query),
    );
    const byPrice = (dir) => (a, b) =>
      price(a) == null ? 1 : price(b) == null ? -1 : (price(a) - price(b)) * dir;
    matches.sort(
      sort === "Price: low to high"
        ? byPrice(1)
        : sort === "Price: high to low"
          ? byPrice(-1)
          : sort === "A–Z"
            ? (a, b) => (a.name > b.name ? 1 : -1)
            : (a, b) =>
                Number(!!available(b)) - Number(!!available(a)) ||
                Number(!!(cat ? b.highlight : b.featured)) - Number(!!(cat ? a.highlight : a.featured)),
    );
    $("#resultcount").textContent = matches.length + (matches.length === 1 ? " dish" : " dishes");
    $("#results").innerHTML = matches.length
      ? `<div class="grid">${matches.slice(0, limit).map(card).join("")}</div>` +
        (matches.length > limit ? '<div class="actions" style="justify-content:center"><button id="more" class="green">Show more dishes</button></div>' : "")
      : '<p class="empty">No dishes match your search.</p>';
    if ($("#more"))
      $("#more").onclick = () => {
        limit += 12;
        draw();
      };
  }
  $(".filters").oninput = () => {
    limit = 12;
    draw();
  };
  $("#clear").onclick = () => {
    $("#search").value = $("#category").value = "";
    $("#only").checked = false;
    limit = 12;
    draw();
  };
  if (params.has("search")) $("#search").focus();
  draw();
  badge();
}

// ---------- cart, checkout and catering request ----------
function summaryRows(v) {
  const rows = v.lines
    .map(
      (l) =>
        `<div class="row"><span>${h(l.name)} × ${l.units}${cat ? " · serves " + l.capacity : ""}</span><b>${l.total == null ? "To be quoted" : money(l.total)}</b></div>`,
    )
    .join("");
  const extras = Object.entries(v.extras)
    .filter(([, n]) => n)
    .map(([k, n]) => `<div class="row"><span>${h(feeLabels[k] || label(k))}</span><b>${k === "discount" ? "− " : ""}${money(n)}</b></div>`)
    .join("");
  return (
    rows +
    `<div class="row"><span>Food subtotal</span><b>${money(v.subtotal)}</b></div>` +
    extras +
    (cat ? `<div class="row"><span>Tax</span><b>${money(v.tax)}</b></div>` : "") +
    `<div class="row total"><span>${cat ? "Estimated quotation" : "Order total"}</span><b>${v.total == null ? "Requires review" : money(v.total)}</b></div>`
  );
}
function cartPage() {
  const chosen = Object.entries(cart.items);
  if (!chosen.length)
    return shell(
      `<section class="page-hero"><div class="wrap"><span class="eyebrow">Takeaway</span><h1>Your cart is empty.</h1><p>Browse the menu and add dishes for pickup.</p><a class="btn gold" href="/order-food">Explore the menu</a></div></section>`,
    );
  shell(
    `<section class="page-hero"><div class="wrap"><span class="eyebrow">Takeaway cart</span><h1>Review your dishes.</h1><div class="steps-bar"><span class="on">1 · Cart</span><span>2 · Details &amp; pickup</span><span>3 · Review</span></div></div></section>
  <section class="section tight"><div class="wrap split"><div class="panel">${chosen
    .map(([id, n]) => {
      const f = foods.find((f) => f.id === id);
      return `<div class="row"><b>${h(f?.name || "Unavailable dish")}</b><div class="actions" style="margin:0"><span class="qty"><button data-change="-1" data-id="${id}" aria-label="Fewer">−</button><b>${n}</b><button data-change="1" data-id="${id}" aria-label="More">+</button></span><button class="plain" data-change="0" data-id="${id}">Remove</button></div></div>`;
    })
    .join("")}<a class="link" href="/order-food" style="display:inline-block;margin-top:18px">+ Add more dishes</a></div>
  <div class="panel"><h3>Order summary</h3><div id="summary"></div><p class="note">${h(paymentNote())}</p><a class="btn gold" href="/checkout" style="width:100%">Continue to checkout</a></div></div></section>`,
  );
  document.querySelectorAll("[data-change]").forEach(
    (el) =>
      (el.onclick = () => {
        const { change, id } = el.dataset;
        if (+change && cart.items[id] + Number(change) > 0)
          cart.items[id] = Math.min(100, cart.items[id] + Number(change));
        else delete cart.items[id];
        save();
        cartPage();
        badge();
      }),
  );
  try {
    $("#summary").innerHTML = summaryRows(calculate(cart, db));
  } catch (e) {
    $("#summary").innerHTML = `<p class="note">${h(e.message)}</p>`;
  }
}
function checkout() {
  if (db.readOnly)
    return shell(`<section class="page-hero"><div class="wrap"><h1>Online requests are paused.</h1><a class="btn gold" href="${menuPath}">Browse menu</a></div></section>`);
  if (!count(cart))
    return shell(
      `<section class="page-hero ${cat ? "maroon" : ""}"><div class="wrap"><span class="eyebrow">${cat ? "Catering" : "Takeaway"}</span><h1>${cat ? "Select your dishes first." : "Your cart is empty."}</h1><a class="btn gold" href="${menuPath}">${cat ? "Build your menu" : "Explore the menu"}</a></div></section>`,
    );
  const chosen = foods.filter((f) => cart.items[f.id]);
  shell(
    `<section class="page-hero ${cat ? "maroon" : ""}"><div class="wrap"><span class="eyebrow">${cat ? "Catering request" : "Takeaway checkout"}</span><h1>${cat ? "Tell us about your event." : "Your details and pickup."}</h1><div class="steps-bar">${cat ? '<span>1 · Menu</span><span class="on">2 · Event details</span><span>3 · Estimate &amp; submit</span>' : '<span>1 · Cart</span><span class="on">2 · Details &amp; pickup</span><span>3 · Review</span>'}</div></div></section>
  <section class="section tight"><div class="wrap split">
  <form id="checkout" class="panel" novalidate>
    <div class="form-grid">
    ${input("name", "text", "Full name", "", 'required autocomplete="name" maxlength="120"')}
    ${input("phone", "tel", "Mobile number", "", 'required pattern="[6-9][0-9]{9}" inputmode="numeric" maxlength="10" autocomplete="tel-national" placeholder="10-digit mobile"')}
    ${input("email", "email", "Email (optional)", "", 'autocomplete="email"')}
    ${cat ? select("event", types, "", "Event type") : ""}
    ${input("date", "date", cat ? "Event date" : "Pickup date", today(), 'required min="' + today() + '"')}
    ${cat ? input("time", "time", "Event time", "12:00") : select("time", [], "", "Pickup time (IST)")}
    ${cat ? input("guests", "number", "Guest count", localStorage.guests || 50, 'min="1" max="100000" required inputmode="numeric"') : ""}
    ${cat ? input("location", "text", "Venue / location", "", "required") : ""}
    ${cat ? `<div class="wide">${input("address", "text", "Full address", "", 'required autocomplete="street-address"')}</div>` : ""}
    ${cat ? input("pin", "text", "PIN code", "", 'required pattern="[1-9][0-9]{5}" inputmode="numeric" maxlength="6"') : ""}
    <div class="wide"><label>${cat ? "Additional requirements (optional)" : "Order notes (optional)"}<textarea name="${cat ? "requirements" : "notes"}" maxlength="1500"></textarea></label></div>
    </div>
    <p id="availability" class="note" ${cat ? "hidden" : ""}></p>
    <div class="actions"><button class="gold" type="submit">Review ${cat ? "request" : "order"}</button>${cat ? '<button type="button" class="ghost" id="pdf" style="color:var(--maroon)">Download estimate (PDF)</button>' : ""}<a class="link" href="${cat ? "/catering/menu" : "/cart"}">Back</a></div>
  </form>
  <aside class="panel"><h3>${cat ? "Your estimate" : "Order summary"}</h3><div id="summary"></div><p class="note">${cat ? "This automated estimate is subject to confirmation by the AGAM catering team. An approved quotation is issued separately." : h(paymentNote())}</p></aside>
  </div></section>
  <dialog id="review"><div class="dialog-body"><button class="close" type="button" aria-label="Close">×</button><small style="color:var(--maroon)">Step 3</small><h2 style="font-size:var(--t-h3)">Review your ${cat ? "request" : "order"}</h2><div id="reviewbody"></div><p class="note">${cat ? "Submitting sends an enquiry. It is not a confirmed booking." : h(paymentNote())}</p><div class="actions"><button class="plain" id="edit" type="button">Edit details</button><button class="gold" id="send" type="button">Submit ${cat ? "request" : "order"}</button></div></div></dialog>`,
  );
  const form = $("#checkout"),
    dialog = $("#review");
  const customer = () => {
    const v = Object.fromEntries(new FormData(form));
    for (const k of Object.keys(v)) if (v[k] === "") delete v[k];
    if (cat) {
      v.guests = Number(v.guests);
      localStorage.guests = v.guests || "";
    }
    return v;
  };
  function refresh() {
    const v = customer();
    if (!cat) {
      const times = slots(v.date, s, chosen);
      $("[name=time]").innerHTML = options(times, v.time);
      $("#availability").textContent = !times.length
        ? "No pickup times are available on this date. Try another date."
        : "Pickup from AGAM, " + s.address + (s.hours ? " · " + s.hours : "");
    }
    try {
      $("#summary").innerHTML = summaryRows(calculate(cart, db, { ...v, ...(cat ? {} : {}) }));
    } catch (e) {
      $("#summary").innerHTML = `<p class="note">${h(e.message)}</p>`;
    }
  }
  form.oninput = refresh;
  refresh();
  dialog.querySelector(".close").onclick = $("#edit").onclick = () => dialog.close();
  if ($("#pdf"))
    $("#pdf").onclick = async () => {
      if (!form.reportValidity()) return;
      $("#pdf").disabled = true;
      try {
        await downloadEstimate(sessionStorage[key + "id"], cart, customer());
      } catch (e) {
        toast(e.message);
      }
      $("#pdf").disabled = false;
    };
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const v = customer();
    try {
      const review = calculate(cart, db, v, true);
      const shown = {
        name: v.name,
        mobile: v.phone,
        email: v.email,
        ...(cat
          ? { event: v.event, guests: v.guests, location: v.location, address: v.address + ", " + v.pin }
          : {}),
        [cat ? "eventDate" : "pickup"]: v.date + " at " + v.time + " IST",
      };
      $("#reviewbody").innerHTML =
        Object.entries(shown)
          .filter(([, x]) => x)
          .map(([k, x]) => `<div class="row"><span>${h(label(k))}</span><b>${h(x)}</b></div>`)
          .join("") + summaryRows(review);
      dialog.showModal();
      const id = (sessionStorage[key + "id"] ??= crypto.randomUUID());
      $("#send").onclick = async () => {
        $("#send").disabled = true;
        try {
          const { ref, reference } = await api("submit", { id, cart, customer: v, review });
          track(cat ? "catering_quotation_submitted" : "order_submitted");
          sessionStorage[ref] = JSON.stringify({ kind: cart.kind, reference, review, cart, customer: v });
          localStorage.removeItem(key);
          sessionStorage.removeItem(key + "id");
          location.replace((cat ? "/catering/confirmation/" : "/order-confirmation/") + ref);
        } catch (e) {
          dialog.close();
          toast(e.message);
          $("#send").disabled = false;
        }
      };
    } catch (e) {
      toast(e.message);
    }
  };
  track("begin_checkout");
}
async function downloadEstimate(id, cartData, customerData) {
  const r = await fetch("/api/estimate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, cart: cartData, customer: customerData }),
  });
  if (!r.ok) throw Error((await r.json()).error || "Unable to prepare the PDF.");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(await r.blob());
  a.download = "AGAM-catering-estimate.pdf";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function confirmation() {
  const result = JSON.parse(sessionStorage[slug] || "null");
  const status = cat ? "Pending Review" : "Pending Confirmation";
  shell(
    `<section class="page-hero ${cat ? "maroon" : ""}"><div class="wrap"><span class="eyebrow">${cat ? "Catering enquiry received" : "Order received"}</span><h1>Thank you${result?.customer?.name ? ", " + h(result.customer.name.split(" ")[0]) : ""}.</h1><p>${cat ? "The AGAM catering team will review your menu, date and venue, then prepare a confirmed quotation." : "AGAM will confirm your order before your pickup time. Please wait for confirmation before travelling."}</p></div></section>
  <section class="section tight"><div class="wrap split"><div class="panel">
    <small style="color:var(--maroon)">Your reference</small><h2 style="font-size:var(--t-h3);letter-spacing:.04em">${h(result?.reference || slug)}</h2>
    <div class="row"><span>Status</span><b>${status}</b></div>
    ${result ? `<div class="row"><span>${cat ? "Event" : "Pickup"}</span><b>${h(result.customer.date)} at ${h(result.customer.time)} IST</b></div>${cat ? `<div class="row"><span>Guests</span><b>${result.customer.guests}</b></div>` : ""}` : ""}
    <p class="note">${h(paymentNote())}</p>
    <div class="actions no-print"><button class="green" id="print">Print</button>${cat && result ? '<button class="gold" id="pdf">Download estimate (PDF)</button>' : ""}<a class="link" href="/">Return home</a></div>
  </div>${result ? `<div class="panel"><h3>${cat ? "Estimate" : "Order"}</h3>${summaryRows(result.review)}</div>` : ""}</div></section>`,
  );
  $("#print").onclick = () => print();
  if ($("#pdf"))
    $("#pdf").onclick = () => downloadEstimate(slug, result.cart, result.customer).catch((e) => toast(e.message));
}

// ---------- content pages ----------
function cateringHome() {
  const meals = categories.slice(0, 4);
  shell(
    hero(true) +
      `<section class="section bg-cream"><div class="wrap">
  <div class="section-head"><div><small style="color:var(--maroon)">Catering menus</small><h2>Plan every meal of the day.</h2></div><p>Combine dishes across categories. Each dish has its own serving rules, so your estimate reflects real quantities.</p></div>
  <div class="services" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))">${meals
    .map(
      (k, i) =>
        `<a class="service ${i % 2 ? "maroon" : ""}" style="min-height:380px" href="/catering/${h(k.slug)}"><img src="${h(k.image)}" alt="" loading="lazy"><small>${String(i + 1).padStart(2, "0")}</small><h3 style="font-size:var(--t-h3)">${h(k.name)}</h3><span class="link light">Explore</span></a>`,
    )
    .join("")}</div></div></section>
  <section class="section" id="how"><div class="wrap">
  <div class="section-head"><div><small style="color:var(--maroon)">How it works</small><h2>From menu to confirmed quotation.</h2></div></div>
  <div class="grid">${[
    ["Choose your dishes", "Browse the catering menu and select dishes from breakfast, lunch, snacks and dinner."],
    ["Enter your event", "Add your guest count, date, time and venue. Serving quantities update automatically."],
    ["See your estimate", "Per-guest, per-batch and package prices are calculated instantly. Batches round up to cover every guest."],
    ["Receive your quotation", "The AGAM team reviews your request and issues an approved quotation, with any transport, staff or equipment charges."],
  ]
    .map(([t, d], i) => `<div class="panel"><span class="label" style="color:var(--maroon)">Step ${i + 1}</span><h3 style="font-size:var(--t-h4);margin-top:8px">${t}</h3><p style="color:var(--muted)">${d}</p></div>`)
    .join("")}</div>
  <p class="note" style="margin-top:26px">Batch dishes use a default of ${s.batch || 50} servings per batch unless AGAM sets a different size. Required batches = guest count ÷ batch size, rounded up. Dishes without a listed price are quoted by the team.</p>
  <div class="actions"><a class="btn green" href="/catering/menu">Build your catering menu</a><a class="link" href="/contact">Contact AGAM</a></div>
  </div></section>
  <section class="section bg-cream"><div class="wrap"><div class="section-head"><div><small style="color:var(--maroon)">Completed events</small><h2>Celebrations we've served.</h2></div><a class="link" href="/gallery">Full gallery</a></div>${galleryBlock(6)}</div></section>`,
    { over: true, guideMode: "append" },
  );
  track("catering_page_view");
  platterStage(db.visual)
    .then((stage) => {
      if (!stage) return;
      const box = $(".hero-visual .plate-box");
      stage.attach(box, "lunch");
      stage.api.setView({ tilt: 0.6 });
      stage.api.start();
      addEventListener("resize", () => stage.reframe());
      new IntersectionObserver(([e]) => (e.isIntersecting ? stage.api.start() : stage.api.stop())).observe(box);
    })
    .catch(() => {});
}
function guidePage(extra = "", hero = "") {
  shell(hero + `<div class="bg-cream">${guide}</div>` + extra);
}
function mealPage() {
  const k = categories.find((x) => x.slug === slug);
  const list = k ? foods.filter((f) => f.catering && f.categories.includes(k.id)).slice(0, 12) : [];
  guidePage(
    list.length
      ? `<section class="section tight"><div class="wrap"><div class="section-head"><div><small style="color:var(--maroon)">${h(k.name)}</small><h2>Dishes to consider.</h2></div><a class="btn green" href="/catering/menu?category=${h(k.slug)}">See all and select</a></div><div class="grid">${list.map(card).join("")}</div></div></section>`
      : "",
  );
}
function collectionsPage() {
  shell(
    `<section class="page-hero maroon"><div class="wrap"><span class="eyebrow">Special-day menus</span><h1>Festival &amp; seasonal collections.</h1><p>Pongal specials, festival menus, weekend specials and seasonal selections, published by AGAM for their dates.</p></div></section>
  <section class="section tight"><div class="wrap">${db.collections.length ? `<div class="grid">${db.collections.map(collectionCard).join("")}</div>` : '<p class="empty">No special collections are running right now. Please check back during festivals and weekends.</p>'}</div></section>`,
    { guideMode: "append-no-h1" },
  );
}
function foodPage() {
  const f = foods.find((f) => f.slug === slug);
  if (!f) return notFound();
  const k = categories.filter((x) => f.categories.includes(x.id));
  const images = [f.image, ...(f.images || [])].filter(Boolean);
  shell(
    `<section class="page-hero"><div class="wrap split" style="align-items:center">
    <div><span class="eyebrow">${h(k.map((x) => x.name).join(" · "))}</span><h1>${h(f.name)}</h1><p>${h(describe(f, f.groupName || ""))}</p>
    <div class="actions">${cta(f)}</div>${f.labels ? `<p><b>${h(f.labels)}</b></p>` : ""}</div>
    <div class="service dish-detail">${dishMedia(f, f.name, "maroon")}</div>
  </div></section>
  <section class="section tight"><div class="wrap split"><div class="panel">
    <div class="row"><span>Takeaway price</span>${f.enabled && f.takeaway > 0 ? `<b>${money(f.takeaway)}</b>` : "<b>Not yet available for takeaway</b>"}</div>
    <div class="row"><span>Availability</span><b>${f.available ? "Available" : "Currently unavailable"}</b></div>
    ${f.prepMinutes ? `<div class="row"><span>Preparation time</span><b>${f.prepMinutes} min</b></div>` : ""}
    ${f.catering ? `<div class="row"><span>Catering</span><b>${f.price != null ? money(f.price) + " " + ({ person: "per guest", batch: "per batch", package: "package" }[f.model] || "") : "Quoted by the team"}</b></div>` : ""}
    ${f.preparation ? `<p class="note">${h(f.preparation)}</p>` : ""}
    <div class="actions">${k.map((x) => `<a class="link" href="/menu/${h(x.slug)}">More ${h(x.name)}</a>`).join("")}</div>
  </div><div class="gallery" style="columns:2 160px">${images.slice(1).map((i) => `<figure><button aria-label="Enlarge"><img src="${h(i)}" alt="${h(f.alt || f.name)}" loading="lazy"></button></figure>`).join("")}</div></div></section>`,
    { guideMode: "append-no-h1" },
  );
  track("view_item");
}
function notFound() {
  shell(`<section class="page-hero"><div class="wrap"><span class="eyebrow">404</span><h1>Page not found.</h1><a class="btn gold" href="/">Return home</a></div></section>`);
}

async function start() {
  if (path.startsWith("/admin")) return (await import("./admin.js")).admin();
  db = $("#catalog-data") ? JSON.parse($("#catalog-data").textContent) : await api("catalog");
  ({ settings: s, content: c, foods, categories } = db);
  db.visual ??= {};
  main.addEventListener("click", (e) => {
    const url = e.target.closest("a")?.getAttribute("href");
    if (url && [s.maps, s.businessProfile, s.mapLink, "/contact"].includes(url)) track("contact_click");
  });
  if (path === "/") return home();
  if (path === "/catering") return cateringHome();
  if (["/catering/breakfast", "/catering/lunch", "/catering/snacks", "/catering/dinner"].includes(path)) return mealPage();
  if (path === "/takeaway") return guidePage();
  if (path === "/special-collections") return collectionsPage();
  if (path === "/our-story")
    return shell(
      `<section class="page-hero"><div class="wrap"><span class="eyebrow">Our story</span><h1>${h(c.storyTitle)}</h1></div></section><section class="section bg-cream"><div class="wrap split" style="align-items:center"><div><p class="quote">${h(c.story)}</p><span class="ornament"></span><div class="actions"><a class="btn green" href="/order-food">Order food</a><a class="btn" href="/catering">Explore catering</a></div></div><div class="service" style="min-height:440px"><img src="${h(c.takeawayImage)}" alt="Traditional South Indian breakfast at AGAM" loading="lazy"></div></div></section>`,
      { guideMode: "append-no-h1" },
    );
  if (path === "/contact")
    return shell(
      `<section class="page-hero"><div class="wrap"><span class="eyebrow">Contact</span><h1>Visit or contact AGAM.</h1><p>Takeaway pickup and catering enquiries in Perumbakkam, Chennai.</p></div></section><section class="section tight"><div class="wrap split"><div class="panel">${contact()}</div><div class="panel"><h3>Catering enquiries</h3><p>The quickest way to plan an event is to build your menu online. You will receive a reference and an automated estimate.</p><a class="btn gold" href="/catering/menu">Build a catering menu</a></div></div></section>`,
      { guideMode: "append-no-h1" },
    );
  if (path === "/gallery")
    return shell(
      `<section class="page-hero maroon"><div class="wrap"><span class="eyebrow">Gallery</span><h1>Celebrations we've served.</h1></div></section><section class="section tight"><div class="wrap">${galleryBlock()}</div></section>`,
      { guideMode: "append-no-h1" },
    );
  if (path === "/order-food" || path === "/catering/menu" || path.startsWith("/menu/")) return listing();
  if (path.startsWith("/food/")) return foodPage();
  if (path === "/cart") return cartPage();
  if (path === "/checkout" || path === "/catering/request") return checkout();
  if (path.includes("confirmation/")) return confirmation();
  notFound();
}
start().catch((e) => {
  console.error(e);
  main.innerHTML = `<section class="page-hero"><div class="wrap"><h1>Unable to load.</h1><p>${h(e.message)}</p><a class="btn gold" href="${h(location.href)}">Retry</a></div></section>`;
});
