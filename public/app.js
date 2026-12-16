import { illustration } from "./food-photos.js";
import { journey, animateJourney } from "./story.js";
import {
  main,
  $,
  h,
  label,
  link,
  img,
  input,
  select,
  options,
  grid,
  section,
  entries,
  toast,
  api,
} from "./ui.js";
import { money, calculate, slots, today, types } from "./model.js";
const path = location.pathname,
  params = new URLSearchParams(location.search),
  slug = path.split("/").pop();
const cat = path.startsWith("/catering"),
  menu = cat ? "/catering/menu" : "/order-food",
  basket = cat ? "/catering/request" : "/cart",
  key = cat ? "eventCart" : "cart";
const cart = JSON.parse(localStorage[key] || "null") || {
  kind: cat ? "catering" : "takeaway",
  items: {},
};
const save = () => (localStorage[key] = JSON.stringify(cart));
const count = (c) => Object.values(c.items).reduce((n, v) => n + v, 0);
const foodCount = () => count(JSON.parse(localStorage.cart || '{"items":{}}'));
const mode = params.get("mode");
if (!cat && ["takeaway", "delivery"].includes(mode) && mode !== cart.kind) {
  if (
    !count(cart) ||
    confirm("Switch to " + mode + " and clear your current cart?")
  ) {
    cart.kind = mode;
    cart.items = {};
    save();
  } else history.replaceState(null, "", path);
}
let db, s, c, foods, categories;
const icons = {
  search: "M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  bag: "M4 7h16l1 15H3L4 7M8 10V6a4 4 0 0 1 8 0v4",
  menu: "M2 6h20M2 12h20M2 18h20",
};
const icon = (k) =>
  `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="${icons[k]}"/></svg>`;
