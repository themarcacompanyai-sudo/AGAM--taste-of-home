// End-to-end checks against an isolated in-memory database.
// npm run test:browser          functional flows at three widths
// npm run test:layouts          adds the full device matrix
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
const site = "http://127.0.0.1:3178",
  password = crypto.randomUUID();
const server = spawn(process.execPath, ["server.js"], {
  env: {
    ...process.env,
    AGAM_TEST: "1",
    ADMIN_BOOTSTRAP_EMAIL: "test@example.org",
    DATABASE_URL: "",
    PORT: "3178",
    SITE_URL: site,
    LOCAL_ADMIN_PASSWORD: password,
  },
  stdio: ["ignore", "pipe", "inherit"],
});
const matrix = process.argv.includes("--matrix");
let browser;
try {
  await new Promise((resolve, reject) => {
    server.stdout.once("data", resolve);
    server.once("exit", () => reject(Error("Server exited")));
  });
  browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/google-chrome",
    args: ["--disable-dev-shm-usage", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const context = await browser.newContext({ reducedMotion: "reduce" });
  await context.addInitScript(() => sessionStorage.setItem("intro", "yes"));
  const p = await context.newPage();
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  const devices = [
    [320, 640], [360, 800], [375, 812], [390, 844], [414, 896], [430, 932],
    [768, 1024], [820, 1180], [844, 390], [1024, 768], [1280, 800], [1366, 768],
    [1440, 900], [1920, 1080], [2560, 1440],
  ];
  const issues = [];
  async function sweep() {
    const original = p.viewportSize();
    for (const [width, height] of devices) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(60);
      const issue = await p.evaluate(() => {
        const h = document.querySelector(".site-header"),
          l = h?.querySelector(".logo"),
          r = h?.querySelector(".tools");
        if (document.documentElement.scrollWidth > innerWidth)
          return "overflow " + document.documentElement.scrollWidth;
        if (h && l.getBoundingClientRect().right > r.getBoundingClientRect().left)
          return "logo collides with actions";
        const logo = l?.querySelector("img")?.getBoundingClientRect();
        if (logo && Math.abs(logo.width / logo.height - 3 / 1) > 0.03)
          return "logo distorted";
        if (document.querySelector("main img:not([alt])")) return "missing alt";
      });
      if (issue) issues.push([new URL(p.url()).pathname, width, issue]);
    }
    await p.setViewportSize(original);
  }
  const goto = async (path) => {
    await p.goto(site + path);
    await p.waitForSelector(".site-header,.a-shell,.a-login");
    if (matrix && p.viewportSize().width === 390) await sweep();
    const wide = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    assert.equal(wide, false, "horizontal overflow on " + path + " at " + p.viewportSize().width);
  };
  const fill = (k, v) => p.locator('[name="' + k + '"]').first().fill(v);
  const click = (t) => p.getByText(t, { exact: true }).first().click();

  // Public pages at phone, tablet and desktop widths.
  for (const width of [1440, 820, 390]) {
    await p.setViewportSize({ width, height: 900 });
    for (const path of [
      "/", "/takeaway", "/catering", "/catering/breakfast", "/catering/lunch",
      "/catering/snacks", "/catering/dinner", "/special-collections", "/gallery",
      "/contact", "/our-story", "/catering/menu", "/order-food", "/menu/breakfast",
      "/food/idli", "/cart",
    ])
      await goto(path);
  }
  // Delivery is retired: no page, no navigation link, permanent redirect.
  const old = await p.request.get(site + "/delivery", { maxRedirects: 0 });
  assert.equal(old.status(), 301);
  assert.equal(old.headers().location, "/takeaway");
  await goto("/");
  assert.equal(await p.locator('a[href="/delivery"]').count(), 0);
  for (const part of [".site-header", ".services", ".site-footer"])
    assert.doesNotMatch(await p.locator(part).innerText(), /deliver/i);
  // Story: four chapters, dish index buttons and the mobile drawer.
  assert.equal(await p.locator(".chapter").count(), 4);
  await p.setViewportSize({ width: 390, height: 844 });
  await goto("/");
  await p.locator("#toggle").click();
  await p.locator(".site-nav.open").waitFor();
  await p.keyboard.press("Escape");
  await p.locator(".site-nav.open").waitFor({ state: "detached" });
  await p.setViewportSize({ width: 1440, height: 900 });
  await goto("/order-food");
  await fill("search", "dosa");
  await p.getByRole("heading", { name: "Plain Dosa", exact: true }).waitFor();

  const api = p.request;
  const post = async (action, data, ok = true, req = api) => {
    const r = await req.post(site + "/api/" + action, { data, headers: { origin: site } });
    const result = await r.json();
    if (ok) assert.ok(r.ok(), action + " " + JSON.stringify(result));
    return { status: r.status(), ...result };
  };
  assert.equal((await api.get(site + "/api/admin")).status(), 401);
  await goto("/admin");
  await fill("email", "test@example.org");
  await fill("password", password);
  await click("Sign in");
  await p.waitForSelector(".a-shell");
  if (matrix) await sweep();
  const admin = async (req = api) => (await req.get(site + "/api/admin")).json();
  const db = await admin();
  assert.equal(db.me.role, "owner");
  assert.equal(db.foods.length, 160);

  await goto("/admin/seo");
  await p.selectOption("#page", "/food/idli");
  await fill("title", "Test title for Idli");
  await click("Save SEO");
  await p.getByText("SEO saved").waitFor();
  await goto("/food/idli");
  assert.equal(await p.title(), "Test title for Idli");
  await goto("/admin/faq");
  await fill("answer0", "Test answer");
  await click("Save changes");
  await p.getByText("Saved", { exact: true }).waitFor();
  await goto("/");
  assert.ok((await p.textContent("main")).includes("Test answer"));

  const food = db.foods.find((f) => f.name === "Idli");
  const dish = (changes) => ({
    ...Object.fromEntries(Object.keys(food).map((k) => [k, food[k]])),
    enabled: true, available: true, featured: true, special: false, archived: false,
    ...changes,
  });
  const strip = (f) => {
    const { id, slug, updated, model, price, batch, increment, minGuests, maxGuests, style, highlight, specialMenu, catering, ...rest } = f;
    return rest;
  };
  await post("save", { table: "foods", id: food.id, data: strip(dish({ takeaway: 1000 })) });
  await post("save", {
    table: "settings",
    data: { ...db.settings, open: "08:00", close: "20:00", slotMinutes: 30, prepMinutes: 10, taxPercent: 5 },
  });
  const sundal = db.foods.find((f) => f.name === "Sundal");
  await post("save", {
    table: "pricing",
    id: sundal.id,
    data: { catering: true, model: "batch", price: 250000, batch: 50, increment: null, minGuests: 20, maxGuests: 500, style: "", highlight: true, specialMenu: false },
  });
  for (const route of [
    "", "food", "categories", "catering-menu", "settings", "content", "visual",
    "gallery", "orders", "catering-requests", "reports", "customers",
    "special-collections", "staff", "activity",
  ])
    await goto("/admin/" + route);
  await goto("/admin/food#" + food.id);
  await p.getByRole("heading", { name: "Idli", exact: true }).waitFor();
  await goto("/admin/catering-menu#" + sundal.id);
  await p.getByText(/120 guests → prepares 150 servings/).waitFor();

  // Takeaway: browse, add, adjust quantity, checkout, review, submit.
  const date = new Date(Date.now() + 172800000).toISOString().slice(0, 10);
  await goto("/order-food");
  await fill("search", "Idli");
  await p.locator(".card").filter({ has: p.getByRole("heading", { name: "Idli", exact: true }) }).getByRole("button", { name: "Add to cart" }).click();
  await goto("/cart");
  await p.getByLabel("More").click();
  await p.getByLabel("Fewer").click();
  await click("Continue to checkout");
  await p.waitForSelector("#checkout");
  if (matrix) await sweep();
  await fill("name", "Test Customer");
  await fill("phone", "9999999999");
  await fill("date", date);
  await p.waitForFunction(() => document.querySelector("[name=time]").options.length > 0);
  await click("Review order");
  await click("Submit order");
  await p.waitForURL(/order-confirmation\//);
  await p.getByText(/AGM-T-\d{6}-/).waitFor();
  console.log("takeaway saved");

  // Catering: select dishes, event details, estimate PDF, submit.
  await goto("/catering/menu");
  for (const name of ["Idli", "Sundal"]) {
    await fill("search", name);
    await p.locator(".card").filter({ has: p.getByRole("heading", { name, exact: true }) }).getByRole("button", { name: "Select" }).click();
  }
  await goto("/catering/request");
  await fill("name", "Event Host");
  await fill("phone", "9876543210");
  await fill("date", date);
  await fill("time", "12:00");
  await fill("guests", "120");
  await fill("location", "Community hall");
  await fill("address", "1 Test Street");
  await fill("pin", "600100");
  await p.getByText("Estimated quotation").waitFor();
  const download = p.waitForEvent("download");
  await click("Download estimate (PDF)");
  assert.match((await download).suggestedFilename(), /estimate/);
  await click("Review request");
  await click("Submit request");
  await p.waitForURL(/catering\/confirmation\//);
  await p.getByText(/AGM-C-\d{6}-/).waitFor();
  console.log("catering saved");

  const { requests } = await admin();
  assert.equal(requests.length, 2);
  const r = requests.find((x) => x.kind === "catering");
  const line = r.lines.find((l) => l.name === "Sundal");
  assert.equal(line.units, 3); // ceil(120 / 50)
  assert.equal(line.capacity, 150);
  assert.equal(line.total, 750000);
  await post("update", {
    id: r.id,
    status: "Confirmed",
    version: 0,
    revise: {
      food: 750000,
      charges: [{ label: "Transport", amount: 200000 }, { label: "Service staff", amount: 300000 }],
      discount: 50000,
      tax: 60000,
      approved: true,
      serviceDetails: "Buffet service",
      notes: "",
    },
  });
  const rev = (await admin()).requests.find((x) => x.id === r.id).versions[0];
  assert.equal(rev.data.total, 750000 + 500000 + 60000 - 50000);
  const pdf = await api.get(site + "/api/pdf?id=" + rev.id);
  assert.equal((await pdf.body()).subarray(0, 4).toString(), "%PDF");
  await goto("/admin/catering-requests#" + r.id);
  await p.getByText("Revision 1").waitFor();

  const order = requests.find((x) => x.kind === "takeaway");
  assert.match(order.reference, /^AGM-T-/);
  await post("update", { id: order.id, status: "Ready for Pickup", note: "Packed" });
  await post("save", { table: "foods", id: food.id, data: strip(dish({ takeaway: 5000 })) });
  const saved = (await admin()).requests.find((x) => x.id === order.id);
  assert.equal(saved.lines[0].rate, 1000, "price snapshot is kept");
  assert.equal(saved.status, "Ready for Pickup");
  const bad = await post("submit", { id: crypto.randomUUID(), cart: { kind: "delivery", items: { [food.id]: 1 } }, customer: order.customer }, false);
  assert.equal(bad.status, 400);

  // Roles: a menu manager can edit dishes but not orders, content or staff.
  await post("save", { table: "staff", data: { email: "menu@example.org", name: "Menu", role: "menu_manager", active: true, password: "menu-password-123" } });
  const staffCtx = await browser.newContext();
  const sreq = staffCtx.request;
  const me = await post("login", { email: "menu@example.org", password: "menu-password-123" }, true, sreq);
  assert.ok(me.ok);
  const sdb = await admin(sreq);
  assert.equal(sdb.me.role, "menu_manager");
  assert.equal(sdb.requests.length, 0, "menu manager sees no customer requests");
  await post("save", { table: "foods", id: food.id, data: strip(dish({ takeaway: 5500 })) }, true, sreq);
  assert.equal((await post("update", { id: order.id, status: "Completed" }, false, sreq)).status, 403);
  assert.equal((await post("save", { table: "content", data: db.content }, false, sreq)).status, 403);
  assert.equal((await post("save", { table: "staff", data: { email: "x@example.org", role: "owner", active: true, password: "another-password-1" } }, false, sreq)).status, 403);
  assert.equal((await sreq.get(site + "/api/pdf?id=" + rev.id)).status(), 403);
  await staffCtx.close();
  const self = (await admin()).staff.find((x) => x.email === "test@example.org");
  assert.match((await post("save", { table: "staff", id: self.id, data: { email: self.email, role: "admin", active: true, password: "" } }, false)).error, /own owner access/);

  // Deleting: dishes with history must be archived; unused dishes can be removed.
  assert.match((await post("save", { table: "foods", id: food.id, remove: true }, false)).error, /Archive/);
  const unused = db.foods.find((f) => f.name === "Yam Fry");
  await post("save", { table: "foods", id: unused.id, remove: true });
  assert.ok(!(await admin()).foods.some((f) => f.id === unused.id));

  const category = await post("save", { table: "categories", data: { name: "Test category", active: true, featured: false } });
  const cat = (await admin()).categories.find((x) => x.name === "Test category");
  await post("save", { table: "categories", id: cat.id, remove: true });
  await post("save", { table: "events", data: { title: "test", category: "Wedding", date: "2020-01-01", published: true, publishGuests: false, guests: 40, images: [] } });
  await post("save", { table: "collections", data: { title: "expired", kind: "Festival menu", start: "2020-01-01", end: "2020-01-02", items: [food.id], active: true } });
  await post("save", { table: "visual", data: { enable3d: true, animations: true, reducedEffects: false, heroMode: "3d", platterModel: null } });
  const live = await (await api.get(site + "/api/catalog")).json();
  assert.equal(live.collections.length, 0);
  assert.equal(live.events[0].guests, null);
  assert.equal(live.foods.some((f) => "delivery" in f), false);
  const headers = { origin: site, "Content-Type": "application/octet-stream" };
  const image = await api.post(site + "/api/upload", { headers, data: await readFile("public/assets/logo.png") });
  assert.ok(image.ok());
  const fake = await api.post(site + "/api/upload?kind=model", { headers, data: Buffer.from("not a model") });
  assert.equal(fake.status(), 400);
  const json = Buffer.from('{"asset":{"version":"2.0"}}  ');
  const glb = Buffer.alloc(12 + 8 + json.length);
  glb.write("glTF", 0);
  glb.writeUInt32LE(2, 4);
  glb.writeUInt32LE(glb.length, 8);
  glb.writeUInt32LE(json.length, 12);
  glb.write("JSON", 16);
  json.copy(glb, 20);
  assert.ok((await api.post(site + "/api/upload?kind=model", { headers, data: glb })).ok());

  await post("logout", {});
  assert.equal((await api.get(site + "/api/admin")).status(), 401);

  // Motion on: intro can be skipped and the story progresses with scrolling.
  const motion = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  motion.on("pageerror", (e) => errors.push(e.message));
  await motion.goto(site + "/");
  // The intro may already have ended (headless video), otherwise skip it.
  await motion.locator("#skip").click({ timeout: 1500 }).catch(() => {});
  await motion.locator("#intro").waitFor({ state: "hidden" });
  await motion.evaluate(() => {
    const c = document.querySelector(".chapter");
    scrollTo(0, c.offsetTop + (c.offsetHeight - innerHeight) * 0.5);
  });
  await motion.waitForFunction(() => document.querySelector(".chapter .count-label").textContent !== "01");
  // Software WebGL (headless SwiftShader) keeps the photograph instead of a slow 3D loop.
  await motion.waitForTimeout(2500);
  assert.equal(await motion.locator("canvas").count(), 0);
  assert.equal(await motion.evaluate(() => document.documentElement.classList.contains("gl-ready")), false);
  // Forcing 3D attaches the single platter canvas once the page has settled.
  await motion.evaluate(() => localStorage.setItem("agam-gl", "force"));
  await motion.goto(site + "/");
  await motion.locator("#intro").waitFor({ state: "hidden" });
  await motion.locator(".plate-box canvas").waitFor({ state: "attached", timeout: 20000 });
  assert.equal(await motion.locator("canvas").count(), 1);
  console.log("layout issues", issues.slice(0, 10));
  assert.equal(issues.length, 0);
  assert.deepEqual(errors, []);
  console.log("Browser tests passed");
} finally {
  await browser?.close();
  server.kill();
}
