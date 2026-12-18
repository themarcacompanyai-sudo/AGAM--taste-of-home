import { pages, faq } from "./pages.js";
import { main, $, h, label, toast, api } from "./ui.js";
import {
  fields,
  states,
  money,
  today,
  can,
  roles,
  tablePermission,
  revisionTotal,
  feeLabels,
  calculate,
} from "./model.js";

const css = document.createElement("link");
css.rel = "stylesheet";
css.href = "/admin.css?v=1";
document.head.append(css);

const sections = [
  ["Business", [
    ["", "Overview", "overview"],
    ["orders", "Takeaway orders", "orders"],
    ["catering-requests", "Catering enquiries", "catering"],
    ["customers", "Customers", ["orders", "catering"]],
    ["reports", "Reports & exports", "reports"],
  ]],
  ["Menu", [
    ["food", "Food", "menu"],
    ["categories", "Menus & categories", "menu"],
    ["catering-menu", "Catering pricing", "pricing"],
    ["special-collections", "Special-day menus", "content"],
  ]],
  ["Website", [
    ["content", "Homepage content", "content"],
    ["visual", "3D & animation", "content"],
    ["gallery", "Completed events", "content"],
    ["seo", "SEO", "seo"],
    ["faq", "FAQs", "content"],
  ]],
  ["Administration", [
    ["settings", "Business settings", "settings"],
    ["staff", "Staff & permissions", "staff"],
    ["activity", "Activity log", "audit"],
  ]],
];
const tables = {
  food: "foods",
  categories: "categories",
  "catering-menu": "pricing",
  gallery: "events",
  "special-collections": "collections",
  content: "content",
  visual: "visual",
  settings: "settings",
  faq: "faq",
};
let page = location.pathname.split("/")[2] || "";
if (page === "quotations") page = "catering-requests";
if (page === "areas") page = "";
let db, me;
const allowed = (perm) => [].concat(perm).some((p) => can(me, p));
const decimal = (n) =>
  n == null ? "" : Math.floor(n / 100) + "." + String(n % 100).padStart(2, "0");
function paise(v) {
  if (v == null || v === "") return null;
  v = String(v).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(v)) throw Error("Use rupees with up to two decimal places.");
  const [a, b = ""] = v.split(".");
  return Number(a + b.padEnd(2, "0"));
}
const when = (d) =>
  new Date(Date.parse(d) + 19800000).toISOString().slice(0, 16).replace("T", " ");
const day = (d) => when(d).slice(0, 10);
const esc = h;
const pill = (s) =>
  `<span class="pill s-${esc(String(s).toLowerCase().replace(/[^a-z]+/g, "-"))}">${esc(s)}</span>`;
const empty = (t) => `<div class="a-empty">${esc(t)}</div>`;

// ---------- boot ----------
export async function admin() {
  try {
    db = await api("admin");
  } catch (e) {
    if (e.status !== 401) throw e;
    return login();
  }
  me = db.me;
  const visible = sections
    .map(([t, items]) => [t, items.filter(([, , p]) => allowed(p))])
    .filter(([, items]) => items.length);
  const pages = visible.flatMap(([, i]) => i.map(([k]) => k));
  if (!pages.includes(page)) page = pages[0] ?? "";
  main.innerHTML = `<div class="a-shell">
  <aside class="a-side" id="aside">
    <a class="a-brand" href="/admin"><img src="/assets/agam-logo-final.png" alt="AGAM Taste of Home" width="1000" height="461"></a>
    <nav>${visible
      .map(
        ([t, items]) =>
          `<p class="a-group">${t}</p>${items.map(([k, n]) => `<a href="/admin/${k}" ${k === page ? 'aria-current="page"' : ""}>${n}</a>`).join("")}`,
      )
      .join("")}</nav>
    <div class="a-me"><b>${esc(me.name)}</b><span>${esc(me.roleName)}</span><a href="/" target="_blank" rel="noopener">View website ↗</a><button id="logout" class="a-btn ghost">Sign out</button></div>
  </aside>
  <div class="a-main">
    <header class="a-top"><button id="adminMenu" class="a-btn ghost" aria-controls="aside" aria-expanded="false">☰ Menu</button><h1>${esc(visible.flatMap(([, i]) => i).find(([k]) => k === page)?.[1] || "Overview")}</h1><span class="a-role">${esc(me.email)}</span></header>
    <div id="workspace" class="a-work"></div>
  </div></div>`;
  $("#adminMenu").onclick = (e) =>
    e.currentTarget.setAttribute("aria-expanded", $("#aside").classList.toggle("open"));
  $("#logout").onclick = async () => {
    await api("logout", {});
    location.href = "/admin";
  };
  addEventListener("hashchange", route);
  route();
}
function login() {
  main.innerHTML = `<div class="a-login"><form class="a-card" id="login">
    <img src="/assets/agam-logo-final.png" alt="AGAM Taste of Home" width="1000" height="461">
    <h1>Staff sign in</h1><p>Use the email and password your AGAM owner set up for you.</p>
    <label>Email<input name="email" type="email" required autocomplete="username"></label>
    <label>Password<input name="password" type="password" required autocomplete="current-password"></label>
    <button class="a-btn" type="submit">Sign in</button></form></div>`;
  $("#login").onsubmit = async (e) => {
    e.preventDefault();
    const b = e.target.querySelector("button");
    b.disabled = true;
    try {
      await api("login", Object.fromEntries(new FormData(e.target)));
      location.reload();
    } catch (err) {
      toast(err.message);
      b.disabled = false;
    }
  };
}
async function reload(message = "Saved") {
  db = await api("admin");
  me = db.me;
  toast(message);
  route();
}
function route() {
  const root = $("#workspace");
  const hash = decodeURIComponent(location.hash.slice(1));
  scrollTo(0, 0);
  if (page === "") return overview(root);
  if (page === "orders") return queue(root, false, hash);
  if (page === "catering-requests") return queue(root, true, hash);
  if (page === "customers") return customers(root);
  if (page === "reports") return reports(root);
  if (page === "seo") return seoEditor(root);
  if (page === "staff") return staff(root, hash);
  if (page === "activity") return activity(root);
  const table = tables[page];
  if (["content", "settings", "faq", "visual"].includes(table)) return editor(root, table, db[table] || {});
  if (table) return hash ? editor(root, table, hash === "new" ? {} : find(table, hash)) : list(root, table);
}
const find = (table, id) =>
  (table === "pricing" ? db.foods : db[table]).find((r) => r.id === id) || {};