const guide = $("#guide")?.innerHTML || "";
function track(event) {
  (window.dataLayer ??= []).push({ event });
}
function shell(body) {
  if (path === "/" || path === "/catering")
    body += guide.replace("<h1>", "<h2>").replace("</h1>", "</h2>");
  else if (
    guide &&
    path !== "/cart" &&
    path !== "/checkout" &&
    path !== "/catering/request"
  ) {
    if (
      path.startsWith("/menu/") ||
      path === "/order-food" ||
      path === "/catering/menu" ||
      path.startsWith("/food/")
    )
      body =
        body
          .replace("<h2>", "<h1 class=listing-title>")
          .replace("</h2>", "</h1>") + guide.replace(/<h1>.*?<\/h1>/, "");
    else body = guide + body;
  }

  if (
    db.readOnly &&
    (path === "/order-food" ||
      path.startsWith("/menu/") ||
      path.startsWith("/food/") ||
      path.startsWith("/catering") ||
      path === "/takeaway" ||
      path === "/delivery")
  )
    body =
      '<div role="status" class="service-notice">Browse the menu below. Online orders and catering requests are temporarily unavailable.</div>' +
      body;
  main.innerHTML = `<header class="${path === "/" ? "home" : ""}"><a href="/" class="logo"><img src="/assets/logo.png" alt="AGAM Taste of Home"></a><nav>${Object.entries(
    {
      "/": "Home",
      "/order-food": "Order Food",
      "/catering": "Catering",
      "/our-story": "Our Story",
      "/gallery": "Gallery",
      "/contact": "Contact",
    },
  )
    .map(([p, n]) => link(p, n, p === path ? "current" : ""))
    .join(
      "",
    )}</nav><div class="tools"><a aria-label="Search" href="/order-food?search=1">${icon("search")}</a><a href="/cart" aria-label="Food cart, ${foodCount()} items">${icon("bag")}<b id="count">${foodCount()}</b></a><button aria-label="Menu" id="toggle">${icon("menu")}</button></div></header>${body}<footer><div class="footgrid"><div><a class="logo" href="/"><img src="/assets/logo.png" alt="AGAM Taste of Home"></a><p>${h(c.story)}</p></div><div><h3>Our kitchen</h3>${["takeaway", "delivery", "catering", "special-collections", "gallery", "contact"].map((k) => link("/" + k, label(k), "")).join("")}</div><div><h3>Find AGAM</h3>${contact()}</div></div><p>© ${h(s.copyright)}</p><button id="replay">Replay intro</button></footer>`;
  const drawer = (open) => {
    $("nav").classList.toggle("open", open);
    $("#toggle").setAttribute("aria-expanded", open);
    document.body.classList.toggle("drawer", open);
  };
  drawer(false);
  $("#toggle").onclick = () => drawer(!$("nav").classList.contains("open"));
  $("nav").onclick = () => drawer(false);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") drawer(false);
  });
  matchMedia("(max-width:1050px)").addEventListener("change", () =>
    drawer(false),
  );
  if (document.querySelector(".gallery-open")) {
    const light = document.createElement("dialog");
    light.className = "lightbox";
    main.append(light);
    main.addEventListener("click", (e) => {
      const photo = e.target.closest(".gallery-open")?.querySelector("img");
      if (photo) {
        light.innerHTML = "<button>Close ×</button>";
        light.append(photo.cloneNode());
        light.querySelector("button").onclick = () => light.close();
        light.showModal();
      }
    });
  }

  const plate = $(".hero:not(.feast) .plate img");
  const scroll = () => {
    $("header").classList.toggle("solid", scrollY > 40);
    if (
      plate &&
      matchMedia(
        "(min-width:1051px) and (prefers-reduced-motion:no-preference)",
      ).matches
    )
      plate.style.transform =
        "translateY(" + Math.min(scrollY * 0.03, 14) + "px)";
  };
  scroll();
  addEventListener("scroll", scroll, { passive: true });
  const observer = new IntersectionObserver((es) =>
    es.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add("visible");
        observer.unobserve(e.target);
      }
    }),
  );
  document.querySelectorAll("section,article").forEach((el) => {
    el.classList.add("reveal");
    observer.observe(el);
  });
}
function contact() {
  return `<p>${[s.address, s.phone, s.hours].filter(Boolean).map(h).join(" · ")}</p><div class="actions">${[
    "mapLink",
    "businessProfile",
    "maps",
    "instagram",
    "facebook",
  ]
    .filter((k) => s[k])
    .map((k) =>
      link(
        s[k],
        k === "mapLink"
          ? "Google Maps"
          : k === "businessProfile"
            ? "Google Business Profile"
            : k === "maps"
              ? "Find us on Google"
              : label(k),
        "",
      ),
    )
    .join("")}</div>`;
}
function hero(event = false) {
  const feast = !event && c.hero === "/assets/agam-food-celebration-thali.webp";
  const title = event ? c.cateringTitle : c.headline;
  return `<div class="hero ${event ? "maroon" : feast ? "feast" : ""}"><div class="copy"><small>Perumbakkam &nbsp; · &nbsp; Chennai</small><h1>${h(title).replace("Taste of Home.", "<em>Taste of Home.</em>")}</h1><p>${h(event ? c.cateringText : c.subtitle)}</p><div class="actions">${event ? link("/catering/menu", "Browse menu →", "btn gold") : link("/order-food", c.orderButton + "  →", "btn gold") + link("/catering", c.cateringButton, "btn outline")}</div></div><div class="plate feast-frame"><img fetchpriority="high" src="${h(feast ? "/assets/agam-food-feast.webp" : (event ? c.banner : c.hero) || "/assets/agam-south-indian-lunch-thali.webp")}" alt="${h(db.seo[path]?.alt || (event ? "Dosa with chutneys" : "South Indian lunch thali with rice and accompaniments"))}"><i>✦</i></div></div>`;
}
function tile(src, title, text, url) {
  return `<a href="${h(url)}" class="tile">${img(src, title)}<div><h3>${h(title)} ↗</h3>${h(text)}</div></a>`;
}
function gallery() {
  return section(
    "Celebrations at AGAM",
    db.events.length
      ? grid(
          db.events.map(
            (e) =>
              `<article>${e.images?.map((i) => `<button class="gallery-open">${img(i, e.title)}</button>`).join("") || ""}<h3>${h(e.title)}</h3>${h(e.category)} · ${h(e.date)} ${e.guests ? e.guests + " guests" : ""}<p>${h(e.description)}</p></article>`,
          ),
        )
      : "<p>Event photographs will appear here when published.</p>",
    "warm",
  );
}
const story = () => section(c.storyTitle, "<p>" + h(c.story) + "</p>", "story");
function home() {
  const featured = foods.filter(
    (f) => f.enabled && f.featured && f[cart.kind] > 0,
  );
  return (
    hero() +
    journey(db, cart.kind) +
    section(
      "How would you like to enjoy AGAM?",
      grid(
        ["takeaway", "delivery", "catering"].map((k) =>
          tile(c[k + "Image"], label(k), c[k + "Text"], "/" + k),
        ),
      ),
      "warm",
    ) +
    section(
      "Explore our kitchen",
      grid(
        categories
          .filter((k) => k.featured)
          .map((k) => tile(k.image, k.name, "", "/menu/" + k.slug)),
      ),
    ) +
    (featured.length
      ? section("Signature dishes", grid(featured.map(card)), "warm")
      : "") +
    section(
      c.cateringTitle,
      img(db.events[0]?.images?.[0] || c.banner, "Catering", "banner") +
        link("/catering", "Explore Catering →", "btn gold"),
      "maroon",
    ) +
    (db.collections.length
      ? section(
          "Special collections",
          grid(
            db.collections.map((k) =>
              tile(
                k.image,
                k.title,
                k.description,
                "/order-food?collection=" + k.id,
              ),
            ),
          ),
          "warm",
        )
      : "") +
    (db.events.length ? gallery() : "") +
    story()
  );
}
const available = (f) =>
  f.available && (cat ? f.catering : f.enabled && f[cart.kind] > 0);
