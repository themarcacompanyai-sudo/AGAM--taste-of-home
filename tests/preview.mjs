import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
await mkdir("reports", { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
});
try {
  for (const [viewport, width, height] of [
    ["mobile", 390, 844],
    ["tablet", 820, 1180],
    ["desktop", 1440, 900],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 1000,
    });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://localhost:3000");
    await page.waitForSelector("#intro video");
    await page.waitForFunction(
      () => document.querySelector("video").currentTime > 1,
    );
    assert.equal(await page.locator("#intro img").count(), 0);
    const shot = async (name) =>
      page.screenshot({
        path: "reports/" + viewport + "-" + name + ".jpg",
        quality: 88,
      });
    await shot("intro");
    if (width === 390) await page.tap("#skip");
    await page.waitForSelector("#intro", { state: "hidden" });
    await page.waitForTimeout(400);
    await shot("home");
    if (width < 1000) {
      await page.tap("#toggle");
      await page.waitForSelector("nav.open");
      await page.tap("#toggle");
      await page
        .locator(".chapter")
        .first()
        .evaluate((el) =>
          scrollTo({ top: el.offsetTop - 120, behavior: "instant" }),
        );
      await page.waitForTimeout(400);
      await shot("story");
      await page.locator(".chapter").first().getByLabel("Next dish").tap();
      await page
        .locator(".chapter")
        .first()
        .getByText("Mini Idli", { exact: true })
        .waitFor();
    } else {
      await page.waitForSelector(".pinned");
      for (let i = 0; i < 4; i++) {
        await page
          .locator(".chapter")
          .nth(i)
          .evaluate((el) =>
            scrollTo({ top: el.offsetTop + 250, behavior: "instant" }),
          );
        await page.waitForTimeout(650);
        await shot("story" + (i + 1));
      }
    }
    for (const path of ["/order-food", "/catering/breakfast"]) {
      await page.goto("http://localhost:3000" + path);
      await page.waitForSelector("header");
      await page.waitForTimeout(920);
      await shot(path.split("/").pop());
      assert.equal(await page.locator("main h1").count(), 1);
    }
    assert.deepEqual(errors, []);
    console.log(viewport, "passed");
    await page.close();
  }
} finally {
  await browser.close();
}
