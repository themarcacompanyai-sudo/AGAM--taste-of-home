# AGAM · Taste of Home

Storefront, catering quotation engine and staff administration for AGAM, Perumbakkam, Chennai.

**Services:** Takeaway and Catering. Delivery has been retired. `/delivery` permanently redirects to `/takeaway`, and historical delivery orders and delivery areas remain in the database untouched.

**Stack:** Node 22 serves static ES modules and a small JSON API. Data lives in PostgreSQL: Supabase when hosted, embedded PGlite (`.data/`) locally. The 3D platter uses a self-hosted Three.js bundle. PDFs use PDFKit, validation uses Zod, image processing uses sharp. There is no front-end framework or bundler at runtime.

## Run locally

1. Install Node 22.13+ and run `npm ci`.
2. Copy `.env.example` to `.env`. Set `ADMIN_BOOTSTRAP_EMAIL` and a random `LOCAL_ADMIN_PASSWORD` of at least 12 characters. Leave `DATABASE_URL` blank.
3. Run `npm run dev` and open http://localhost:3000 and http://localhost:3000/admin.
4. On first start the local database is created from migration 001 and the seed. Portable migrations (currently `004`) are applied automatically and recorded in `schema_migrations`. Run one server per data directory. Back up `.data/` and `public/uploads/` before changing machines.

## What's where

| Area | Files |
| --- | --- |
| Storefront pages, cart, checkout, catering request | `public/app.js`, `public/style.css` |
| Cinematic food story (scroll-driven) | `public/story.js`, `public/dishes.js` |
| 3D thali (procedural Three.js scene) | `public/platter.js`, `public/vendor/three.js` |
| Admin dashboard | `public/admin.js`, `public/admin.css` |
| Pricing, quotation, slots, roles (shared by browser and server) | `public/model.js` |
| API, validation, permissions | `lib/handler.js`, `lib/workflows.js`, `lib/auth.js` |
| PDF quotations and estimates | `lib/pdf.js` |
| Server-rendered SEO content and sitemap | `lib/seo.js`, `public/pages.js` |
| Schema and security | `supabase/migrations/*.sql`, `supabase/seed.sql`, `supabase/bootstrap.sql` |

Run `node scripts/vendor.js` after upgrading `three` or the font packages to rebuild `public/vendor/three.js` and `public/fonts/`. The bundle exports only the three.js classes the platter uses. Add a name to the list in that script when the platter starts using another class.

## Design system

- **Fonts:** Cormorant Garamond (headings, editorial labels) and Manrope (navigation, buttons, forms, prices, admin), self-hosted as variable WOFF2. The type scale is fluid (`clamp()`), with tokens in `:root` in `style.css`.
- **Colours and gradients:** the eight brand colours and the five specified gradients (primary green, deep maroon, premium gold, cinematic hero, cream) are CSS custom properties. Chapters alternate between green and maroon.
- **Logo:** the supplied `logo.png` has a white background and no transparency, so it sits on a white plate at its native 1032:520 ratio. It is never cropped, recoloured or re-drawn. The layout test fails if its aspect ratio drifts.

## The 3D platter and food story

- The thali is built from real geometry: a brushed-brass plate, banana leaf, instanced rice grains, katoris with separate fills and toppings, idli, vada, rolled dosa, tumbler and davara, fritters, murukku, chapati and sweets. There are four arrangements (breakfast, lunch, snacks and dinner).
- **One WebGL renderer per page.** The canvas moves between the hero and each chapter. Rendering stops when it is off-screen or the tab is hidden. Pixel ratio adapts to the device, phones get a lighter scene (fewer instances, smaller shadow map), and the scene is disposed on `pagehide`. The scene starts only after the page has loaded and gone idle. A frame governor lowers the pixel ratio, and then stops the idle spin, when frames average over 40 ms.
- **Honest highlighting:** a dish is highlighted (lifted, with a gold ring) only when the platter has an object that represents it (`onPlate` in `dishes.js`). Other dishes just advance the story.
- **Fallbacks:** without WebGL, with a software-only WebGL renderer (SwiftShader, llvmpipe), with 3D disabled in Admin › 3D & animation, or with *Hero visual = photo*, the hero photograph is shown. Reduced-motion users get a still platter and no animations. To force 3D for screenshots on a software renderer, run `localStorage.setItem("agam-gl","force")`.
- **Custom model:** Admin › 3D & animation accepts a licensed `.glb` (glTF 2.0 binary, at most 4 MB). The upload is validated server-side. Compress it (Draco or Meshopt, with textures at most 2048 px) before uploading. A custom model replaces the procedural thali and turns highlights off.
- **Scroll storytelling:** on desktop and laptop each chapter is a sticky three-zone stage. Scroll position selects the dish, rotates and tilts the platter and moves the background glow. On phones and small tablets a sticky platter band sits above natively scrolling dish cards. There is no scroll hijacking.
- **Dish photographs:** no real dish photographs were supplied. Dishes use, in order: the uploaded photo, one of the four supplied AGAM illustrations where it genuinely depicts that dish (labelled *Illustration*), or a designed card reading *Photograph coming soon*. In Admin › Food, filter by *Missing photo* to find dishes that still need one.
- Default dish lines (in `dishes.js`) describe a dish's place in the meal, never ingredients, prices or recipes. A description saved in Admin › Food always replaces the default.