function card(f) {
  const category = categories.find((k) => f.categories.includes(k.id)),
    price = cat ? f.price : f[cart.kind];
  return `<article>${img(f.image || illustration(f.slug) || category?.image, db.seo["/food/" + f.slug]?.alt || (f.image ? f.name : "Illustration of " + f.name))}<small>${(cat ? f.highlight : f.featured) ? "★ Featured · " : ""}${h(category?.name)}</small><h3>${cat ? h(f.name) : link("/food/" + f.slug, f.name, "")}</h3><p>${h(f.description || f.groupName)} ${h(f.labels)}</p>
 ${cat ? `<p>${h(f.style)} · ${f.minGuests || 1}–${f.maxGuests || "open"} guests · ${f.model === "batch" ? "Batch of " + (f.batch || s.batch) : "Increment " + (f.increment || 1)}</p>` : ""}
 <div class="row"><b>${price == null && !cat ? "Price pending" : money(price) + (cat && price != null ? " / " + f.model : "")}</b>
 ${available(f) ? `<button data-add="${f.id}">${cat && cart.items[f.id] ? "Remove" : "Add +"}</button>` : "Unavailable"}</div>${!cat && f.catering ? link("/catering/menu?q=" + encodeURIComponent(f.name), "Select for catering →", "minor") : ""}</article>`;
}
function listing() {
  const selected = categories.find(
    (k) => k.slug === (params.get("category") || slug),
  );
  const collection = db.collections.find(
    (k) => k.id === params.get("collection"),
  );
  shell(
    section(
      collection?.title ||
        selected?.name ||
        (cat ? "Build your catering menu" : "Order food"),
      `
 <div class="actions">${cat ? link("/catering/request", "View selection (" + count(cart) + ")") : ["takeaway", "delivery"].map((k) => link("/order-food?mode=" + k, label(k), k === cart.kind ? "btn" : "btn light")).join("") + link("/catering/menu", "Catering →", "minor")}</div>
 <div class="filters">${input("search", "search", "Search dishes or categories", params.get("q") || "", 'id="search"')}<label>Category<select id="category"><option value="">All categories</option>${categories.map((k) => `<option value="${k.id}" ${k === selected ? "selected" : ""}>${h(k.name)}</option>`).join("")}</select></label>${select("sort", ["Featured", "Price ↑", "Price ↓"], "Featured")}<label><input type="checkbox" id="only"> Available only</label><button id="clear">Clear</button></div>
 <p>${cat ? "Unpriced selections require team review." : "Only priced and enabled dishes can be ordered. You can also enquire about catering."} Menu images include AI-generated illustrations. Actual presentation may vary.</p>
 <div id="results"></div><div class="dock"><a href="${basket}" id="basket"></a></div>`,
      "warm",
    ),
  );
  let limit = 12;
  $("#search").addEventListener("change", () => track("food_search"));
  function draw() {
    const query = $("#search").value.trim().toLowerCase(),
      category = $("#category").value,
      sort = $("[name=sort]").value;
    const price = (f) => (cat ? f.price : f[cart.kind]);
    const matches = foods.filter(
      (f) =>
        (!cat || f.catering) &&
        (!collection || collection.items?.includes(f.id)) &&
        (!category || f.categories.includes(category)) &&
        (!$("#only").checked || available(f)) &&
        [
          f.name,
          f.groupName,
          ...categories
            .filter((k) => f.categories.includes(k.id))
            .map((k) => k.name),
        ]
          .join(" ")
          .toLowerCase()
          .includes(query),
    );
    matches.sort((a, b) =>
      sort === "Featured"
        ? Number(!!available(b)) - Number(!!available(a)) ||
          Number(!!(cat ? b.highlight : b.featured)) -
            Number(!!(cat ? a.highlight : a.featured))
        : price(a) == null
          ? 1
          : price(b) == null
            ? -1
            : (price(a) - price(b)) * (sort === "Price ↑" ? 1 : -1),
    );
    $("#results").innerHTML = matches.length
      ? grid(matches.slice(0, limit).map(card)) +
        (matches.length > limit
          ? '<button id="more">Show more dishes</button>'
          : "")
      : "<p>No dishes match your search.</p>";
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
    draw();
  };
  if (params.has("search")) $("#search").focus();
  draw();
  badge();
}
function badge() {
  $("#count").textContent = foodCount();
  $("#count").parentElement.setAttribute(
    "aria-label",
    "Food cart, " + foodCount() + " items",
  );
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    $("#count").animate(
      [{ transform: "scale(1.5)" }, { transform: "scale(1)" }],
      { duration: 260 },
    );
  if ($("#basket"))
    $("#basket").textContent =
      (cat ? "Review selection" : "View cart") + " · " + count(cart) + " →";
}
main.addEventListener("click", (e) => {
  const id = e.target.dataset.add;
  if (!id) return;
  if (cat && cart.items[id]) {
    delete cart.items[id];
    e.target.textContent = "Add +";
    toast("Removed");
  } else {
    cart.items[id] = Math.min(100, (cart.items[id] || 0) + 1);
    if (cat) e.target.textContent = "Remove";
    track(cat ? "catering_menu_selection" : "add_to_cart");
    toast(cat ? "Added to selection" : "Added to cart");
  }
  save();
  badge();
});
function totals(v) {
  return (
    entries(
      Object.fromEntries(
        v.lines.map((l) => [
          l.name + " × " + l.units + (cat ? " · serves " + l.capacity : ""),
          money(l.total),
        ]),
      ),
    ) +
    entries({
      subtotal: money(v.subtotal),
      ...Object.fromEntries(
        Object.entries(v.extras)
          .filter(([k, n]) => n || k === "delivery")
          .map(([k, n]) => [k, n == null ? "Enter supported PIN" : money(n)]),
      ),
      tax: money(v.tax),
      estimatedTotal: v.total == null ? "Requires review" : money(v.total),
    })
  );
}
function checkout() {
  if (db.readOnly)
    return shell(
      section("Online requests are paused", link(menu, "Browse menu")),
    );
  const isCart = path === "/cart",
    ship = cart.kind === "delivery",
    chosen = foods.filter((f) => cart.items[f.id]);
  const rows = Object.entries(cart.items)
    .map(
      ([id, n]) =>
        `<div class="row"><b>${h(foods.find((f) => f.id === id)?.name || "Unavailable")}</b><div>${cat ? "" : `<button data-change="-1" data-id="${id}">−</button> ${n} <button data-change="1" data-id="${id}">+</button>`} <button data-change="0" data-id="${id}">Remove</button></div></div>`,
    )
    .join("");
  if (!rows)
    return shell(section("Your selection is empty", link(menu, "Browse menu")));
  const pin = input(
    "pin",
    "text",
    "PIN code",
    "",
    'required pattern="[1-9][0-9]{5}" inputmode="numeric"',
  );
  shell(
    section(
      label(cart.kind) + (isCart ? " cart" : " request"),
      `<div class="split"><div>${rows}${link(menu, "+ Browse menu", "minor")}${isCart ? "" : '<div id="summary"></div>'}</div>
 ${
   isCart
     ? "<div>" +
       (ship ? pin : "") +
       '<div id="summary"></div>' +
       link("/checkout", "Continue to checkout") +
       "</div>"
     : `<form id="checkout">
 ${input("name") + input("phone", "tel", "Mobile number (10 digits)", "", 'required pattern="[6-9][0-9]{9}"') + input("email", "email", "Email (optional)", "", "")}
 ${cat ? select("event", types) + input("guests", "number", "Guests", localStorage.guests || 50, 'min="1" max="100000" required') + input("location") : ""}
 ${ship || cat ? input("address", "text", "Full address") + pin + input("notes", "text", cat ? "Notes (optional)" : "Delivery instructions (optional)", "", "") : ""}
 ${cat ? input("requirements", "text", "Additional requirements (optional)", "", "") : ""}
 ${input("date", "date", cat ? "Event date" : ship ? "Delivery date" : "Pickup date", today(), 'required min="' + today() + '"')}
 ${cat ? input("time", "time", "Event start time") : select("time", [], "", "Available times (IST)")}
 <p id="availability"></p><p>${cat ? "Your estimated quotation is subject to confirmation by the AGAM catering team." : "Payment arrangements will be confirmed directly by AGAM."}</p>
 <button>Review request</button></form>`
 }</div><dialog><h3>Review your request</h3><div id="review"></div><div class="actions"><button id="edit">Edit</button><button id="send">Submit request</button></div></dialog>`,
      "warm",
    ),
  );
  document.querySelectorAll("[data-change]").forEach(
    (el) =>
      (el.onclick = () => {
        const { change, id } = el.dataset;
        if (+change && cart.items[id] + Number(change) > 0)
          cart.items[id] = Math.min(100, cart.items[id] + Number(change));
        else delete cart.items[id];
        save();
        location.reload();
      }),
  );
  const form = $("#checkout");
  function refresh() {
    const customer = form
      ? Object.fromEntries(new FormData(form))
      : { pin: $("[name=pin]")?.value };
    if (cat) {
      customer.guests = Number(customer.guests);
      localStorage.guests = customer.guests;
    }
    if (form && !cat) {
      const area = ship && db.areas.find((a) => a.pin === customer.pin);
      const times = ship && !area ? [] : slots(customer.date, s, chosen, area);
      $("[name=time]").innerHTML = options(times, customer.time);
      $("#availability").textContent =
        ship && !area
          ? "Enter a supported delivery PIN."
          : !times.length
            ? "No slots available. Try another date."
            : area
              ? area.location +
                " · " +
                area.minutes +
                " min travel · Minimum " +
                money(area.minimum)
              : s.address;
    }
    try {
      $("#summary").innerHTML = totals(calculate(cart, db, customer));
    } catch (e) {
      $("#summary").textContent = e.message;
    }
  }
  $(".split").oninput = refresh;
  refresh();
  if (!form) return;
  const dialog = $("dialog");
  $("#edit").onclick = () => dialog.close();
  form.onsubmit = (e) => {
    e.preventDefault();
    const customer = Object.fromEntries(new FormData(form));
    if (cat) customer.guests = Number(customer.guests);
    try {
      const review = calculate(cart, db, customer, true);
      $("#review").innerHTML = entries(customer) + totals(review);
      dialog.showModal();
      const id = (sessionStorage[key + "id"] ??= crypto.randomUUID());
      $("#send").onclick = async () => {
        $("#send").disabled = true;
        try {
          const { ref } = await api("submit", { id, cart, customer, review });
          track(cat ? "catering_quotation_submitted" : "order_submitted");
          localStorage.removeItem(key);
          sessionStorage.removeItem(key + "id");
          sessionStorage[ref] = JSON.stringify({
            kind: cart.kind,
            total: review.total,
          });
          location.replace(
            (cat ? "/catering/confirmation/" : "/order-confirmation/") + ref,
          );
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
}
async function start() {
  if (path.startsWith("/admin")) return (await import("./admin.js")).admin();
  db = $("#catalog-data")
    ? JSON.parse($("#catalog-data").textContent)
    : await api("catalog");
  ({ settings: s, content: c, foods, categories } = db);
  if (path.startsWith("/food/")) track("view_item");
  if (path === "/checkout") track("begin_checkout");
  if (path === "/catering") track("catering_page_view");
  main.addEventListener("click", (e) => {
    const url = e.target.closest("a")?.getAttribute("href");
    if (url && [s.maps, s.businessProfile, s.mapLink, "/contact"].includes(url))
      track("contact_click");
  });
  if (
    [
      "/takeaway",
      "/delivery",
      "/special-collections",
      "/catering/breakfast",
      "/catering/lunch",
      "/catering/snacks",
      "/catering/dinner",
    ].includes(path)
  )
    return shell("");

  if (path === "/") {
    shell(home());
    animateJourney();
    return;
  }
  if (path === "/catering")
    return shell(
      hero(true) +
        section(
          "How it works",
          grid(
            [
              "1 · Choose your dishes",
              "2 · Tell us about your event",
              "3 · Review your estimate and request confirmation",
            ].map((t) => "<article><h3>" + t + "</h3></article>"),
          ),
        ) +
        gallery(),
    );
  if (path === "/our-story") return shell(story());
  if (path === "/contact")
    return shell(section("Location and contact details", contact()));
  if (path === "/gallery") return shell(gallery());
  if (
    path === "/order-food" ||
    path === "/catering/menu" ||
    path.startsWith("/menu/")
  )
    return listing();
  if (path.startsWith("/food/")) {
    const food = foods.find((f) => f.slug === slug);
    if (food) {
      return shell(
        section(food.name, grid([card(food)]) + link("/cart", "View cart")),
      );
    }
  }
  if (["/cart", "/checkout", "/catering/request"].includes(path))
    return checkout();
  if (path.includes("confirmation/")) {
    const result = JSON.parse(sessionStorage[slug] || "null");
    return shell(
      section(
        result ? "Request received" : "Request reference",
        "<p>" +
          h(slug) +
          "</p>" +
          (result
            ? entries({
                type: result.kind,
                status: cat ? "Pending review" : "Pending confirmation",
                estimate: money(result.total),
              })
            : "") +
          link("/", "Return home"),
      ),
    );
  }
  shell(section("Page not found", link("/", "Return home")));
}
start().catch(
  (e) =>
    (main.innerHTML = section(
      "Unable to load",
      h(e.message) + " " + link(location.href, "Retry"),
    )),
);