// ---------- charts (single series, brand hue, hover titles, table alongside) ----------
function columns(points, { height = 180, fmt = (v) => v } = {}) {
  if (!points.length) return empty("No records in this period.");
  const max = Math.max(...points.map((p) => p[1]), 1),
    w = 100 / points.length;
  return `<figure class="a-chart"><svg viewBox="0 0 100 ${height / 4}" preserveAspectRatio="none" role="img" aria-label="Column chart">
  ${[0.5, 1].map((t) => `<line x1="0" x2="100" y1="${(height / 4) * (1 - t)}" y2="${(height / 4) * (1 - t)}" class="grid"/>`).join("")}
  ${points
    .map(([k, v], i) => {
      const bh = (v / max) * (height / 4 - 2);
      return `<g class="bar"><rect x="${i * w + w * 0.16}" y="${height / 4 - bh}" width="${w * 0.68}" height="${Math.max(bh, 0.4)}" rx="0.6"/><rect class="hit" x="${i * w}" y="0" width="${w}" height="${height / 4}"><title>${esc(k)}: ${esc(fmt(v))}</title></rect></g>`;
    })
    .join("")}</svg>
  <figcaption><span>${esc(points[0][0])}</span><span>Peak ${esc(fmt(max))}</span><span>${esc(points.at(-1)[0])}</span></figcaption></figure>`;
}
function bars(points, fmt = (v) => v) {
  if (!points.length) return empty("No records in this period.");
  const max = Math.max(...points.map((p) => p[1]), 1);
  return `<table class="a-bars">${points
    .map(
      ([k, v]) =>
        `<tr title="${esc(k)}: ${esc(fmt(v))}"><th>${esc(k)}</th><td><i style="width:${Math.max(2, (v / max) * 100)}%"></i></td><td class="num">${esc(fmt(v))}</td></tr>`,
    )
    .join("")}</table>`;
}

// ---------- overview ----------
function period(root, draw) {
  const bar = document.createElement("div");
  bar.className = "a-filters";
  bar.innerHTML = `<div class="a-seg">${[["7", "7 days"], ["30", "30 days"], ["90", "90 days"], ["all", "All time"]]
    .map(([v, t]) => `<button data-range="${v}" class="${v === "30" ? "on" : ""}">${t}</button>`)
    .join("")}</div><label>From<input type="date" name="from"></label><label>To<input type="date" name="to"></label>`;
  root.prepend(bar);
  const set = (n) => {
    bar.querySelectorAll("[data-range]").forEach((b) => b.classList.toggle("on", b.dataset.range === n));
    bar.querySelector("[name=to]").value = n === "all" ? "" : today();
    bar.querySelector("[name=from]").value =
      n === "all" ? "" : new Date(Date.now() + 19800000 - (Number(n) - 1) * 864e5).toISOString().slice(0, 10);
    run();
  };
  const run = () => {
    const from = bar.querySelector("[name=from]").value,
      to = bar.querySelector("[name=to]").value;
    draw(db.requests.filter((r) => (!from || day(r.created) >= from) && (!to || day(r.created) <= to)), from, to);
  };
  bar.querySelectorAll("[data-range]").forEach((b) => (b.onclick = () => set(b.dataset.range)));
  bar.oninput = () => {
    bar.querySelectorAll("[data-range]").forEach((b) => b.classList.remove("on"));
    run();
  };
  set("30");
}
function dailySeries(list, from, to) {
  const counts = new Map();
  for (const r of list) counts.set(day(r.created), (counts.get(day(r.created)) || 0) + 1);
  const start = from || [...counts.keys()].sort()[0] || today(),
    end = to || today(),
    out = [];
  for (let d = new Date(start + "T00:00:00Z"); d.toISOString().slice(0, 10) <= end && out.length < 400; d.setUTCDate(d.getUTCDate() + 1))
    out.push([d.toISOString().slice(0, 10), counts.get(d.toISOString().slice(0, 10)) || 0]);
  return out;
}
function popular(list) {
  const m = new Map();
  for (const r of list) for (const l of r.lines) m.set(l.name, (m.get(l.name) || 0) + (r.kind === "catering" ? 1 : l.units));
  return [...m].sort((a, b) => b[1] - a[1]).slice(0, 8);
}
function overview(root) {
  root.innerHTML = '<div id="ov"></div>';
  period(root, (all, from, to) => {
    const orders = all.filter((r) => r.kind !== "catering"),
      events = all.filter((r) => r.kind === "catering");
    const by = (list, s) => list.filter((r) => r.status === s).length;
    const revenue =
      orders.filter((r) => r.status === "Completed").reduce((n, r) => n + (r.summary.total || 0), 0) +
      events.filter((r) => r.status === "Completed" && r.versions[0]?.data.approved).reduce((n, r) => n + r.versions[0].data.total, 0);
    const tiles = [
      ...(allowed("orders")
        ? [
            ["Takeaway orders", orders.length, "orders"],
            ["Pending confirmation", by(orders, "Pending Confirmation"), "orders"],
            ["Confirmed", by(orders, "Confirmed"), "orders"],
            ["Completed", by(orders, "Completed"), "orders"],
            ["Cancelled", by(orders, "Cancelled"), "orders"],
          ]
        : []),
      ...(allowed("catering")
        ? [
            ["Catering enquiries", events.length, "catering-requests"],
            ["Pending quotations", events.filter((r) => !r.versions[0]?.data.approved && !["Rejected", "Cancelled", "Completed"].includes(r.status)).length, "catering-requests"],
            ["Confirmed events", by(events, "Confirmed") + by(events, "In Preparation"), "catering-requests"],
          ]
        : []),
      ...(allowed("reports") ? [["Recorded revenue", money(revenue), "reports"]] : []),
    ];
    $("#ov").innerHTML = (tiles.length
      ? `<div class="a-tiles">${tiles.map(([t, v, link]) => `<a class="a-tile" href="/admin/${link}"><span>${esc(t)}</span><b>${esc(v)}</b></a>`).join("")}</div>`
      : `<div class="a-card"><h2>Welcome, ${esc(me.name)}</h2><p>Your role (${esc(me.roleName)}) manages ${esc(me.permissions.filter((p) => p !== "overview").join(", "))}. Use the menu to get started.</p></div>`) +
      (allowed("reports") ? '<p class="a-hint">Recorded revenue counts completed takeaway orders and completed catering events with an approved quotation. It is not payment confirmation.</p>' : "") +
      (orders.length || events.length || allowed(["orders", "catering"])
        ? `<div class="a-grid2"><section class="a-card"><h2>Requests per day</h2>${columns(dailySeries(all, from, to), { fmt: (v) => v + (v === 1 ? " request" : " requests") })}</section>
           <section class="a-card"><h2>Popular dishes</h2>${bars(popular(all), (v) => v + " ordered")}</section></div>`
        : "") +
      `<section class="a-card"><h2>Recent activity</h2>${db.activity.slice(0, 8).map((a) => `<div class="a-line"><span>${when(a.created)}</span><b>${esc(a.action)}</b><em>${esc(a.actor)}</em></div>`).join("") || empty("No activity yet.")}</section>`;
  });
}

