// Regenerates the screenshots in reports/ from an isolated in-memory server.
// node tests/preview.mjs   (Chrome required; WebGL uses the software renderer)
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
const site = "http://127.0.0.1:3179";
await mkdir("reports", { recursive: true });
const server = spawn(process.execPath, ["server.js"], {
  env: { ...process.env, AGAM_TEST: "1", DATABASE_URL: "", PORT: "3179", SITE_URL: site },
  stdio: ["ignore", "pipe", "inherit"],
});
await new Promise((r) => server.stdout.once("data", r));
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/google-chrome",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  for (const [viewport, width, height] of [
    ["mobile", 390, 844],
    ["tablet", 820, 1180],
    ["desktop", 1440, 900],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 1000 });
    // Headless Chrome renders WebGL in software, which the site sends to the photo fallback; force 3D for screenshots.
    await page.addInitScript(() => (sessionStorage.setItem("intro", "yes"), localStorage.setItem("agam-gl", "force")));
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const shot = (name) =>
      page.screenshot({ path: "reports/" + viewport + "-" + name + ".jpg", quality: 82 });
    await page.goto(site + "/");
    await page.waitForSelector(".hero");
    await page.waitForTimeout(2500);
    await shot("home");
    // Each chapter halfway through its scroll, so the platter arrangement and a dish are active.
    for (let i = 0; i < 4; i++) {
      await page.locator(".chapter").nth(i).evaluate((el) => {
        const mobile = innerWidth <= 900;
        scrollTo({ top: el.offsetTop + (mobile ? 420 : (el.offsetHeight - innerHeight) * 0.35), behavior: "instant" });
      });
      await page.waitForTimeout(5000);
      await shot("story" + (i + 1));
    }
    for (const path of ["/order-food", "/catering", "/food/masala-dosa"]) {
      await page.goto(site + path);
      await page.waitForSelector(".site-header");
      await page.waitForTimeout(1500);
      await shot(path.split("/").pop());
      assert.equal(await page.locator("main h1").count(), 1, path);
    }
    assert.deepEqual(errors, []);
    console.log(viewport, "captured");
    await page.close();
  }
} finally {
  await browser.close();
  server.kill();
}
