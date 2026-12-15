import assert from "node:assert/strict";
import http from "node:http";
for (const name of [
  "DATABASE_URL",
  "SITE_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
])
  delete process.env[name];
process.env.VERCEL = "1";
process.env.VERCEL_PROJECT_PRODUCTION_URL = "agam-taste-of-home.vercel.app";
const { default: handler } = await import("../api/index.js");
const server = http.createServer(handler);
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
try {
  const base = "http://127.0.0.1:" + server.address().port;
  for (const path of [
    "/",
    "/catering",
    "/order-food",
    "/food/idli",
    "/sitemap.xml",
    "/admin",
  ]) {
    const r = await fetch(base + path);
    assert.equal(r.status, 200, path);
    assert.ok(
      (await r.text()).includes("https://agam-taste-of-home.vercel.app"),
      path,
    );
  }
  const db = await (await fetch(base + "/api/catalog")).json();
  assert.equal(db.foods.length, 160);
  assert.ok(db.readOnly);
  assert.ok(db.foods.every((f) => !f.available));
  for (const action of ["submit", "admin", "login", "save", "upload"])
    assert.equal(
      (await fetch(base + "/api/" + action, { method: "POST" })).status,
      503,
    );
  console.log("Hosted preview, menu and write protection passed");
} finally {
  server.close();
}
