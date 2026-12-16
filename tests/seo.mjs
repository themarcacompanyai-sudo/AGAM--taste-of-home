import { chromium } from "playwright";
let browser;
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
const site = "http://127.0.0.1:3182";
const server = spawn(process.execPath, ["server.js"], {
  env: {
    ...process.env,
    AGAM_TEST: "1",
    DATABASE_URL: "",
    PORT: "3182",
    SITE_URL: site,
  },
  stdio: ["ignore", "pipe", "inherit"],
});
try {
  await new Promise((resolve, reject) => {
    server.stdout.once("data", resolve);
    server.once("exit", () => reject(Error("Server exited")));
  });
  const get = async (path) => {
    const r = await fetch(new URL(path, site));
    assert.equal(r.status, 200, path);
    return r.text();
  };
  assert.match(await get("/robots.txt"), /Disallow: \/admin[\s\S]+sitemap.xml/);
  browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/google-chrome",
  });
  const page = await browser.newPage({
    viewport: { width: 360, height: 800 },
    reducedMotion: "reduce",
  });
  const urls = await page.evaluate(
    (xml) =>
      Array.from(
        new DOMParser()
          .parseFromString(xml, "application/xml")
          .querySelectorAll("urlset url loc"),
        (e) => e.textContent,
      ),
    await get("/sitemap.xml"),
  );
  assert.equal(urls.length, 177);
  const titles = new Set(),
    descs = new Set(),
    links = new Set(),
    images = new Set();
  for (const url of urls) {
    const response = await page.goto(url);
    await page.waitForSelector("header");
    const info = await page.evaluate(
      (source) => {
        const doc = new DOMParser().parseFromString(source, "text/html");
        const meta = (k) =>
          doc.querySelector('meta[name="' + k + '"],meta[property="' + k + '"]')
            ?.content;
        return {
          canonical: doc.querySelector("link[rel=canonical]")?.href,
          headings: [doc, document].map((d) => d.querySelectorAll("h1").length),
          social: [
            "twitter:card",
            "twitter:title",
            "twitter:image",
            "twitter:description",
            "og:url",
            "og:title",
            "og:image",
            "og:description",
          ].every(meta),
          title: doc.title,
          description: meta("description"),
          overflow: document.documentElement.scrollWidth > innerWidth,
          data: JSON.parse(
            doc.querySelector('script[type="application/ld+json"]').textContent,
          ),
          links: [doc, document].flatMap((d) =>
            Array.from(d.links, (a) => a.getAttribute("href")),
          ),
          images: [
            meta("og:image"),
            ...Array.from(document.images, (i) => i.src),
          ],
          alt: Array.from(document.images).every((i) => i.hasAttribute("alt")),
        };
      },
      await response.text(),
    );
    assert.equal(info.canonical, url);
    assert.deepEqual(info.headings, [1, 1], url);
    assert.ok(info.social && info.alt && !info.overflow, url);
    const { title, description: desc, data } = info;
    assert.ok(title && desc && !titles.has(title) && !descs.has(desc), url);
    titles.add(title);
    descs.add(desc);
    for (const l of info.links) if (l.startsWith("/")) links.add(l);
    for (const i of info.images) images.add(i);
    assert.equal(data["@context"], "https://schema.org");
    const graph = data["@graph"];
    assert.ok(graph[0]["@type"].includes("FoodEstablishment"));
    assert.ok(!graph.some((x) => x["@type"] === "Product"));
    if (url !== site + "/")
      assert.equal(
        graph
          .find((x) => x["@type"] === "BreadcrumbList")
          .itemListElement.at(-1).item,
        url,
      );
  }
  await browser.close();
  for (const url of [...links, ...images])
    if (!urls.includes(new URL(url, site).href)) await get(url);
  for (const url of urls.slice(1))
    assert.ok(links.has(new URL(url).pathname), url);
  for (const path of [
    "/cart",
    "/checkout",
    "/catering/request",
    "/admin",
    "/order-food?mode=takeaway",
  ])
    await get(path);
  assert.equal(
    (await fetch(site + "/delivery", { redirect: "manual" })).status,
    301,
  );
  for (const path of ["/missing", "/food/none", "/menu/no"])
    assert.equal((await fetch(site + path)).status, 404);
  assert.equal(
    (await fetch(site + "/menu", { redirect: "manual" })).status,
    301,
  );
  console.log({ pages: urls.length, links: links.size, images: images.size });
  if (process.argv.includes("--lighthouse")) {
    const { default: lighthouse } = await import("lighthouse");
    const { launch } = await import("chrome-launcher");
    const chrome = await launch({
      chromePath: "/usr/bin/google-chrome",
      chromeFlags: ["--headless", "--no-sandbox", "--disable-dev-shm-usage"],
    });
    try {
      for (const path of ["/", "/catering/breakfast"]) {
        const { lhr } = await lighthouse(site + path, {
          port: chrome.port,
          onlyCategories: ["performance", "accessibility", "seo"],
          logLevel: "error",
        });
        const scores = Object.fromEntries(
          Object.entries(lhr.categories).map(([k, v]) => [k, v.score]),
        );
        const failures = Object.values(lhr.audits)
          .filter((v) => v.score === 0)
          .map((v) => v.id);
        console.log(path, scores, failures);
        await writeFile(
          "/tmp/agam-lh-" + (path === "/" ? "home" : "service") + ".json",
          JSON.stringify(lhr),
        );
      }
    } finally {
      await chrome.kill();
    }
  }
} finally {
  await browser?.close();
  server.kill();
}
