import { readFile } from "node:fs/promises";
import pg from "pg";
import { defaults, today } from "../public/model.js";
export const env = process.env,
  hosted = !!env.DATABASE_URL;
if (hosted || env.VERCEL || env.NODE_ENV === "production") {
  for (const key of [
    "DATABASE_URL",
    "SITE_URL",
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
  ])
    if (!env[key]) throw Error("Missing " + key);
  if (!env.SITE_URL.startsWith("https://")) throw Error("HTTPS required");
}
let pool, local;
async function init() {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite(env.AGAM_TEST ? "memory://" : ".data");
  if (
    !(await db.query("select to_regclass('public.foods') as name")).rows[0].name
  ) {
    await db.transaction(async (t) => {
      for (const file of ["migrations/001", "seed"])
        await t.exec(await readFile("supabase/" + file + ".sql", "utf8"));
    });
  }
  return db;
}
const query =
  (c) =>
  async (sql, ...params) =>
    (await c.query(sql, params)).rows;
export async function tx(fn) {
  if (!hosted)
    return (await (local ??= init())).transaction((t) => fn(query(t)));
  pool ??= new pg.Pool({
    connectionString: env.DATABASE_URL,
    max: 4,
    ssl: { rejectUnauthorized: true },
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
  for (const table of ["categories", "areas", "events", "collections"]) {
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
    db.areas = db.areas.filter((a) => a.active);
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
  if (!admin)
    db.foods = db.foods
      .filter(
        (f) => !f.archived && f.categories.length && (f.enabled || f.catering),
      )
      .map((f) => ({
        ...f,
        takeaway: f.enabled ? f.takeaway : null,
        delivery: f.enabled ? f.delivery : null,
        price: f.catering && f.model !== "custom" ? f.price : null,
      }));
  return db;
}
