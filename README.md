# AGAM · Taste of Home

The storefront uses JavaScript modules and CSS served by Node 22. The API uses PostgreSQL, server-side validation and PDFKit. Hosted installations use Supabase Auth, Storage and Postgres. Local development uses embedded PostgreSQL (PGlite) and a separate password. Guest checkout is enabled. Customer registration is omitted.

## Run locally

1. Install Node 22.13+ and run `npm ci`.
2. This prepared workspace already has a private `.env`. For a fresh checkout, copy `.env.example` to `.env`, set ADMIN_BOOTSTRAP_EMAIL and choose a random LOCAL_ADMIN_PASSWORD of at least 12 characters. Keep DATABASE_URL blank. Never commit the file.
3. Run `npm run dev`. Visit http://localhost:3000 and http://localhost:3000/admin using the configured email and password. Use the same origin as SITE_URL. The first start initializes .data using migration 001 and the seed. Run a single local server per data directory. Local uploads go in public/uploads.
4. The local database and media remain separate from hosted data. Back them up before changing machines. Use a staging project for hosted content setup.

## Configure the business

- **Food** contains 160 unique dishes with shared category assignments. Edit a dish, assign categories, enter prices in rupees, mark available and enabled, and save. Each mode needs its own positive price. Unpriced dishes can be browsed for catering. Featured dishes appear on the homepage after pricing and activation. Archive to retire a product without changing order history.
- **Settings** needs opening and closing times, preparation minutes and slot spacing to offer checkout times. Hours are daily, in Asia/Kolkata, with no overnight windows. Closing time is excluded. Enter contact details and confirm the displayed location before launch.
- **Delivery areas** needs one active record per PIN including minimum, fee and travel minutes. Enter zero explicitly for free delivery or no minimum.
- **Catering menu** controls pricing independently per dish. Person pricing uses actual guest count. Batch pricing rounds up to whole batches using the item size or settings default of 50. Other methods round serving capacity to the configured increment. Guest limits apply to requested minimum and prepared maximum. Blank prices and custom dishes require review. Settings fees are flat amounts and tax is a whole percentage on the discounted base. The application stores money in integer paise.
- **Catering requests** opens the original estimate. Tick Revise, enter complete food, service, tax and discount amounts and customer-facing notes, then mark Approved for a final version. Save adds a new revision. Earlier PDFs remain available. Internal notes stay in the admin timeline. The PDF uses a Latin font and INR. Check the output before sending, especially for non-Latin names.
- **Orders** supports status changes, internal notes and one manually verified full payment per order. Never enter card details. Sales reports count completed food orders. Categories count every assignment, so category counts may overlap. CSV covers the selected date range.
- **Homepage**, **Gallery**, **Categories** and **Special collections** manage brand content. Collection start and end dates are inclusive in IST. Upload only media cleared for public display. All files in the media bucket have public URLs, including those uploaded for unpublished records. Category photographs are generated illustrations. Replace them with approved food photos as available. No events, testimonials, prices or delivery zones are seeded.

## Supabase

1. Create a dedicated project. In its SQL editor, run supabase/migrations/001.sql, 002.sql and 003.sql in order, then supabase/seed.sql once. Migration 002 creates the public agam WebP bucket. Check the project has no permissive Storage write policies for this bucket. Only the server should upload. Files are resized, converted to WebP and assigned unique paths.
2. Create the owner in Supabase Authentication using a strong password and verify the email. Disable open registration if unnecessary. In a private SQL editor copy of supabase/bootstrap.sql replace the placeholder with that confirmed email and execute as database owner. This explicit step grants access. Setting an environment variable alone never grants hosted privileges. Delete the corresponding public.admins row to revoke access.
3. Use the project PostgreSQL connection string for DATABASE_URL with an account owning the application tables. Use a pooler appropriate for serverless hosting. TLS certificate verification is enabled. Supply a trusted certificate chain and avoid parameters disabling verification. Keep the database password and service-role JWT on the server. RLS denies direct browser access to application tables. The Node API authorizes admin operations through Supabase user verification and the admins table. Sessions last at most one hour before sign-in is needed again.
4. Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY for the same project. Use the legacy service-role JWT for the Storage bearer token. Do not configure LOCAL_ADMIN_PASSWORD in production.

## Vercel

Import the repository as an Other project using Node 22, npm ci, no frontend build and public as the static directory. Keep api/index.js and vercel.json at the repository root. Set SITE_URL to the exact HTTPS origin without a path and set all four database and Supabase variables above. Each preview origin needs a matching SITE_URL. Leave payment and WhatsApp variables blank. The interfaces in lib/integrations.js deliberately do not send messages or initiate payments.

Deploy first to staging. Check page rewrites, direct food links, the catalogue endpoint, protected admin access, upload permissions, PDF output, HTTPS cookies, origin checks, request throttling, database backups and recovery. Test with approved prices and confirm business hours, service areas, tax and food labels with the owner. Set retention and privacy procedures for customer records. Admin reports currently load all requests, so plan pagination before large volumes. The local test suite does not verify hosted services or deployment.

## Tests

- `npm test` runs pricing, capacity and slot checks.
- `npm run test:browser` launches Chrome against a separate in-memory PostgreSQL instance on 127.0.0.1:3178. Set CHROME to the browser executable if it is not /usr/bin/google-chrome. Run locally without production environment flags. It exercises responsive layouts, guest requests, the local admin role, snapshots, revisions, PDF download and image processing. The test discards uploads and data.
- The original standalone intro remains available in loader.html. The application intro runs once per tab, supports Skip and Escape, and respects reduced motion. Replay is available in the footer.

## SEO, storytelling and responsive testing

See the [implementation report and screenshots](reports/README.md) for editor instructions, validation results and launch requirements.

## Hosted configuration fallback

When production configuration is incomplete the storefront uses a read-only snapshot of the unpriced seed menu. Admin and submission APIs return 503 until all five hosting variables are set, with an HTTPS SITE_URL. A failed database read also falls back to the browse-only menu. No submissions are stored in temporary serverless files. After editing the SQL seed, run `node scripts/preview.js` to regenerate the snapshot. Verify the configuration fallback with `node tests/hosted.mjs`. Confirm that /api/catalog no longer returns readOnly after configuring Supabase and redeploying.
