import { chromium } from "playwright";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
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
let browser;
try {
  await new Promise((resolve, reject) => {
    server.stdout.once("data", resolve);
    server.once("exit", () => reject(Error("Server exited")));
  });
  browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/google-chrome",
    args: ["--disable-dev-shm-usage"],
  });
  const p = await browser.newPage({ reducedMotion: "reduce" });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  const devices = [
    [320, 640],
    [360, 800],
    [375, 812],
    [390, 844],
    [393, 852],
    [414, 896],
    [430, 932],
    [480, 900],
    [600, 900],
    [768, 1024],
    [820, 1180],
    [834, 1194],
    [1024, 768],
    [844, 390],
    [1180, 820],
    [1280, 800],
    [1366, 768],
    [1440, 900],
    [1536, 864],
    [1600, 900],
    [1920, 1080],
    [2560, 1440],
    [3840, 2160],
  ];
  const issues = [];
  async function sweep() {
    const original = p.viewportSize();
    for (const [width, height] of devices) {
      await p.setViewportSize({ width, height });
      const issue = await p.evaluate(() => {
        const h = document.querySelector("header"),
          l = h?.querySelector(".logo"),
          r = h?.querySelector(".tools");
        if (document.documentElement.scrollWidth > innerWidth)
          return "overflow " + document.documentElement.scrollWidth;
        if (
          h &&
          l.getBoundingClientRect().right > r.getBoundingClientRect().left
        )
          return "collision";
        if (document.querySelector("main img:not([alt])")) return "missing alt";
      });
      if (issue) issues.push([new URL(p.url()).pathname, width, issue]);
    }
    await p.setViewportSize(original);
  }
  const goto = async (path) => {
    await p.goto(site + path);
    await p.waitForSelector("header,form,.admin");
    if (
      process.argv.includes("--matrix") &&
      p.viewportSize().width === 390 &&
      (await p.locator("#intro").isHidden())
    )
      await sweep();
    if (
      await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)
    )
      console.log(
        await p.evaluate(() =>
          Array.from(document.querySelectorAll("*"))
            .filter((el) => el.getBoundingClientRect().right > innerWidth)
            .map((el) => el.className)
            .slice(0, 10),
        ),
      );
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      false,
      path,
    );
  };
  const fill = (k, v) => p.locator('[name="' + k + '"]').fill(v);
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  for (const width of [1440, 820, 390]) {
    await p.setViewportSize({ width, height: 900 });
    await goto("/");
    await p.screenshot({ path: "/tmp/agam" + width + ".png" });
    for (const path of [
      "/takeaway",
      "/delivery",
      "/catering/breakfast",
      "/catering/lunch",
      "/catering/snacks",
      "/catering/dinner",
      "/special-collections",
      "/gallery",
      "/contact",
      "/our-story",
      "/catering",
      "/catering/menu",
      "/order-food",
      "/menu/breakfast",
      "/food/idli",
      "/cart",
    ])
      await goto(path);
  }
  await goto("/");
  await p.locator("#toggle").click();
  await p.locator("nav.open").waitFor();
  await p.keyboard.press("Escape");
  await p.locator(".chapter").first().getByLabel("Next dish").click();
  await p
    .locator(".chapter")
    .first()
    .getByText("Mini Idli", { exact: true })
    .waitFor();
  await fillSearch();
  async function fillSearch() {
    await goto("/order-food");
    await fill("search", "dosa");
    await p.getByText("Plain Dosa", { exact: true }).waitFor();
  }
  const api = p.request;
  const post = async (action, data) => {
    const r = await api.post(site + "/api/" + action, {
      data,
      headers: { origin: site },
    });
    const result = await r.json();
    assert.ok(r.ok(), JSON.stringify(result));
    return result;
  };
  assert.equal((await api.get(site + "/api/admin")).status(), 401);
  await goto("/admin");
  await fill("email", "test@example.org");
  await fill("password", password);
  await click("Sign in");
  await p.waitForSelector(".admin");
  if (process.argv.includes("--matrix")) await sweep();
  const admin = async () => (await api.get(site + "/api/admin")).json();
  const db = await admin();
  await goto("/admin/seo");
  await p.selectOption("#page", "/food/idli");
  await fill("title", "Test title for Idli");
  await click("Save SEO");
  await p.waitForLoadState("networkidle");
  await goto("/food/idli");
  assert.equal(await p.title(), "Test title for Idli");
  await goto("/admin/faq");
  await fill("answer0", "Test answer");
  await click("Save changes");
  await p.waitForLoadState("networkidle");
  await goto("/");
  assert.ok((await p.textContent("main")).includes("Test answer"));
  assert.equal(db.foods.length, 160);
  const food = db.foods.find((f) => f.name === "Idli");
  await post("save", {
    table: "foods",
    id: food.id,
    data: {
      ...food,
      takeaway: 1000,
      delivery: 1500,
      enabled: true,
      available: true,
      featured: true,
      special: false,
      archived: false,
    },
  });
  await post("save", {
    table: "settings",
    data: {
      ...db.settings,
      open: "08:00",
      close: "20:00",
      slotMinutes: 30,
      prepMinutes: 10,
      taxPercent: 0,
    },
  });
  await post("save", {
    table: "areas",
    data: {
      pin: "600001",
      location: "Test",
      fee: 500,
      minimum: 1000,
      minutes: 20,
      active: true,
    },
  });
  for (const route of [
    "food",
    "categories",
    "catering-menu",
    "settings",
    "content",
    "gallery",
    "areas",
    "orders",
    "catering-requests",
    "quotations",
    "reports",
    "customers",
    "special-collections",
  ])
    await goto("/admin/" + route);
  const date = new Date(Date.now() + 172800000).toISOString().slice(0, 10);
  for (const kind of ["takeaway", "delivery", "catering"]) {
    const cat = kind === "catering";
    await goto(cat ? "/catering/menu" : "/order-food?mode=" + kind);
    await fill("search", "Idli");
    await p
      .locator("article")
      .filter({ has: p.getByRole("heading", { name: "Idli", exact: true }) })
      .getByRole("button", { name: "Add +" })
      .click();
    if (cat) {
      await fill("search", "Sundal");
      await click("Add +");
    }
    await goto(cat ? "/catering/request" : "/cart");
    if (!cat) {
      await click("+");
      await p.waitForLoadState("networkidle");
      await click("−");
      await p.waitForLoadState("networkidle");
      await click("Continue to checkout");
      await p.waitForSelector("#checkout");
      if (process.argv.includes("--matrix")) await sweep();
    }
    await fill("name", "Test");
    await fill("phone", "9999999999");
    await fill("date", date);
    if (kind !== "takeaway") {
      await fill("address", "Test address");
      await fill("pin", "600001");
    }
    if (cat) {
      await fill("guests", "120");
      await fill("location", "Test");
      await fill("time", "12:00");
    }
    await click("Review request");
    await click("Submit request");
    await p.waitForURL(/confirmation\//);
    await p.waitForSelector("header");
    if (process.argv.includes("--matrix")) await sweep();
    console.log(kind, "saved");
  }
  const { requests } = await admin();
  assert.equal(requests.length, 3);
  const r = requests.find((r) => r.kind === "catering");
  await post("update", {
    id: r.id,
    status: "Confirmed",
    version: 0,
    revise: {
      food: 10000,
      services: 2000,
      discount: 100,
      tax: 300,
      approved: true,
      serviceDetails: "test",
      notes: "",
    },
  });
  const rev = (await admin()).requests.find((x) => x.id === r.id).versions[0];
  const pdf = await api.get(site + "/api/pdf?id=" + rev.id);
  assert.equal((await pdf.body()).subarray(0, 4).toString(), "%PDF");
  const order = requests.find((x) => x.kind === "takeaway");
  await post("update", { id: order.id, status: "Confirmed", note: "Checked" });
  await post("save", {
    table: "foods",
    id: food.id,
    data: {
      ...food,
      takeaway: 5000,
      delivery: 1500,
      enabled: true,
      available: true,
      featured: true,
      special: false,
      archived: false,
    },
  });
  const saved = (await admin()).requests.find((x) => x.id === order.id);
  assert.equal(saved.lines[0].rate, 1000);
  assert.equal(saved.status, "Confirmed");
  await post("update", {
    id: r.id,
    status: "Confirmed",
    version: 1,
    revise: { ...rev.data, food: 15000 },
  });
  const revisions = (await admin()).requests.find(
    (x) => x.id === r.id,
  ).versions;
  assert.equal(revisions.length, 2);
  assert.equal(revisions[1].data.food, 10000);
  const headers = { origin: site };
  const bad = await api.post(site + "/api/submit", {
    headers,
    data: {
      id: crypto.randomUUID(),
      cart: { kind: "delivery", items: { [food.id]: 1 } },
      customer: { ...order.customer, address: "test", pin: "600099" },
    },
  });
  assert.match((await bad.json()).error, /unavailable/);
  const created = await post("save", {
    table: "categories",
    data: { name: "Test category", active: true, featured: false },
  });
  const category = (await admin()).categories.find(
    (x) => x.name === "Test category",
  );
  await post("save", { table: "categories", id: category.id, remove: true });
  await post("save", {
    table: "events",
    data: {
      title: "test",
      category: "test",
      date: "2020-01-01",
      published: true,
      publishGuests: false,
      guests: 40,
      images: [],
    },
  });
  await post("save", {
    table: "collections",
    data: {
      title: "expired",
      start: "2020-01-01",
      end: "2020-01-02",
      items: [food.id],
      active: true,
    },
  });
  const live = await (await api.get(site + "/api/catalog")).json();
  assert.equal(live.collections.length, 0);
  assert.equal(live.events[0].guests, null);
  const upload = await api.post(site + "/api/upload", {
    headers: { ...headers, "Content-Type": "application/octet-stream" },
    data: await (
      await import("node:fs/promises")
    ).readFile("public/assets/logo.png"),
  });
  assert.ok(upload.ok());
  await post("logout", {});
  assert.equal((await api.get(site + "/api/admin")).status(), 401);
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await goto("/");
  assert.equal(await p.locator("#intro img").count(), 0);
  await p.locator("#skip").click();
  await p.locator("#intro").waitFor({ state: "hidden" });
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.locator(".pinned").first().waitFor();
  await p.evaluate(() =>
    scrollTo({
      top: document.querySelector(".chapter").offsetTop + 400,
      behavior: "instant",
    }),
  );
  await p.waitForFunction(
    () => !document.querySelector(".dish-frame").inert === false,
  );
  await p.mouse.wheel(0, 480);
  await p.waitForTimeout(600);
  await p.screenshot({ path: "/tmp/agam-story.png" });
  console.log("layout issues", issues.slice(0, 10));
  assert.equal(issues.length, 0);
  assert.deepEqual(errors, []);
  console.log("Browser tests passed");
} finally {
  await browser?.close();
  server.kill();
}