## Ordering and catering

- **Takeaway:** browse or search, open dish details, add to the cart, adjust quantities, enter contact details, choose a pickup date and slot, review, then submit. Each order gets a reference such as `AGM-T-261216-4F7K2Q` and starts as *Pending Confirmation*. Statuses are Pending Confirmation, Confirmed, Preparing, Ready for Pickup, Completed and Cancelled.
- **Catering:** select dishes from any category and enter event details. The live estimate supports per-guest, per-batch (`ceil(guests ÷ batch size)`, default 50), serving-increment, fixed-package and custom (team-quoted) pricing. Customers can download an estimate PDF before or after submitting.
- **Quotation:** food + transport + staff + equipment + other configured charges − discount, plus tax as a whole percentage of the discounted base. Every calculation is repeated on the server, and a submission is rejected if prices changed since the customer's review. Money is stored as integer paise.
- **Admin quotations:** each revision itemizes charges, discount and tax, is stored separately from the automated estimate, and has its own PDF. Confirming an event requires an approved revision.
- **Payments and WhatsApp** are not part of this phase. The customer sees "No online payment is taken" messaging, which is editable in Settings. Staff can record a manually verified payment. `lib/integrations.js` holds placeholder interfaces only.

## Admin roles

| Role | Access |
| --- | --- |
| Owner | Everything, including staff management |
| Admin | All business and content modules, reports, settings and the activity log |
| Menu manager | Food, menus and categories, catering pricing |
| Order manager | Takeaway orders and customers |
| Catering manager | Catering enquiries, quotations and customers |
| Content manager | Homepage, 3D settings, gallery, special-day menus, SEO and FAQs |

Permissions are enforced on the server for every read and write. For example, a menu manager's admin data contains no customer requests. The menu shows only what a role may use. Every change is written to the activity log with the staff member's email and role. Owners cannot remove their own owner access, and at least one active owner must remain.

- **Locally:** the `.env` owner signs in with `LOCAL_ADMIN_PASSWORD`. The owner then adds staff in Admin › Staff with a local password, stored as a scrypt hash.
- **Hosted:** staff sign in with Supabase Auth. Create and confirm the user in Supabase Authentication first, then add their email and role in Admin › Staff.

## Deploy (Supabase + Vercel)

1. **Supabase project.** In the SQL editor, run `supabase/migrations/001.sql` to `005.sql` in order, then `supabase/seed.sql` once. Existing projects run only the migrations they have not run yet (`004.sql`, then `005.sql`). Migration 004 is non-destructive: it adds roles, profiles and order references and renames two status labels. Migration 005 allows GLB uploads in the `agam` bucket and links profiles to Auth users.
2. **Owner.** Create the owner in Supabase Authentication and confirm their email. In a private copy of `supabase/bootstrap.sql`, replace the placeholder with that email and run it as the database owner.
3. **Security checks.** Row Level Security is enabled on every table, and the `anon` and `authenticated` roles are denied. All data access goes through the validating Node API. Confirm the `agam` bucket has no public write policies; only the server uploads, using the service-role key.
4. **Vercel.** Import the repository as an *Other* project: Node 22, `npm ci`, `npm run build`, output directory `dist`. Keep `api/agam.js` and `vercel.json` at the root. Set `SITE_URL` (exact HTTPS origin), `DATABASE_URL` (a pooler connection string with TLS verification), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`. Do not set `LOCAL_ADMIN_PASSWORD` in production. Leave the payment and WhatsApp variables blank.
5. **Before launch.** Deploy to a staging project first. Then enter real prices, hours, tax and catering charges in Admin › Settings and Food, upload approved dish photographs, confirm the address and phone, and check a PDF quotation. Submit the sitemap in Search Console.

While hosted configuration is incomplete, the site builds as a read-only, browse-only menu and the API returns 503 for writes (see `node tests/hosted.mjs`).

## Tests

| Command | What it checks |
| --- | --- |
| `npm test` | Batch/person/package/custom pricing, guest limits, pickup slots, rejection of delivery orders, quotation revision totals, role permissions |
| `npm run test:browser` | Full flows in Chrome against an in-memory database: every public page at three widths, takeaway checkout, catering request with estimate PDF, admin editing, quotation revisions and PDF, price snapshots, role enforcement (403s), deletion rules, GLB validation, scroll-driven story |
| `npm run test:layouts` | As above, plus a 15-viewport sweep (320–2560 px) for overflow, logo collisions, logo distortion and missing alt text |
| `npm run test:seo` | Crawls all 177 sitemap URLs: titles, descriptions, canonicals, H1s, structured data, links, and the `/delivery` redirect |
| `node tests/hosted.mjs` | Read-only fallback when hosted configuration is missing |
| `node tests/preview.mjs` | Regenerates the screenshots in `reports/` |

See [reports/README.md](reports/README.md) for the latest test report.
