import { pages, faq } from "../public/pages.js";
import { readFile } from "node:fs/promises";
const escape = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const a = (url, name, cls = "") =>
  `<a class="${cls}" href="${escape(url)}">${escape(name)}</a>`;
const anchor = (p) => a(p.path, p.heading);
const links = (list) =>
  '<div class="related">' + list.map(anchor).join("") + "</div>";
const paragraphs = (s) =>
  String(s || "")
    .split("\n")
    .filter(Boolean)
    .map((t) => "<p>" + escape(t) + "</p>")
    .join("");
function render(p, db, all, trail) {
  const { path, body, heading, action, target, meal } = p;
  const meals = Object.values(all).filter(
    (k) => k.meal && k.path.startsWith("/catering/"),
  );
  const category = db.categories.find(
    (k) => k.slug === meal || path === "/menu/" + k.slug,
  );
  const food = db.foods.find((f) => path === "/food/" + f.slug);
  const guide = path === "/" || path === "/catering";
  const crumbs =
    trail.length > 1
      ? '<div class="crumbs" aria-label="Breadcrumb">' +
        trail.slice(0, -1).map(anchor).join(" / ") +
        " / " +
        escape(heading) +
        "</div>"
      : "";
  const group = (name, list) =>
    list.length ? "<h2>" + name + "</h2>" + links(list) : "";
  const tag = "h1";
  let content =
    crumbs + `<${tag}>${escape(heading)}</${tag}>` + paragraphs(body);
  if (action && path !== "/catering")
    content = `<div class="split"><div>${content}${a(target, action, "btn")}</div><img src="${escape(p.image)}" alt="${escape(p.alt)}" width="621" height="621" fetchpriority="high"></div>`;
  if (path === "/")
    content +=
      paragraphs(p.description) +
      links(
        [
          "/order-food",
          "/takeaway",
          "/catering",
          "/special-collections",
          "/our-story",
          "/gallery",
          "/contact",
        ].map((x) => all[x]),
      ) +
      "<h2>Frequently asked questions</h2>" +
      faq
        .map(
          ([q, v], i) =>
            "<details><summary>" +
            escape(q) +
            "</summary>" +
            paragraphs(db.faq["answer" + i] || v) +
            "</details>",
        )
        .join("");
  if (path === "/catering")
    content += a(target, action, "btn") + group("Plan each meal", meals);
  if (path === "/special-collections")
    content += db.collections.length
      ? db.collections
          .map(
            (c) =>
              "<h2>" +
              a("/order-food?collection=" + c.id, c.title) +
              "</h2>" +
              paragraphs(c.description),
          )
          .join("")
      : "<p>No special collections are currently available.</p>";
  if (path === "/order-food" || path === "/takeaway")
    content +=
      group(
        "Browse by meal",
        db.categories.map((k) => all["/menu/" + k.slug]),
      ) +
      links(
        ["/takeaway", "/special-collections"]
          .filter((x) => x !== path)
          .map((x) => all[x]),
      );
  if (category && (path.startsWith("/menu/") || meals.includes(p))) {
    const dishes = db.foods.filter(
      (f) =>
        f.categories.includes(category.id) &&
        (!meal || (f.catering && f.available)),
    );
    content += group(
      meal ? "Dishes to consider" : "All dishes in this category",
      dishes.map((f) => all["/food/" + f.slug]),
    );
    if (meal)
      content +=
        "<p>Select dishes, enter your guest count and check the serving quantities. Add your date and venue to request an estimate. AGAM confirms availability and final pricing.</p>";
  }
  if (food)
    content += links(
      db.categories
        .filter((k) => food.categories.includes(k.id))
        .map((k) => all["/menu/" + k.slug]),
    );
  if (path.startsWith("/catering"))
    content +=
      '<div class="actions">' +
      a("/catering/request", "Review your catering selection", "minor") +
      a("/contact", "Contact AGAM", "minor") +
      "</div>";
  else if (path !== "/")
    content += links(
      ["/catering", "/contact"].filter((x) => x !== path).map((x) => all[x]),
    );
  return '<section class="guide">' + content + "</section>";
}
export async function documentPage(url, origin, db, res) {
  const path = url.pathname,
    all = db ? pages(db) : {},
    p = all[path],
    s = db?.settings || {};
  const abs = (x) => new URL(x, origin).href;
  if (path === "/sitemap.xml")
    return (
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      Object.values(all)
        .filter((v) => !v.noindex && abs(v.canonical) === abs(v.path))
        .map((v) => "<url><loc>" + escape(abs(v.path)) + "</loc></url>")
        .join("") +
      "</urlset>"
    );
  const title = p?.title || "AGAM Taste of Home",
    desc = p?.description || "AGAM Taste of Home in Perumbakkam, Chennai.",
    canonical = abs(p?.canonical || path),
    image = abs(p?.image || "/assets/logo.png");
  const meta = (name, v) =>
    `<meta ${name.startsWith("og:") ? "property" : "name"}="${name}" content="${escape(v)}">`;
  let html = await readFile("public/shell.html", "utf8");
  let extra = "",
    content = "";
  if (p) {
    const brand = origin + "/#business",
      trail = [all["/"]];
    if (path.startsWith("/catering/")) trail.push(all["/catering"]);
    if (
      /^\/(menu|food)\//.test(path) ||
      path === "/takeaway"
    )
      trail.push(all["/order-food"]);
    if (path !== "/") trail.push(p);
    const graph = [
      {
        "@type": ["Organization", "FoodEstablishment"],
        "@id": brand,
        name: "AGAM Taste of Home",
        url: origin + "/",
        logo: origin + "/assets/agam-logo-final.png",
        address: {
          "@type": "PostalAddress",
          addressLocality: "Perumbakkam, Chennai",
          addressRegion: "Tamil Nadu",
          addressCountry: "IN",
        },
        telephone: s.phone || undefined,
        sameAs: [s.businessProfile, s.facebook, s.instagram].filter(Boolean),
      },
      {
        "@type": "WebSite",
        url: origin + "/",
        name: "AGAM Taste of Home",
        publisher: { "@id": brand },
      },
    ];
    if (trail.length > 1)
      graph.push({
        "@type": "BreadcrumbList",
        itemListElement: trail.map((v, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: v.heading,
          item: abs(v.path),
        })),
      });
    if (p.action)
      graph.push({
        "@type": "Service",
        name: p.heading,
        description: p.description,
        provider: { "@id": brand },
        url: canonical,
      });
    const product = db.foods.find((f) => path === "/food/" + f.slug);
    if (
      product?.enabled &&
      product.description &&
      product.image &&
      product.takeaway > 0
    )
      graph.push({
        "@type": "Product",
        name: product.name,
        description: product.description,
        image: abs(product.image),
        offers: ["takeaway"].map((k) => ({
            "@type": "Offer",
            name: k,
            price:
              Math.trunc(product[k] / 100) +
              "." +
              String(product[k] % 100).padStart(2, "0"),
            priceCurrency: "INR",
            availability:
              "https://schema.org/" +
              (product.available ? "InStock" : "OutOfStock"),
            url: canonical,
          })),
      });
    extra =
      '<script type="application/ld+json">' +
      JSON.stringify({
        "@context": "https://schema.org",
        "@graph": graph,
      }).replaceAll("<", "\\u003c") +
      "</script>";
    content = render(p, db, all, trail);
    extra +=
      '<script type="application/json" id="catalog-data">' +
      JSON.stringify(db).replaceAll("<", "\\u003c") +
      "</script>";
    if (s.googleVerification)
      extra += meta("google-site-verification", s.googleVerification);
    if (path === "/")
      extra +=
        '<link rel="preload" as="image" fetchpriority="high" href="' +
        escape(db.content.hero === "/assets/agam-food-celebration-thali.webp" && db.visual?.heroMode !== "3d" ? "/assets/agam-food-feast.webp" : db.content.hero || p.image) +
        '">';
  } else if (
    !/^\/(admin(\/.*)?|cart|checkout|catering\/request|(order-confirmation|catering\/confirmation)\/[0-9a-f-]{36})$/.test(
      path,
    )
  ) {
    res.statusCode = 404;
    content = "<h1>Page not found</h1>";
  }
  const tags = Object.entries({
    description: desc,
    robots: p && !p.noindex ? "index,follow" : "noindex,follow",
    "og:type": "website",
    "og:url": canonical,
    "og:title": title,
    "og:description": desc,
    "og:image": image,
    "og:image:alt": p?.alt || title,
    "twitter:card": "summary_large_image",
    "twitter:title": title,
    "twitter:description": desc,
    "twitter:image": image,
  })
    .map(([k, v]) => meta(k, v))
    .join("");
  return html
    .replace(
      /<title>[\s\S]*?<\/head>/,
      () =>
        "<title>" +
        escape(title) +
        "</title>" +
        tags +
        '<link rel="canonical" href="' +
        escape(canonical) +
        '"><link rel="preload" href="/fonts/cormorant.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/manrope.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/style.css?v=white1"><meta name="theme-color" content="#10291b">' +
        extra +
        "</head>",
    )
    .replace("</main>", () => '<div id="guide">' + content + "</div></main>");
}
