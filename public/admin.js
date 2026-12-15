import { pages, faq } from "./pages.js";
import {
  main,
  $,
  h,
  label,
  link,
  img,
  input,
  select,
  grid,
  section,
  entries,
  toast,
  api,
} from "./ui.js";
import { fields, states, money, today } from "./model.js";
const modules = {
  seo: "SEO management",
  faq: "FAQs",
  "": "Overview",
  food: "Food",
  categories: "Categories",
  "catering-menu": "Catering menu",
  orders: "Orders",
  "catering-requests": "Catering requests",
  quotations: "Quotations",
  gallery: "Gallery",
  "special-collections": "Special collections",
  content: "Homepage",
  customers: "Customers",
  reports: "Reports",
  settings: "Settings",
  areas: "Delivery areas",
};
const tables = {
  faq: "faq",
  food: "foods",
  "catering-menu": "pricing",
  categories: "categories",
  gallery: "events",
  "special-collections": "collections",
  content: "content",
  settings: "settings",
  areas: "areas",
};
const page = location.pathname.split("/")[2] || "",
  table = tables[page],
  base = "/admin/";
let db;
const decimal = (n) =>
  n == null ? "" : Math.floor(n / 100) + "." + String(n % 100).padStart(2, "0");
function paise(v) {
  if (!v) return null;
  const [a, b = ""] = v.split(".");
  if (!/^\d+(\.\d{1,2})?$/.test(v))
    throw Error("Use rupees with up to two decimal places.");
  return Number(a + b.padEnd(2, "0"));
}
function bind(form, fn) {
  form.onsubmit = async (e) => {
    e.preventDefault();
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      await fn(Object.fromEntries(new FormData(form)));
      location.reload();
    } catch (e) {
      toast(e.message);
      btn.disabled = false;
    }
  };
}
export async function admin() {
  try {
    db = await api("admin");
  } catch (e) {
    if (e.status !== 401) throw e;
    main.innerHTML = section(
      "AGAM administration",
      "<form>" +
        input("email", "email") +
        input("password", "password") +
        "<button type=submit>Sign in</button></form>",
      "warm",
    );
    return bind($("form"), (v) => api("login", v));
  }
  main.innerHTML = `<div class="admin"><button id="adminMenu" aria-expanded="false">☰ Administration</button><aside><h3>AGAM</h3>${Object.entries(
    modules,
  )
    .map(([k, v]) => link(base + k, v, k === page ? "current" : ""))
    .join(
      "",
    )}<button id="logout">Sign out</button></aside><section><h2>${modules[page] || "Overview"}</h2><div id="workspace"></div></section></div>`;
  $("#adminMenu").onclick = (e) =>
    e.currentTarget.setAttribute(
      "aria-expanded",
      $("aside").classList.toggle("expanded"),
    );
  $("#logout").onclick = async () => {
    await api("logout", {});
    location.reload();
  };
  if (page === "seo") return editor();
  if (table) return manage();
  if (["orders", "catering-requests", "quotations"].includes(page))
    return queue();
  reports();
}
function field(k, t, v) {
  if (k === "storyItems")
    return `<label>Story dishes in display order · one dish name or slug per line. Leave blank for the default sequence.<textarea rows="6" name="storyItems">${h(v)}</textarea></label>`;

  if (Array.isArray(t)) return select(k, t, v);
  if (t === "check")
    return `<label><input type="checkbox" name="${k}" ${v ? "checked" : ""}> ${label(k)}</label>`;
  if (t === "area")
    return `<label>${label(k)}<textarea name="${k}">${h(v)}</textarea></label>`;
  if (t === "categories" || t === "items")
    return `<label>${label(k)} · select multiple<select multiple name="${k}" required>${db[t === "items" ? "foods" : "categories"].map((i) => `<option value="${i.id}" ${v?.includes(i.id) ? "selected" : ""}>${h(i.name)}</option>`).join("")}</select></label>`;
  if (t.startsWith("image"))
    return `<label>${label(k)} · JPEG, PNG or WebP up to 4 MB<input type="file" name="${k}" accept="image/png,image/jpeg,image/webp" ${t === "images" ? "multiple" : ""}></label><div>${(Array.isArray(v) ? v : v ? [v] : []).map((src) => img(src, k, "thumb")).join("")}<label><input name="remove${k}" type="checkbox"> Clear existing images</label></div>`;
  if (t === "money")
    return input(
      k,
      "number",
      label(k) + " (₹)",
      decimal(v),
      'min="0" step=".01"',
    );
  if (["integer", "positive"].includes(t))
    return input(
      k,
      "number",
      label(k),
      v,
      'min="' + (t === "positive" ? 1 : 0) + '"',
    );
  return input(
    k,
    ["required", "pin"].includes(t) ? "text" : t,
    label(k),
    v,
    ["required", "pin", "date"].includes(t) ? "required" : "",
  );
}
function manage() {
  const single = ["content", "settings", "faq"].includes(table),
    pricing = table === "pricing";
  const list = db[pricing ? "foods" : table],
    root = $("#workspace");
  if (single) return edit(list);
  root.innerHTML =
    input("filter", "search", "Find a record", "", "") +
    (pricing
      ? link("/admin/food", "Add dishes in Food")
      : '<button id="new">Add new</button>') +
    '<div id="list"></div>';
  function show() {
    const q = $("[name=filter]").value.toLowerCase();
    $("#list").innerHTML =
      list
        .filter((r) =>
          [r.name, r.title, r.pin, r.location]
            .join(" ")
            .toLowerCase()
            .includes(q),
        )
        .map(
          (r) =>
            `<div class="row"><b>${h(r.name || r.title || r.pin + " · " + r.location)}</b>${pricing ? h(r.model || "Disabled") : table === "foods" ? (r.archived ? "Archived" : r.enabled ? "Enabled" : "Ordering off") : ""}<button data-key="${r.id}">Edit</button></div>`,
        )
        .join("") || "No matching records.";
  }
  $("[name=filter]").oninput = show;
  show();
  if ($("#new")) $("#new").onclick = () => edit({});
  $("#list").onclick = (e) => {
    if (e.target.dataset.key)
      edit(list.find((i) => i.id === e.target.dataset.key));
  };
  function edit(r) {
    root.innerHTML = `<h3>${h(r.name || r.title || "")}</h3><form>${Object.entries(
      fields[table],
    )
      .map(([k, t]) =>
        table === "faq"
          ? `<label>${h(faq[Number(k.slice(6))][0])}<textarea name="${k}">${h(r[k] || faq[Number(k.slice(6))][1])}</textarea></label>`
          : field(k, t, r[k] ?? (k === "model" ? "custom" : undefined)),
      )
      .join(
        "",
      )}<div class="actions"><button type=submit>Save changes</button>${link(location.pathname, "Cancel", "minor")}${!single && r.id && !["foods", "pricing"].includes(table) ? '<button type="button" id="remove">Delete</button>' : ""}</div></form>`;
    scrollTo(0, 0);
    if ($("#remove"))
      $("#remove").onclick = async () => {
        if (confirm("Delete this record and its associations?"))
          try {
            await api("save", { table, id: r.id, remove: true });
            location.reload();
          } catch (e) {
            toast(e.message);
          }
      };
    bind($("form"), async (values) => {
      const data = {},
        fd = new FormData($("form"));
      for (const [k, t] of Object.entries(fields[table])) {
        const v = values[k];
        if (t === "images" || t === "image") {
          let files = values["remove" + k]
            ? []
            : Array.isArray(r[k])
              ? [...r[k]]
              : r[k]
                ? [r[k]]
                : [];
          for (const file of fd.getAll(k))
            if (file.size) {
              if (file.size > 4194304)
                throw Error("Choose an image under 4 MB.");
              files.push((await api("upload", file)).url);
            }
          data[k] = t === "image" ? files.at(-1) || null : files;
        } else
          data[k] =
            t === "check"
              ? !!v
              : t === "categories" || t === "items"
                ? fd.getAll(k)
                : t === "money"
                  ? paise(v)
                  : !v
                    ? null
                    : t === "positive" || t === "integer"
                      ? Number(v)
                      : v;
      }
      await api("save", { table, id: r.id, data });
    });
  }
}
const when = (d) =>
  new Date(Date.parse(d) + 19800000)
    .toISOString()
    .slice(0, 16)
    .replace("T", " ");
