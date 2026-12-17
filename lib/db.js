import { readFile } from "node:fs/promises";
import pg from "pg";
import { defaults, today } from "../public/model.js";
export const env = {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL:
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      "https://ufscwzwdaezvqxjsgktd.supabase.co",
  },
  hosted = !!env.DATABASE_URL;
const production = hosted || !!env.VERCEL || env.NODE_ENV === "production";
const missing = production
  ? [
      "DATABASE_URL",
      "SITE_URL",
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      "SUPABASE_SERVICE_ROLE_KEY",
    ].filter((key) => !env[key])
  : [];
const validOrigin =
  URL.canParse(env.SITE_URL) && new URL(env.SITE_URL).protocol === "https:";
export const readOnly = production && (missing.length > 0 || !validOrigin);
if (readOnly)
  console.warn(
    "AGAM read-only mode. Check server configuration:",
    missing.join(", "),
    validOrigin ? "" : "HTTPS SITE_URL required",
  );
export const siteOrigin =
  validOrigin || (!production && URL.canParse(env.SITE_URL))
    ? new URL(env.SITE_URL).origin
    : env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL
      ? "https://" + (env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL)
      : "http://localhost:3000";

export async function publicCatalog() {
  if (!readOnly) {
    try {
      return await tx((q) => catalog(q));
    } catch (error) {
      if (!production) throw error;
      console.error("Catalogue unavailable", error.code || error.name);
    }
  }
  const { categories, foods } = JSON.parse(
    await readFile("lib/seed-menu.json", "utf8"),
  );
  return {
    ...structuredClone(defaults),
    readOnly: true,
    events: [],
    collections: [],
    categories,
    foods: foods.map(([slug, name, groupName, categories]) => ({
      id: slug,
      slug,
      name,
      groupName,
      categories,
      available: false,
      enabled: false,
      catering: true,
      model: "custom",
    })),
  };
}
let pool, local;
// Portable migrations applied automatically to the local embedded database.
// Hosted (Supabase) projects run every file in supabase/migrations by hand, in order.
const localMigrations = ["004"];
async function init() {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite(env.AGAM_TEST ? "memory://" : ".data");
  await db.exec(
    "create table if not exists schema_migrations(name text primary key, applied timestamptz default now())",
  );
  const fresh = !(await db.query("select to_regclass('public.foods') as name"))
    .rows[0].name;
  if (fresh)
    await db.transaction(async (t) => {
      for (const file of ["migrations/001", "seed"])
        await t.exec(await readFile("supabase/" + file + ".sql", "utf8"));
    });
  const done = new Set(
    (await db.query("select name from schema_migrations")).rows.map(
      (r) => r.name,
    ),
  );
  for (const name of localMigrations)
    if (!done.has(name))
      await db.transaction(async (t) => {
        await t.exec(
          await readFile("supabase/migrations/" + name + ".sql", "utf8"),
        );
        await t.query("insert into schema_migrations(name) values($1)", [name]);
      });
  return db;
}
const query =
  (c) =>
  async (sql, ...params) =>
    (await c.query(sql, params)).rows;
// TLS settings in the URL (sslmode and friends) would replace the ssl option below.
function databaseUrl() {
  const u = new URL(env.DATABASE_URL);
  for (const k of ["sslmode", "sslcert", "sslkey", "sslrootcert", "uselibpqcompat"])
    u.searchParams.delete(k);
  return u.toString();
}
export async function tx(fn) {
  if (readOnly) throw new Error("Database configuration is incomplete");
  if (!hosted)
    return (await (local ??= init())).transaction((t) => fn(query(t)));
  pool ??= new pg.Pool({
    connectionString: databaseUrl(),
    max: 4,
    connectionTimeoutMillis: 4500,
    // Supabase signs its Postgres certificates with its own root CA, which Node does not
    // trust by default. Verify the chain and host name against that CA.
    ssl: {
      rejectUnauthorized: true,
      ca: await readFile(new URL("./supabase-ca.crt", import.meta.url), "utf8"),
    },
  });
  const c = await pool.connect();
  try {
    await c.query("begin isolation level repeatable read");
    const v = await fn(query(c));
    await c.query("commit");
    return v;
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}
export async function catalog(q, admin = false) {
  const db = structuredClone(defaults);
  for (const b of await q("select * from blocks"))
    Object.assign(db[b.id], b.data);
  for (const table of ["categories", "events", "collections"]) {
    db[table] = (
      await q("select * from " + table + " order by updated desc")
    ).map(({ data, ...r }) => ({ ...r, ...data }));
  }
  const illustrations = {
    breakfast: "agam-idli-breakfast",
    dinner: "agam-masala-dosa",
    snacks: "agam-vada-filter-coffee",
    lunch: "agam-south-indian-lunch-thali",
  };
  for (const k of db.categories)
    if (
      Object.hasOwn(illustrations, k.slug) &&
      k.image === "/assets/" + k.slug + ".webp"
    )
      k.image = "/assets/" + illustrations[k.slug] + ".webp";
  db.categories.sort((a, b) => a.position - b.position);
  for (const m of await q("select * from members"))
    (db.collections.find((c) => c.id === m.collection).items ??= []).push(
      m.food,
    );
  if (!admin) {
    db.categories = db.categories.filter((c) => c.active);
    db.events = db.events
      .filter((e) => e.published)
      .map((e) => ({ ...e, guests: e.publishGuests ? e.guests : null }));
    db.collections = db.collections.filter(
      (c) => c.active && c.start <= today() && today() <= c.end,
    );
  }
  db.foods = (
    await q(
      "select f.*,p.data as pricing,array(select category from assignments where food=f.id) as categories from foods f left join pricing p on p.food=f.id order by f.name",
    )
  ).map(({ data, pricing, categories, ...r }) => ({
    ...r,
    ...data,
    ...pricing,
    categories: categories.filter(
      (id) => admin || db.categories.some((c) => c.id === id),
    ),
  }));
  // Display order: explicit position first, then alphabetical.
  db.foods.sort(
    (a, b) => (a.position ?? 1e6) - (b.position ?? 1e6) || (a.name > b.name ? 1 : -1),
  );
  if (!admin)
    db.foods = db.foods
      .filter(
        (f) => !f.archived && f.categories.length && (f.enabled || f.catering),
      )
      .map((f) => ({
        ...f,
        delivery: undefined,
        takeaway: f.enabled ? f.takeaway : null,
        price: f.catering && f.model !== "custom" ? f.price : null,
      }));
  return db;
}