// ---------- order & enquiry queues ----------
function queue(root, cat, id) {
  const list = db.requests.filter((r) => (r.kind === "catering") === cat);
  if (id) return detail(root, list.find((r) => r.id === id));
  const statuses = states[cat ? "catering" : "food"];
  let tab = "All";
  root.innerHTML = `<div class="a-tabs" role="tablist">${["All", ...(cat ? [] : ["New"]), ...statuses]
    .map((s) => {
      const n = s === "All" ? list.length : s === "New" ? list.filter((r) => r.status === "Pending Confirmation" && Date.now() - Date.parse(r.created) < 864e5).length : list.filter((r) => r.status === s).length;
      return `<button role="tab" data-tab="${esc(s)}" aria-selected="${s === "All"}">${esc(s)} <i>${n}</i></button>`;
    })
    .join("")}</div>
  <div class="a-filters"><label class="grow">Search<input name="q" type="search" placeholder="Name, mobile, reference, location"></label><label>${cat ? "Event date" : "Pickup date"}<input name="date" type="date"></label><button class="a-btn ghost" id="csv">Export CSV</button></div>
  <div class="a-card flush"><table class="a-table"><thead><tr><th>Reference</th><th>Customer</th><th>${cat ? "Event" : "Pickup"}</th>${cat ? "<th>Guests</th>" : "<th>Items</th>"}<th class="num">${cat ? "Estimate / quote" : "Total"}</th><th>Status</th><th>Received</th></tr></thead><tbody id="rows"></tbody></table></div>`;
  let rows = [];
  function draw() {
    const q = root.querySelector("[name=q]").value.toLowerCase(),
      date = root.querySelector("[name=date]").value;
    rows = list.filter(
      (r) =>
        (tab === "All" || (tab === "New" ? r.status === "Pending Confirmation" && Date.now() - Date.parse(r.created) < 864e5 : r.status === tab)) &&
        (!date || r.customer.date === date) &&
        [r.reference, r.id, ...Object.values(r.customer)].join(" ").toLowerCase().includes(q),
    );
    $("#rows").innerHTML =
      rows
        .map(
          (r) => `<tr data-open="${r.id}" tabindex="0"><td><b>${esc(r.reference || r.id.slice(0, 8))}</b>${r.kind === "delivery" ? ' <span class="pill">Legacy delivery</span>' : ""}</td><td>${esc(r.customer.name)}<small>${esc(r.customer.phone)}</small></td><td>${esc(r.customer.date)} ${esc(r.customer.time)}${cat ? `<small>${esc(r.customer.event)} · ${esc(r.customer.location)}</small>` : ""}</td><td>${cat ? r.customer.guests : r.lines.reduce((n, l) => n + l.units, 0)}</td><td class="num">${money(r.summary.total)}${cat && r.versions[0] ? `<small>Quote ${money(r.versions[0].data.total)}${r.versions[0].data.approved ? " ✓" : " draft"}</small>` : ""}</td><td>${pill(r.status)}</td><td>${when(r.created)}</td></tr>`,
        )
        .join("") || `<tr><td colspan="7">${empty("No matching requests.")}</td></tr>`;
  }
  root.querySelectorAll("[data-tab]").forEach(
    (b) =>
      (b.onclick = () => {
        tab = b.dataset.tab;
        root.querySelectorAll("[data-tab]").forEach((x) => x.setAttribute("aria-selected", x === b));
        draw();
      }),
  );
  root.querySelector(".a-filters").oninput = draw;
  const open = (e) => {
    const tr = e.target.closest("[data-open]");
    if (tr && (e.type === "click" || e.key === "Enter")) location.hash = tr.dataset.open;
  };
  $("#rows").onclick = open;
  $("#rows").onkeydown = open;
  $("#csv").onclick = () => csv(rows, cat ? "agam-catering" : "agam-orders");
  draw();
}
function detail(root, r) {
  if (!r) return (root.innerHTML = empty("Request not found.") + '<a class="a-btn ghost" href="#">Back</a>');
  const cat = r.kind === "catering",
    v = r.versions[0]?.data,
    s = r.summary,
    c = r.customer;
  const info = {
    Customer: c.name,
    Mobile: c.phone,
    Email: c.email,
    ...(cat ? { Event: c.event, Guests: c.guests, Location: c.location, Address: [c.address, c.pin].filter(Boolean).join(", ") } : {}),
    [cat ? "Event date" : "Pickup"]: c.date + " " + c.time + " IST",
    Notes: c.notes || c.requirements,
    Received: when(r.created),
  };
  root.innerHTML = `<div class="a-detail-head"><a class="a-btn ghost" href="#">← All ${cat ? "enquiries" : "orders"}</a><h2>${esc(r.reference || r.id)}</h2>${pill(r.status)}<button class="a-btn ghost" id="print">Print</button></div>
  <div class="a-grid2">
    <section class="a-card"><h3>${cat ? "Event" : "Customer"} details</h3>${Object.entries(info).filter(([, x]) => x != null && x !== "").map(([k, x]) => `<div class="a-line"><span>${esc(k)}</span><b>${esc(x)}</b></div>`).join("")}</section>
    <section class="a-card"><h3>${cat ? "Selected menu · initial estimate" : "Ordered items · price snapshot"}</h3>
      <table class="a-table compact"><thead><tr><th>Dish</th><th>${cat ? "Serves" : "Qty"}</th><th class="num">Rate</th><th class="num">Total</th></tr></thead><tbody>${r.lines.map((l) => `<tr><td>${esc(l.name)}<small>${esc(l.model)}</small></td><td>${cat ? l.capacity : l.units}</td><td class="num">${money(l.rate)}</td><td class="num">${money(l.total)}</td></tr>`).join("")}</tbody></table>
      <div class="a-line"><span>Subtotal</span><b>${money(s.subtotal)}</b></div>${Object.entries(s.extras || {}).filter(([, n]) => n).map(([k, n]) => `<div class="a-line"><span>${esc(feeLabels[k] || label(k))}</span><b>${money(n)}</b></div>`).join("")}${cat ? `<div class="a-line"><span>Tax</span><b>${money(s.tax)}</b></div>` : ""}<div class="a-line total"><span>${cat ? "Estimated total" : "Order total"}</span><b>${money(s.total)}</b></div>
      ${!cat ? `<div class="a-line"><span>Payment</span><b>${esc(r.payment_status)}${r.transaction_reference ? " · " + esc(r.transaction_reference) : ""}</b></div>` : ""}
    </section>
  </div>
  ${cat ? `<section class="a-card"><h3>Quotation revisions</h3>${r.versions.length ? r.versions.map((x, i) => `<div class="a-rev"><b>Revision ${r.versions.length - i}</b>${pill(x.data.approved ? "Approved" : "Draft")}<span>${when(x.created)}${x.data.by ? " · " + esc(x.data.by) : ""}</span><b class="num">${money(x.data.total)}</b><a class="a-btn ghost" href="/api/pdf?id=${x.id}">PDF</a></div>`).join("") : empty("No revisions yet. The customer received the automated estimate only.")}</section>` : ""}
  <form class="a-card" id="upd"><h3>Update</h3>
    <div class="a-quick">${(cat ? ["Quotation Prepared", "Sent for Approval", "Confirmed", "Rejected"] : ["Confirmed", "Preparing", "Ready for Pickup", "Completed", "Cancelled"]).map((x) => `<button type="button" class="a-btn ghost" data-status="${x}">${x}</button>`).join("")}</div>
    <div class="a-form">
      <label>Status<select name="status">${[...new Set([...states[cat ? "catering" : "food"], r.status])].map((x) => `<option ${x === r.status ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label>
      <label class="wide">Internal note (staff only)<input name="note" maxlength="1500"></label>
    </div>
    ${cat ? quoteEditor(r, v) : r.payment_status === "Paid" ? "" : `<details><summary>Record a manually verified payment</summary><p class="a-hint">Only after AGAM has received the full amount outside this website. This does not take a payment.</p><div class="a-form"><label>Amount (₹)<input name="amount" inputmode="decimal" value="${decimal(s.total)}"></label><label>Method<input name="provider" placeholder="Cash, UPI…"></label><label>Reference<input name="reference"></label></div><label class="a-check"><input type="checkbox" name="payment"> Record this payment</label></details>`}
    <div class="a-actions"><button class="a-btn" type="submit">Save update</button></div>
  </form>
  <section class="a-card"><h3>Timeline</h3>${db.activity.filter((a) => a.request === r.id).map((a) => `<div class="a-line"><span>${when(a.created)}</span><b>${esc(a.action)}${a.note ? " · " + esc(a.note) : ""}</b><em>${esc(a.actor)}</em></div>`).join("") || empty("No activity.")}</section>`;
  $("#print").onclick = () => print();
  const form = $("#upd");
  form.querySelectorAll("[data-status]").forEach((b) => (b.onclick = () => (form.status.value = b.dataset.status)));
  if (cat) wireQuote(form, r);
  form.onsubmit = async (e) => {
    e.preventDefault();
    const btn = form.querySelector("[type=submit]");
    btn.disabled = true;
    try {
      const f = new FormData(form);
      const body = { id: r.id, status: f.get("status"), note: f.get("note"), version: r.versions.length };
      if (cat && f.get("revise")) body.revise = readQuote(form);
      if (!cat && f.get("payment"))
        body.payment = { amount: paise(f.get("amount")), provider: f.get("provider"), reference: f.get("reference") };
      await api("update", body);
      await reload("Request updated");
    } catch (err) {
      toast(err.message);
      btn.disabled = false;
    }
  };
}
function quoteEditor(r, v) {
  const s = r.summary;
  const charges =
    v?.charges ||
    (v?.services ? [{ label: "Services", amount: v.services }] : Object.entries(s.extras || {}).filter(([k, n]) => n && k !== "discount").map(([k, n]) => ({ label: feeLabels[k] || k, amount: n })));
  return `<details class="a-quote" ${r.versions.length ? "" : "open"}><summary>Prepare a new quotation revision</summary>
  <label class="a-check"><input type="checkbox" name="revise" ${r.versions.length ? "" : "checked"}> Save a new revision with this update</label>
  <div class="a-form">
    <label>Food (₹)<input name="food" inputmode="decimal" value="${decimal(v?.food ?? s.subtotal)}"></label>
    <label>Discount (₹)<input name="discount" inputmode="decimal" value="${decimal(v?.discount ?? s.extras?.discount ?? 0)}"></label>
    <label>Tax (₹)<input name="tax" inputmode="decimal" value="${decimal(v?.tax ?? s.tax ?? 0)}"></label>
    <label>Apply tax %<span class="a-inline"><input name="taxRate" inputmode="decimal" value="${db.settings.taxPercent ?? ""}" style="width:80px"><button type="button" class="a-btn ghost" id="applyTax">Apply</button></span></label>
  </div>
  <h4>Charges</h4><div id="charges">${charges.map(chargeRow).join("")}</div><button type="button" class="a-btn ghost" id="addCharge">+ Add charge</button>
  <div class="a-form"><label class="wide">Service details (shown on PDF)<textarea name="serviceDetails">${esc(v?.serviceDetails || "")}</textarea></label><label class="wide">Customer-facing notes<textarea name="notes">${esc(v?.notes || "")}</textarea></label></div>
  <label class="a-check"><input type="checkbox" name="approved" ${v?.approved ? "checked" : ""}> Approved quotation (final, sent to customer)</label>
  <div class="a-line total"><span>Revision total</span><b id="qtotal">—</b></div></details>`;
}
const chargeRow = (c = { label: "", amount: null }) =>
  `<div class="a-charge"><input name="chargeLabel" placeholder="Transport, staff, equipment…" value="${esc(c.label)}" maxlength="80"><input name="chargeAmount" inputmode="decimal" placeholder="₹" value="${decimal(c.amount)}"><button type="button" class="a-btn ghost" data-drop aria-label="Remove charge">×</button></div>`;
function readQuote(form) {
  const f = new FormData(form),
    labels = f.getAll("chargeLabel"),
    amounts = f.getAll("chargeAmount");
  return {
    food: paise(f.get("food")) ?? 0,
    discount: paise(f.get("discount")) ?? 0,
    tax: paise(f.get("tax")) ?? 0,
    charges: labels.map((l, i) => ({ label: l.trim(), amount: paise(amounts[i]) ?? 0 })).filter((c) => c.label || c.amount),
    serviceDetails: f.get("serviceDetails") || "",
    notes: f.get("notes") || "",
    approved: !!f.get("approved"),
  };
}
function wireQuote(form) {
  const show = () => {
    try {
      const v = readQuote(form);
      if (v.charges.some((c) => !c.label)) throw Error("Name every charge.");
      $("#qtotal").textContent = money(revisionTotal(v).total);
    } catch (e) {
      $("#qtotal").textContent = e.message;
    }
  };
  form.addEventListener("input", show);
  $("#addCharge").onclick = () => {
    $("#charges").insertAdjacentHTML("beforeend", chargeRow());
    show();
  };
  $("#charges").onclick = (e) => {
    if (e.target.dataset.drop !== undefined) {
      e.target.closest(".a-charge").remove();
      show();
    }
  };
  $("#applyTax").onclick = () => {
    try {
      const v = readQuote(form),
        rate = Number(form.taxRate.value);
      const base = Math.max(0, v.food + revisionTotal(v).services - v.discount);
      form.tax.value = decimal(Math.floor((base * rate + 50) / 100));
      show();
    } catch (e) {
      toast(e.message);
    }
  };
  show();
}

// ---------- generic record lists and editors ----------
const sectionsFor = {
  foods: [
    ["Basics", ["name", "description", "groupName", "labels", "categories"]],
    ["Photographs", ["image", "images", "alt"]],
    ["Takeaway", ["takeaway", "prepMinutes", "preparation", "enabled", "available"]],
    ["Display", ["featured", "special", "position", "archived"]],
    ["Search engines", ["seoTitle", "seoDescription"]],
  ],
  categories: [
    ["Category", ["name", "position", "active", "featured", "image"]],
    ["Food story chapter", ["storyTitle", "storyNote", "storyItems", "storyBackground", "hideChapter"]],
  ],
  pricing: [
    ["Catering availability", ["catering", "model", "price", "style", "highlight", "specialMenu"]],
    ["Serving capacity", ["batch", "increment", "minGuests", "maxGuests"]],
  ],
  content: [
    ["Hero", ["eyebrow", "headline", "subtitle", "hero", "orderButton", "cateringButton"]],
    ["Food story", ["hideStory", "journeyTitle", "journeyEnd"]],
    ["Services", ["takeawayText", "takeawayImage", "cateringText", "cateringImage"]],
    ["Catering & promotion", ["cateringTitle", "banner"]],
    ["Brand story", ["storyTitle", "story"]],
  ],
  settings: [
    ["Contact & location", ["address", "phone", "email", "hours", "maps", "mapLink", "businessProfile", "instagram", "facebook", "copyright"]],
    ["Takeaway pickup", ["open", "close", "prepMinutes", "slotMinutes", "paymentNote"]],
    ["Catering quotation defaults", ["batch", "taxPercent", "preparation", "transport", "staff", "service", "equipment", "additional", "discount"]],
    ["Search & analytics", ["seoTitle", "seoDescription", "googleVerification", "gaMeasurementId", "gtmContainerId"]],
  ],
  visual: [["3D platter & motion", ["enable3d", "heroMode", "animations", "reducedEffects", "platterModel"]]],
};
const names = {
  groupName: "Menu group",
  labels: "Labels (e.g. Contains nuts)",
  takeaway: "Takeaway price",
  prepMinutes: "Preparation time (minutes)",
  preparation: "Preparation details (shown to customers)",
  enabled: "Enable online takeaway ordering",
  available: "Available today",
  position: "Display order (lower first)",
  archived: "Archived (hidden, history kept)",
  alt: "Image alt text",
  images: "Additional photographs",
  image: "Main photograph",
  seoTitle: "SEO title",
  seoDescription: "SEO description",
  storyItems: "Story dishes in display order",
  storyBackground: "Chapter background image",
  hideChapter: "Hide this chapter from the homepage story",
  catering: "Offer for catering",
  model: "Pricing model",
  price: "Price",
  batch: "Batch size (servings)",
  increment: "Serving increment",
  minGuests: "Minimum guests",
  maxGuests: "Maximum guests",
  highlight: "Featured on catering menu",
  specialMenu: "Requires custom approval",
  style: "Serving style",
  enable3d: "Show the 3D platter",
  heroMode: "Hero visual",
  animations: "Enable motion and idle rotation",
  reducedEffects: "Reduced visual effects (lighter rendering)",
  platterModel: "Custom platter model (.glb)",
  hero: "Hero image (fallback when 3D is off)",
  taxPercent: "Tax (%)",
  slotMinutes: "Pickup slot spacing (minutes)",
  paymentNote: "Payment arrangement message",
  kind: "Collection type",
  publishGuests: "Show guest count publicly",
  start: "Start date",
  end: "End date",
  items: "Dishes",
};
const hints = {
  storyItems: "One dish name or slug per line. Leave blank for the default sequence.",
  model: "Per guest uses the actual guest count. Per batch rounds up to whole batches. Package is one fixed price. Custom is quoted by the team.",
  batch: "Leave blank to use the business default (Settings).",
  platterModel: "Optional. A licensed, compressed binary glTF under 4 MB. Replaces the procedural thali; dish highlights are then switched off.",
  heroMode: "‘photo’ always shows the hero photograph instead of 3D.",
  taxPercent: "Applied to the discounted catering estimate.",
  enabled: "Requires a takeaway price.",
};
const nameOf = (k) => names[k] || label(k);
function field(k, t, v) {
  const lab = `${esc(nameOf(k))}${hints[k] ? `<small>${esc(hints[k])}</small>` : ""}`;
  if (k === "storyItems") return `<label class="wide">${lab}<textarea rows="6" name="storyItems">${esc(v)}</textarea></label>`;
  if (Array.isArray(t)) return `<label>${lab}<select name="${k}">${t.map((o) => `<option ${o === v ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>`;
  if (t === "check") return `<label class="a-check"><input type="checkbox" name="${k}" ${v ? "checked" : ""}> ${lab}</label>`;
  if (t === "area") return `<label class="wide">${lab}<textarea name="${k}">${esc(v)}</textarea></label>`;
  if (t === "categories" || t === "items") {
    const list = t === "items" ? db.foods.filter((f) => !f.archived) : db.categories;
    return `<fieldset class="wide a-picks"><legend>${lab}</legend><input type="search" placeholder="Filter" data-filter>${list.map((i) => `<label class="a-check"><input type="checkbox" name="${k}" value="${i.id}" ${v?.includes(i.id) ? "checked" : ""}> ${esc(i.name)}</label>`).join("")}</fieldset>`;
  }
  if (t === "image" || t === "images")
    return `<div class="wide a-media"><label>${lab} · JPEG, PNG or WebP up to 4 MB<input type="file" name="${k}" accept="image/png,image/jpeg,image/webp" ${t === "images" ? "multiple" : ""}></label><div class="a-thumbs">${[].concat(v || []).map((src) => `<img src="${esc(src)}" alt="">`).join("")}</div>${v && [].concat(v).length ? `<label class="a-check"><input name="remove${k}" type="checkbox"> Remove current ${t === "images" ? "photographs" : "image"}</label>` : ""}</div>`;
  if (t === "model")
    return `<div class="wide a-media"><label>${lab}<input type="file" name="${k}" accept=".glb,model/gltf-binary"></label>${v ? `<p class="a-hint">Current: ${esc(v)}</p><label class="a-check"><input name="remove${k}" type="checkbox"> Remove model and use the procedural thali</label>` : ""}</div>`;
  if (t === "money") return `<label>${lab} (₹)<input name="${k}" inputmode="decimal" value="${decimal(v)}" placeholder="0.00"></label>`;
  if (t === "integer" || t === "positive") return `<label>${lab}<input name="${k}" type="number" min="${t === "positive" ? 1 : 0}" value="${v ?? ""}"></label>`;
  if (t === "secret") return `<label>${lab}<input name="${k}" type="password" autocomplete="new-password" minlength="12"></label>`;
  const type = { date: "date", time: "time", url: "url", email: "email" }[t] || "text";
  return `<label>${lab}<input name="${k}" type="${type}" value="${esc(v ?? "")}" ${["required", "date"].includes(t) ? "required" : ""}></label>`;
}
async function collect(form, spec, record) {
  const fd = new FormData(form),
    data = {};
  for (const [k, t] of Object.entries(spec)) {
    if (!form.querySelector(`[name="${k}"]`) && t !== "check") {
      data[k] = record[k] ?? null;
      continue;
    }
    const v = fd.get(k);
    if (t === "image" || t === "images" || t === "model") {
      let files = fd.get("remove" + k) ? [] : [].concat(record[k] || []);
      for (const file of fd.getAll(k))
        if (file?.size) {
          if (file.size > 4194304) throw Error("Choose a file under 4 MB.");
          files.push((await api(t === "model" ? "upload?kind=model" : "upload", file)).url);
        }
      data[k] = t === "images" ? files.slice(-12) : files.at(-1) || null;
    } else
      data[k] =
        t === "check"
          ? !!v
          : t === "categories" || t === "items"
            ? fd.getAll(k)
            : t === "money"
              ? paise(v)
              : v === "" || v == null
                ? Array.isArray(t)
                  ? record[k] ?? null
                  : null
                : t === "positive" || t === "integer"
                  ? Number(v)
                  : v;
  }
  return data;
}
function list(root, table) {
  const pricing = table === "pricing",
    rows = pricing ? db.foods.filter((f) => !f.archived) : db[table];
  const cols = {
    foods: [["Dish", (r) => `<b>${esc(r.name)}</b><small>${esc(r.groupName || "")}</small>`], ["Categories", (r) => esc(db.categories.filter((k) => r.categories.includes(k.id)).map((k) => k.name).join(", "))], ["Takeaway", (r) => (r.takeaway ? money(r.takeaway) : "—")], ["Status", (r) => [r.archived && "Archived", r.enabled ? "Online" : "Offline", r.available ? "Available" : "Unavailable", r.featured && "Featured", !r.image && "No photo"].filter(Boolean).map(pill).join(" ")]],
    pricing: [["Dish", (r) => `<b>${esc(r.name)}</b>`], ["Catering", (r) => pill(r.catering ? "On" : "Off")], ["Model", (r) => esc(r.model || "custom")], ["Price", (r) => (r.model === "custom" || r.price == null ? "Quoted" : money(r.price))], ["Batch / step", (r) => (r.model === "batch" ? r.batch || db.settings.batch + " (default)" : r.increment || 1)], ["Guests", (r) => (r.minGuests || 1) + "–" + (r.maxGuests || "any")]],
    categories: [["Category", (r) => `<b>${esc(r.name)}</b>`], ["Order", (r) => r.position ?? ""], ["Dishes", (r) => db.foods.filter((f) => f.categories.includes(r.id)).length], ["Status", (r) => [r.active ? "Active" : "Hidden", r.hideChapter ? "No story chapter" : "In story"].map(pill).join(" ")]],
    events: [["Event", (r) => `<b>${esc(r.title)}</b><small>${esc(r.category)}</small>`], ["Date", (r) => esc(r.date)], ["Photos", (r) => (r.images || []).length], ["Status", (r) => pill(r.published ? "Published" : "Unpublished")]],
    collections: [["Collection", (r) => `<b>${esc(r.title)}</b><small>${esc(r.kind || "")}</small>`], ["Dates", (r) => esc(r.start + " – " + r.end)], ["Dishes", (r) => (r.items || []).length], ["Status", (r) => pill(!r.active ? "Unpublished" : r.end < today() ? "Ended" : r.start > today() ? "Scheduled" : "Live")]],
  }[table];
  root.innerHTML = `<div class="a-filters"><label class="grow">Search<input name="q" type="search" placeholder="Search"></label>${table === "foods" || pricing ? `<label>Category<select name="cat"><option value="">All</option>${db.categories.map((k) => `<option value="${k.id}">${esc(k.name)}</option>`).join("")}</select></label>` : ""}${table === "foods" ? '<label>Show<select name="show"><option value="">All dishes</option><option value="online">Online ordering</option><option value="photo">Missing photo</option><option value="archived">Archived</option></select></label>' : ""}${pricing ? "" : '<a class="a-btn" href="#new">+ Add new</a>'}</div>
  ${pricing ? '<p class="a-hint">Each dish in the master catalogue can be priced for catering independently. Add new dishes under Food.</p>' : ""}
  <div class="a-card flush"><table class="a-table"><thead><tr>${cols.map(([t]) => `<th>${t}</th>`).join("")}</tr></thead><tbody id="rows"></tbody></table></div>`;
  const draw = () => {
    const q = root.querySelector("[name=q]").value.toLowerCase(),
      catF = root.querySelector("[name=cat]")?.value,
      show = root.querySelector("[name=show]")?.value;
    const shown = rows.filter(
      (r) =>
        [r.name, r.title, r.groupName, r.kind].join(" ").toLowerCase().includes(q) &&
        (!catF || r.categories?.includes(catF)) &&
        (!show || (show === "online" ? r.enabled : show === "photo" ? !r.image : r.archived)),
    );
    $("#rows").innerHTML =
      shown
        .slice(0, 300)
        .map((r) => `<tr data-open="${r.id}" tabindex="0">${cols.map(([, f]) => `<td>${f(r)}</td>`).join("")}</tr>`)
        .join("") || `<tr><td colspan="${cols.length}">${empty("Nothing here yet.")}</td></tr>`;
  };
  root.querySelector(".a-filters").oninput = draw;
  const open = (e) => {
    const tr = e.target.closest("[data-open]");
    if (tr && (e.type === "click" || e.key === "Enter")) location.hash = tr.dataset.open;
  };
  $("#rows").onclick = open;
  $("#rows").onkeydown = open;
  draw();
}
function editor(root, table, record) {
  const spec = fields[table],
    single = ["content", "settings", "faq", "visual"].includes(table);
  const used = new Set();
  const groups = (sectionsFor[table] || [[label(table), Object.keys(spec)]]).map(([t, keys]) => {
    keys.forEach((k) => used.add(k));
    return [t, keys.filter((k) => spec[k] !== undefined)];
  });
  const rest = Object.keys(spec).filter((k) => !used.has(k));
  if (rest.length && table !== "faq") groups.push(["More", rest]);
  const title = record.name || record.title || (single ? "" : "New record");
  const body =
    table === "faq"
      ? `<section class="a-card"><div class="a-form">${faq.map(([q, a], i) => `<label class="wide">${esc(q)}<textarea name="answer${i}">${esc(record["answer" + i] || a)}</textarea></label>`).join("")}</div></section>`
      : groups.map(([t, keys]) => `<section class="a-card"><h3>${esc(t)}</h3><div class="a-form">${keys.map((k) => field(k, spec[k], record[k] ?? (k === "model" ? "custom" : k === "active" && !record.id && !single ? true : undefined))).join("")}</div></section>`).join("");
  root.innerHTML = `<div class="a-detail-head">${single ? "" : '<a class="a-btn ghost" href="#">← Back</a>'}<h2>${esc(title)}</h2>${table === "foods" && record.slug ? `<a class="a-btn ghost" href="/food/${esc(record.slug)}" target="_blank">View on site ↗</a>${allowed("pricing") ? `<a class="a-btn ghost" href="/admin/catering-menu#${record.id}">Catering pricing</a>` : ""}` : ""}</div>
  ${table === "visual" ? '<p class="a-hint">The homepage uses one 3D renderer shared by the hero and the food story. Story images, chapter backgrounds and dish order are edited per category under Menus & categories. When 3D is unavailable on a device, the hero photograph is shown.</p>' : ""}
  <form id="edit">${body}${table === "pricing" ? '<section class="a-card"><h3>Quotation preview</h3><label>Guests<input type="number" id="pg" value="120" min="1"></label><p id="preview" class="a-hint"></p></section>' : ""}
  <div class="a-actions sticky"><button class="a-btn" type="submit">Save changes</button>${!single && record.id && table !== "pricing" ? `<button class="a-btn danger" type="button" id="remove">${table === "foods" ? "Delete dish" : "Delete"}</button>` : ""}</div></form>`;
  const form = $("#edit");
  form.querySelectorAll("[data-filter]").forEach(
    (f) =>
      (f.oninput = () =>
        f.parentElement.querySelectorAll(".a-check").forEach((l) => (l.hidden = !l.textContent.toLowerCase().includes(f.value.toLowerCase())))),
  );
  if (table === "pricing") {
    const preview = async () => {
      try {
        const data = await collect(form, spec, record);
        const g = Number($("#pg").value);
        const v = calculate({ kind: "catering", items: { x: 1 } }, { settings: { ...db.settings, taxPercent: 0, ...Object.fromEntries(Object.keys(feeLabels).map((k) => [k, 0])) }, foods: [{ ...record, ...data, id: "x", available: true, catering: true }] }, { guests: g });
        const l = v.lines[0];
        $("#preview").textContent = `${g} guests → prepares ${l.capacity} servings · ${l.units} ${data.model === "batch" ? "batch(es)" : data.model === "person" ? "guest(s)" : "unit"} · food ${l.total == null ? "quoted by the team" : money(l.total)}`;
      } catch (e) {
        $("#preview").textContent = e.message;
      }
    };
    form.addEventListener("input", preview);
    preview();
  }
  if ($("#remove"))
    $("#remove").onclick = async () => {
      if (!confirm(table === "foods" ? "Delete this dish permanently? Dishes with order history must be archived instead." : "Delete this record?")) return;
      try {
        await api("save", { table, id: record.id, remove: true });
        location.hash = "";
        await reload("Deleted");
      } catch (e) {
        toast(e.message);
      }
    };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const btn = form.querySelector("[type=submit]");
    btn.disabled = true;
    try {
      const data = await collect(form, spec, record);
      await api("save", { table, id: single ? undefined : record.id, data });
      if (!single) history.replaceState(null, "", location.pathname);
      await reload("Saved");
    } catch (err) {
      toast(err.message);
      btn.disabled = false;
    }
  };
}

// ---------- staff ----------
function staff(root, id) {
  if (id) {
    const r = id === "new" ? { active: true, role: "order_manager" } : db.staff.find((s) => s.id === id) || {};
    root.innerHTML = `<div class="a-detail-head"><a class="a-btn ghost" href="#">← Staff</a><h2>${esc(r.email || "Add staff member")}</h2></div>
    <form class="a-card" id="edit"><div class="a-form">${field("email", "email", r.email)}${field("name", "text", r.name)}<label>Role<select name="role">${Object.entries(roles).map(([k, n]) => `<option value="${k}" ${k === r.role ? "selected" : ""}>${n}</option>`).join("")}</select></label>${field("active", "check", r.active)}
    ${db.hosted ? '<p class="a-hint wide">Hosted sign-in uses Supabase Authentication. Create and confirm the user there first; their password is managed by Supabase.</p>' : field("password", "secret") + `<p class="a-hint wide">Local development only. ${r.id ? "Leave blank to keep the current password." : "At least 12 characters."}</p>`}</div>
    <div class="a-actions"><button class="a-btn" type="submit">Save staff member</button></div></form>`;
    $("#edit").onsubmit = async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      try {
        await api("save", { table: "staff", id: r.id, data: { email: f.email, name: f.name || null, role: f.role, active: !!f.active, password: f.password || "" } });
        location.hash = "";
        await reload("Staff saved");
      } catch (err) {
        toast(err.message);
      }
    };
    return;
  }
  const perms = ["overview", "orders", "catering", "menu", "pricing", "content", "seo", "reports", "settings", "audit", "staff"];
  root.innerHTML = `<div class="a-filters"><a class="a-btn" href="#new">+ Add staff member</a></div>
  <div class="a-card flush"><table class="a-table"><thead><tr><th>Staff member</th><th>Role</th><th>Status</th><th>Added</th></tr></thead><tbody>${db.staff.map((s) => `<tr data-open="${s.id}" tabindex="0"><td><b>${esc(s.name || s.email)}</b><small>${esc(s.email)}</small></td><td>${esc(roles[s.role] || s.role)}</td><td>${pill(s.active ? "Active" : "Disabled")}</td><td>${when(s.created)}</td></tr>`).join("")}</tbody></table></div>
  <section class="a-card"><h3>Role permissions</h3><div class="a-scroll"><table class="a-table compact"><thead><tr><th>Role</th>${perms.map((p) => `<th>${esc(label(p))}</th>`).join("")}</tr></thead><tbody>${db.roles.map((r) => `<tr><td><b>${esc(r.name)}</b></td>${perms.map((p) => `<td>${r.permissions.includes("*") || r.permissions.includes(p) ? "✓" : ""}</td>`).join("")}</tr>`).join("")}</tbody></table></div><p class="a-hint">Every action is checked on the server. Changes are recorded in the activity log.</p></section>`;
  root.querySelector("tbody").onclick = (e) => {
    const tr = e.target.closest("[data-open]");
    if (tr) location.hash = tr.dataset.open;
  };
}

// ---------- customers, reports, activity, SEO ----------
function customers(root) {
  const m = new Map();
  for (const r of db.requests) {
    const c = m.get(r.customer.phone) || { ...r.customer, orders: 0, events: 0, last: r.created };
    r.kind === "catering" ? c.events++ : c.orders++;
    if (r.created > c.last) c.last = r.created;
    m.set(r.customer.phone, c);
  }
  root.innerHTML = `<div class="a-filters"><label class="grow">Search<input name="q" type="search"></label></div><div class="a-card flush"><table class="a-table"><thead><tr><th>Customer</th><th>Mobile</th><th>Email</th><th>Takeaway</th><th>Catering</th><th>Last request</th></tr></thead><tbody id="rows"></tbody></table></div>`;
  const draw = () => {
    const q = root.querySelector("[name=q]").value.toLowerCase();
    $("#rows").innerHTML =
      [...m.values()].filter((c) => [c.name, c.phone, c.email].join(" ").toLowerCase().includes(q)).map((c) => `<tr><td><b>${esc(c.name)}</b></td><td>${esc(c.phone)}</td><td>${esc(c.email || "")}</td><td>${c.orders}</td><td>${c.events}</td><td>${when(c.last)}</td></tr>`).join("") || `<tr><td colspan="6">${empty("No customers yet.")}</td></tr>`;
  };
  root.querySelector(".a-filters").oninput = draw;
  draw();
}
function reports(root) {
  root.innerHTML = '<div id="rep"></div>';
  period(root, (all, from, to) => {
    const orders = all.filter((r) => r.kind !== "catering"),
      events = all.filter((r) => r.kind === "catering");
    const group = (list, fmt) => {
      const m = new Map();
      for (const r of list) {
        const k = fmt(day(r.created));
        m.set(k, (m.get(k) || 0) + 1);
      }
      return [...m].sort();
    };
    const week = (d) => {
      const t = new Date(d + "T00:00:00Z");
      t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
      return "w/c " + t.toISOString().slice(0, 10);
    };
    const revenue = new Map();
    for (const r of orders.filter((r) => r.status === "Completed")) revenue.set(day(r.created).slice(0, 7), (revenue.get(day(r.created).slice(0, 7)) || 0) + (r.summary.total || 0));
    $("#rep").innerHTML = `<div class="a-actions"><button class="a-btn ghost" id="pr">Print report</button><button class="a-btn ghost" id="c1">Orders CSV</button><button class="a-btn ghost" id="c2">Catering CSV</button></div>
    <div class="a-grid2"><section class="a-card"><h2>Daily takeaway orders</h2>${columns(dailySeries(orders, from, to), { fmt: (v) => v + " orders" })}</section>
    <section class="a-card"><h2>Weekly takeaway orders</h2>${bars(group(orders, week), (v) => v + " orders")}</section>
    <section class="a-card"><h2>Monthly completed takeaway revenue</h2>${bars([...revenue].sort(), money)}</section>
    <section class="a-card"><h2>Popular dishes</h2>${bars(popular(orders), (v) => v + " units")}</section>
    <section class="a-card"><h2>Catering requests by month</h2>${bars(group(events, (d) => d.slice(0, 7)), (v) => v + " requests")}</section>
    <section class="a-card"><h2>Confirmed catering events</h2>${events.filter((r) => ["Confirmed", "In Preparation", "Completed"].includes(r.status)).map((r) => `<div class="a-line"><span>${esc(r.customer.date)}</span><b>${esc(r.customer.name)} · ${esc(r.customer.event)} · ${r.customer.guests} guests</b><em>${money(r.versions[0]?.data.total)}</em></div>`).join("") || empty("No confirmed events in this period.")}</section></div>`;
    $("#pr").onclick = () => print();
    $("#c1").onclick = () => csv(orders, "agam-orders");
    $("#c2").onclick = () => csv(events, "agam-catering");
  });
}
function csv(rows, name) {
  const data = [
    ["Reference", "Created IST", "Customer", "Mobile", "Email", "Service", "Status", "Scheduled", "Guests", "Estimate (INR)", "Latest quotation (INR)", "Approved", "Payment", "Items"],
    ...rows.map((r) => [r.reference, when(r.created), r.customer.name, r.customer.phone, r.customer.email, r.kind, r.status, r.customer.date + " " + r.customer.time, r.customer.guests, r.summary.total == null ? "" : r.summary.total / 100, r.versions[0] ? r.versions[0].data.total / 100 : "", r.versions[0]?.data.approved ?? "", r.payment_status, r.lines.map((l) => l.name + " x " + (l.capacity || l.units)).join("; ")]),
  ];
  const text = data.map((row) => row.map((v) => '"' + String(v ?? "").replace(/^\s*[=+@-]/, "'$&").replaceAll('"', '""') + '"').join(",")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv" }));
  a.download = name + "-" + today() + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function activity(root) {
  root.innerHTML = `<div class="a-filters"><label class="grow">Search<input name="q" type="search" placeholder="Action, staff member"></label></div><div class="a-card flush"><table class="a-table"><thead><tr><th>When (IST)</th><th>Action</th><th>By</th><th>Note</th></tr></thead><tbody id="rows"></tbody></table></div>`;
  const draw = () => {
    const q = root.querySelector("[name=q]").value.toLowerCase();
    $("#rows").innerHTML = db.activity.filter((a) => [a.action, a.actor, a.note].join(" ").toLowerCase().includes(q)).slice(0, 500).map((a) => `<tr><td>${when(a.created)}</td><td>${esc(a.action)}</td><td>${esc(a.actor)}</td><td>${esc(a.note || "")}</td></tr>`).join("") || `<tr><td colspan="4">${empty("No activity.")}</td></tr>`;
  };
  root.querySelector(".a-filters").oninput = draw;
  draw();
}
function seoEditor(root) {
  const all = pages(db);
  root.innerHTML = `<p class="a-hint">Local business details, Google verification and analytics IDs live in Business settings. Product descriptions and image alt text are edited per dish under Food.</p>
  <label class="a-card">Page<select id="page">${Object.values(all).map((p) => `<option value="${esc(p.path)}">${esc(p.path)} · ${esc(p.heading)}</option>`).join("")}</select></label><div id="seo"></div>`;
  function render() {
    const path = $("#page").value,
      p = all[path],
      v = db.seo[path] || {};
    $("#seo").innerHTML = `<form class="a-card" id="seof"><p class="a-hint">Leave a field blank to use the default. <a href="${esc(path)}" target="_blank">Preview page ↗</a></p><div class="a-form">
    <label class="wide">SEO title<input name="title" value="${esc(v.title)}" placeholder="${esc(p.title)}"></label>
    <label class="wide">Meta description<textarea name="description" placeholder="${esc(p.description)}">${esc(v.description)}</textarea></label>
    <label class="wide">Visible page or service description<textarea name="body" rows="6" placeholder="${esc(p.body || "")}">${esc(v.body)}</textarea></label>
    <label>Canonical URL (HTTPS)<input name="canonical" type="url" value="${esc(v.canonical)}"></label>
    <label>Social image URL or /assets path<input name="image" value="${esc(v.image)}"></label>
    <label>Image alt text<input name="alt" value="${esc(v.alt)}"></label>
    <label class="a-check"><input type="checkbox" name="noindex" ${v.noindex ? "checked" : ""}> Exclude from search and sitemap</label></div>
    <div class="a-actions"><button class="a-btn" type="submit">Save SEO</button></div></form>`;
    $("#seof").onsubmit = async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.target));
      try {
        await api("save", { table: "seo", path, data: { title: data.title, description: data.description, body: data.body, canonical: data.canonical, image: data.image, alt: data.alt, noindex: !!data.noindex } });
        db = await api("admin");
        toast("SEO saved");
      } catch (err) {
        toast(err.message);
      }
    };
  }
  $("#page").onchange = render;
  render();
}