function queue() {
  const cat = page !== "orders",
    list = db.requests.filter((r) => (r.kind === "catering") === cat),
    statuses = states[cat ? "catering" : "food"];
  const root = $("#workspace");
  root.innerHTML = `<div class="filters">${input("search", "search", "Customer, location or reference", "", "") + input("date", "date", "Scheduled date", "", "") + select("status", ["All", ...statuses])}</div>${cat ? "" : '<div class="actions"><button>All orders</button><button>Takeaway</button><button>Delivery</button></div>'}<div id="list"></div>`;
  let mode = "";
  function draw() {
    const search = $("[name=search]").value.toLowerCase(),
      date = $("[name=date]").value,
      status = $("[name=status]").value;
    $("#list").innerHTML =
      list
        .filter(
          (r) =>
            (!mode || r.kind === mode) &&
            (!date || date === r.customer.date) &&
            (status === "All" || r.status === status) &&
            (r.id + " " + Object.values(r.customer).join(" "))
              .toLowerCase()
              .includes(search),
        )
        .map(
          (r) =>
            `<div class="row">${h(r.customer.name)} · ${r.customer.date} · ${r.kind} · ${h(r.status)}<button data-id="${r.id}">Open</button></div>`,
        )
        .join("") || "No matching requests.";
  }
  document.querySelectorAll("#workspace .actions button").forEach(
    (b, i) =>
      (b.onclick = () => {
        mode = ["", "takeaway", "delivery"][i];
        draw();
      }),
  );
  $(".filters").oninput = draw;
  draw();
  $("#list").onclick = (e) => {
    if (e.target.dataset.id)
      detail(list.find((r) => r.id === e.target.dataset.id));
  };
}
function detail(r) {
  const cat = r.kind === "catering",
    v = r.versions[0]?.data,
    summary = r.summary;
  $("#workspace").innerHTML =
    `<h3>${h(label(r.kind))} · ${r.id}</h3>${entries(r.customer)}
 ${entries(Object.fromEntries(r.lines.map((l) => [l.name + " × " + l.units + " @ " + money(l.rate) + (cat ? " · serves " + l.capacity : ""), money(l.total)])))}
 ${entries(Object.fromEntries(Object.entries({ subtotal: summary.subtotal, ...summary.extras, tax: summary.tax, estimate: summary.total }).map(([k, n]) => [k, money(n)])))}
 ${r.versions.map((x, i) => `<article><h3>Revision ${r.versions.length - i} · ${x.data.approved ? "Approved" : "Draft"}</h3>${entries(Object.fromEntries(Object.entries(x.data).map(([k, n]) => [k, typeof n === "number" ? money(n) : n])))}${link("/api/pdf?id=" + x.id, "Download PDF")}</article>`).join("")}
 <h3>Timeline</h3>${db.activity
   .filter((a) => a.request === r.id)
   .map(
     (a) =>
       "<p>" + when(a.created) + " · " + h(a.action) + " " + h(a.note) + "</p>",
   )
   .join("")}
 <button id="print">Print</button><form>${select("status", states[cat ? "catering" : "food"], r.status) + input("note", "text", "Internal note", "", "")}
 ${cat ? field("revise", "check") + "<fieldset hidden><legend>New quotation revision · enter complete totals</legend>" + ["food", "services", "discount", "tax"].map((k) => field(k, "money", v?.[k] ?? { food: summary.total == null ? null : summary.subtotal, services: Object.entries(summary.extras).reduce((a, [k, n]) => a + (k === "discount" ? 0 : n), 0), discount: summary.extras.discount, tax: summary.tax }[k])).join("") + field("serviceDetails", "area", v?.serviceDetails) + field("notes", "area", v?.notes) + field("approved", "check") + "</fieldset>" : r.payment_status === "Paid" ? entries({ payment: r.payment_status, reference: r.transaction_reference }) : '<label><input type="checkbox" name="payment"> Record manually verified payment</label><fieldset hidden>' + field("amount", "money", summary.total) + field("provider", "text") + field("reference", "text") + "</fieldset>"}
 <button type=submit>Save update</button>${link(location.pathname, "Back", "minor")}</form>`;
  $("#print").onclick = () => print();
  const toggle = $("[name=payment],[name=revise]");
  if (toggle) toggle.onchange = () => ($("fieldset").hidden = !toggle.checked);
  bind($("form"), (values) =>
    api("update", {
      id: r.id,
      version: r.versions.length,
      status: values.status,
      note: values.note,
      revise: values.revise
        ? {
            food: paise(values.food),
            services: paise(values.services),
            discount: paise(values.discount),
            tax: paise(values.tax),
            serviceDetails: values.serviceDetails,
            notes: values.notes,
            approved: !!values.approved,
          }
        : null,
      payment: values.payment
        ? {
            amount: paise(values.amount),
            provider: values.provider,
            reference: values.reference,
          }
        : null,
    }),
  );
}
function reports() {
  const root = $("#workspace");
  root.innerHTML = `<div class="filters">${input("from", "date", "From", "", "") + input("to", "date", "To", "", "") + select("group", ["Daily", "Weekly", "Monthly"])}<button id="csv">Export CSV</button></div><div id="report"></div>`;
  function draw() {
    const from = $("[name=from]").value,
      to = $("[name=to]").value,
      group = $("[name=group]").value;
    const all = db.requests.filter(
      (r) =>
        (!from || when(r.created).slice(0, 10) >= from) &&
        (!to || when(r.created).slice(0, 10) <= to),
    );
    const orders = all.filter((r) => r.kind !== "catering"),
      events = all.filter((r) => r.kind === "catering"),
      popular = new Map(),
      categories = new Map(),
      periods = new Map();
    function add(m, k, n = 1) {
      m.set(k, (m.get(k) || 0) + n);
    }
    for (const r of orders) {
      let d = when(r.created).slice(0, 10);
      if (group === "Monthly") d = d.slice(0, 7);
      if (group === "Weekly") {
        const t = new Date(d);
        t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
        d = t.toISOString().slice(0, 10);
      }
      add(periods, d);
      for (const l of r.lines) {
        add(popular, l.name, l.units);
        for (const id of l.categories)
          add(
            categories,
            db.categories.find((k) => k.id === id)?.name || "Removed",
            l.units,
          );
      }
    }
    const metrics = {
      orders: orders.length,
      takeaway: orders.filter((r) => r.kind === "takeaway").length,
      delivery: orders.filter((r) => r.kind === "delivery").length,
      ...Object.fromEntries(
        states.food.map((k) => [
          k,
          orders.filter((r) => r.status === k).length,
        ]),
      ),
      completedSales: money(
        orders.reduce(
          (n, r) => n + (r.status === "Completed" ? r.summary.total : 0),
          0,
        ),
      ),
      enquiries: events.length,
      pendingQuotes: events.filter(
        (r) =>
          !r.versions[0]?.data.approved &&
          !["Rejected", "Cancelled"].includes(r.status),
      ).length,
      confirmedEvents: events.filter((r) => r.status === "Confirmed").length,
      approvedQuotes: events.filter((r) => r.versions[0]?.data.approved).length,
    };
    const chart = (m) =>
      [...m]
        .map(
          ([k, v]) =>
            `<div class="row">${h(k)}<meter value="${v}" max="${Math.max(...m.values())}"></meter>${v}</div>`,
        )
        .join("") || "No records";
    $("#report").innerHTML =
      page === "customers"
        ? [...new Map(all.map((r) => [r.customer.phone, r.customer])).values()]
            .map((c) =>
              entries({ customer: c.name, phone: c.phone, email: c.email }),
            )
            .join("") || "No customers yet."
        : grid(
            Object.entries(metrics).map(
              ([k, v]) =>
                "<article>" + label(k) + "<h3>" + v + "</h3></article>",
            ),
          ) +
          "<h3>" +
          group +
          " orders</h3>" +
          chart(periods) +
          "<h3>Popular dishes</h3>" +
          chart(new Map([...popular].sort((a, b) => b[1] - a[1]))) +
          "<h3>Category units</h3>" +
          chart(categories) +
          "<h3>Recent activity</h3>" +
          db.activity
            .slice(0, 12)
            .map((a) => "<p>" + when(a.created) + " " + h(a.action) + "</p>")
            .join("");
    $("#csv").onclick = () => {
      const rows = [
        [
          "Reference",
          "Created IST",
          "Customer",
          "Mobile",
          "Mode",
          "Status",
          "Estimate paise",
          "Latest quotation paise",
          "Approved",
          "Payment",
          "Items",
        ],
        ...all.map((r) => [
          r.id,
          when(r.created),
          r.customer.name,
          r.customer.phone,
          r.kind,
          r.status,
          r.summary.total,
          r.versions[0]?.data.total,
          r.versions[0]?.data.approved,
          r.payment_status,
          r.lines.map((l) => l.name + " x " + l.units).join(", "),
        ]),
      ];
      const csv = rows
        .map((row) =>
          row
            .map(
              (v) =>
                '"' +
                String(v ?? "")
                  .replace(/^\s*[=+@-]/, "'$&")
                  .replaceAll('"', '""') +
                '"',
            )
            .join(","),
        )
        .join("\r\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      a.download = "agam.csv";
      a.click();
      URL.revokeObjectURL(a.href);
    };
  }
  $(".filters").oninput = draw;
  draw();
}
function editor() {
  const all = pages(db);
  $("#workspace").innerHTML =
    `<p>${link("/admin/settings", "Local business, Google verification and analytics IDs", "minor")} · ${link("/admin/faq", "Edit FAQs", "minor")}</p>
 <label>Choose a page<select id="page">${Object.values(all)
   .map(
     (p) =>
       `<option value="${h(p.path)}">${h(p.path)} · ${h(p.heading)}</option>`,
   )
   .join("")}</select></label><div id="editor"></div>`;
  function render() {
    const path = $("#page").value,
      p = all[path],
      v = db.seo[path] || {};
    $("#editor").innerHTML =
      `<form><p>Leave a field blank to use the default. ${link(path, "Preview page", "minor")}</p>
 ${input("title", "text", "SEO title", v.title, 'placeholder="' + h(p.title) + '"')}
 <label>Meta description<textarea name="description" placeholder="${h(p.description)}">${h(v.description)}</textarea></label>
 <label>Visible page or service description<textarea name="body" rows="7" placeholder="${h(p.body || "")}">${h(v.body)}</textarea></label>
 ${input("canonical", "url", "Canonical override (HTTPS)", v.canonical, "")}
 ${input("image", "text", "Social image URL or local asset path", v.image, "")}
 ${input("alt", "text", "Image alt text", v.alt, "")}
 <label><input type="checkbox" name="noindex" ${v.noindex ? "checked" : ""}> Exclude from search and sitemap</label><button type="submit">Save SEO</button></form>`;
    bind($("#editor form"), (data) =>
      api("save", {
        table: "seo",
        path,
        data: { ...data, noindex: !!data.noindex },
      }),
    );
  }
  $("#page").onchange = render;
  render();
}
