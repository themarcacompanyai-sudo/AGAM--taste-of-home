# AGAM Taste of Home · Local SEO and responsive review

15 December 2026 · Local Chrome preview and isolated PostgreSQL test database

## Results

The test crawler opened all 178 sitemap URLs at 360 × 800, including 160 food pages, four category pages and 14 general and service pages. It checked 347 distinct internal link targets and five unique image URLs. Checks covered HTTP responses, redirects, missing pages, robots.txt, sitemap XML, one H1 before and after JavaScript, unique titles and descriptions, canonical URLs, image alt attributes, social metadata, and breadcrumb and business JSON-LD. These are local structural checks. Google indexing, rich-result eligibility and live performance remain unverified.

| Lighthouse 13.8 mobile run | Performance | Accessibility | SEO | Layout shift |
| --- | ---: | ---: | ---: | ---: |
| [Homepage](lighthouse-home.json) | 97 | 100 | 100 | 0 |
| [Breakfast catering](lighthouse-breakfast.json) | 99 | 100 | 100 | 0 |

Each score is from one local lab run. Lighthouse still flags caching, image delivery, resource discovery and render-blocking requests. Test again with the production CDN and real media. Automated accessibility scores do not cover all keyboard or assistive technology use.

## Search strategy

[Shalini Ranjani Caterers](https://www.ssrcaterers.in/) presents meal and event services in Perumbakkam. [Globus](https://www.globusrestaurant.in/) offers dish-level ordering. AGAM separates catering planning from ordering, with a link from each menu category to its dishes. No verified search volume, difficulty or ranking data was available. Priorities reflect the supplied services and intent.

| Cluster | Example searches | Destination |
| --- | --- | --- |
| Primary | South Indian catering in Perumbakkam, South Indian food in Perumbakkam | Home and catering |
| Secondary | traditional Tamil lunch catering, snacks and beverage catering | Lunch and snacks chapters |
| Local | takeaway food in Perumbakkam, breakfast delivery in Perumbakkam | Takeaway and delivery |
| Transactional | order idli online, book South Indian catering in Chennai | Food, ordering and catering menus |
| Long-tail | traditional wedding lunch menu in Chennai, breakfast catering for a family function | Catering, breakfast and lunch |
| Informational | how to estimate catering portions, how to check a delivery PIN | FAQs and service guides |

The site avoids unverified neighbourhoods, claims of vegetarian-only service, fabricated prices and reviews. Structured data covers FoodEstablishment, Organization, WebSite, Service and breadcrumbs. Product offers require an enabled dish with a real description, image and configured pricing. FAQs are visible without FAQ rich-result markup, consistent with [Google’s eligibility guidance](https://developers.google.com/search/blog/2023/08/howto-faq-changes).

## Publishing and administration

- **SEO management** edits per-page titles, descriptions, visible copy, canonical overrides, social images, alt text and indexing. Overrides live separately from dish edits. Keep canonical overrides blank unless a different HTTPS URL is intentional.
- **FAQs** edits the 12 answers. **Settings** controls address, phone, hours, map, business profile, social links, site verification and Google IDs.
- **Homepage** controls the story switch and opening and closing titles. **Categories** controls the order, chapter visibility, plate photo, background, heading, note and ordered dish list. Enter one assigned dish name or slug per line. An empty list restores the default selection. **Food** controls descriptions, dish images, availability and prices.
- The intro shows the supplied video alone. The header PNG appears when it ends or is skipped. Four chapters follow the hero. GSAP ScrollTrigger controls the platter on large screens. Short windows, phones and reduced-motion users get unpinned chapters with manual controls. Individual dishes without a photo use a branded fallback. Category photos are illustrations.
- Search, product view, add-to-cart, checkout, order submission, catering views, catering selection, enquiry submission and contact clicks push event names only into the local data layer. No Google tag is installed. IDs alone do not transmit events. Confirm consent requirements, configure approved tags and review the content security policy before enabling analytics.

## Responsive audit

| Layout | Intro | Homepage | Food story | Ordering | Catering |
| --- | --- | --- | --- | --- | --- |
| Phone | [Intro](mobile-intro.jpg) | [Home](mobile-home.jpg) | [Breakfast](mobile-story.jpg) | [Menu](mobile-order-food.jpg) | [Service](mobile-breakfast.jpg) |
| Tablet | [Intro](tablet-intro.jpg) | [Home](tablet-home.jpg) | [Breakfast](tablet-story.jpg) | [Menu](tablet-order-food.jpg) | [Service](tablet-breakfast.jpg) |
| Desktop | [Intro](desktop-intro.jpg) | [Home](desktop-home.jpg) | [Breakfast](desktop-story1.jpg) | [Menu](desktop-order-food.jpg) | [Service](desktop-breakfast.jpg) |

Desktop chapters also cover [lunch](desktop-story2.jpg), [snacks](desktop-story3.jpg) and [dinner](desktop-story4.jpg).

The Chrome matrix checks horizontal overflow, logo and action collisions and missing alt attributes. Screen sizes in CSS pixels follow.

- Phones and landscape — 320×640, 360×800, 375×812, 390×844, 393×852, 414×896, 430×932, 480×900, 844×390.
- Tablets — 600×900, 768×1024, 820×1180, 834×1194, 1024×768, 1180×820.
- Laptops and monitors — 1280×800, 1366×768, 1440×900, 1536×864, 1600×900, 1920×1080, 2560×1440, 3840×2160.

Customer routes tested include /, /takeaway, /delivery, /order-food and both modes, /menu/breakfast, /food/idli, /cart, /checkout, /order-confirmation/[reference], /catering, its breakfast, lunch, snacks and dinner pages, /catering/menu, /catering/request, /catering/confirmation/[reference], /special-collections, /gallery, /our-story and /contact.

Admin checks cover login, dashboard, food, categories, catering menu, settings, homepage, gallery, delivery areas, orders, catering requests, quotations, reports, customers, collections, SEO and FAQs. Tests used isolated temporary prices and customer records. No test data was added to the preview catalogue.

Fixes included a duplicate intro logo, off-centre mobile platter, delayed catalogue refresh after price edits, a GSAP module loading failure, layout shift while the logo loaded, desktop cart alignment and navigation at narrow widths. The mobile drawer locks page scrolling and supports Escape. Gallery images have a lightbox. The admin sidebar collapses. Chrome touch emulation, mouse wheel, skip, automatic intro completion and reduced motion were exercised. Physical hardware, trackpad behaviour, Safari, WebKit and Firefox remain unverified.

## Launch checklist for the owner

1. Supply the final HTTPS domain, hosting access and Supabase project configuration. Follow the [setup guide](../README.md). Confirm production canonical URLs and submit the production sitemap.
2. Verify the street address, phone, opening and pickup hours, Maps URL and Google Business Profile. Confirm service PINs, fees, minimums, lead times, catering areas and capacity rules.
3. Approve dish descriptions, media, prices, tax settings and availability. Regular checkout requires configured prices and hours. Publish only approved event photographs and special collections.
4. Provide the Search Console verification token and, if analytics is desired, the approved Google setup and consent requirements. Validate the live domain in Search Console and Google’s Rich Results Test.

## Reproduce

Run `npm test`, `npm run test:layouts` and `npm run test:seo`. Add `-- --lighthouse` to the SEO command to run Lighthouse. Use `node tests/preview.mjs` with the local preview running to refresh the screenshots. The browser tests assume Chrome is installed.
