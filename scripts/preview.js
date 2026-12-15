// Always build from the pristine in-memory seed, never from customer data.
import { writeFile } from "node:fs/promises";
delete process.env.DATABASE_URL;
delete process.env.VERCEL;
process.env.NODE_ENV = "test";
process.env.AGAM_TEST = "1";
const { tx, catalog } = await import("../lib/db.js");
const db = await tx((q) => catalog(q));
const categories = db.categories.map(({ slug, name, image, position }) => ({
  id: slug,
  slug,
  name,
  image,
  position,
  active: true,
  featured: true,
}));
const foods = db.foods.map(({ name, slug, groupName, categories }) => [
  slug,
  name,
  groupName,
  categories.map((id) => db.categories.find((k) => k.id === id).slug),
]);
await writeFile(
  "lib/seed-menu.json",
  JSON.stringify({ categories, foods }, null, 2) + "\n",
);
