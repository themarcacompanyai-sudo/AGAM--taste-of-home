import { faq } from "./pages.js";
export const defaults = {
  seo: {},
  faq: {},
  content: {
    eyebrow: "Perumbakkam · Chennai",
    headline: "Every Meal Has a Taste of Home.",
    subtitle:
      "Authentic South Indian flavours, thoughtfully prepared for your everyday moments and special celebrations.",
    hero: "/assets/agam-food-celebration-thali.webp",
    orderButton: "Order Food",
    cateringButton: "Explore Catering",
    cateringTitle: "Make Every Celebration Taste Special.",
    banner: "/assets/agam-masala-dosa.webp",
    storyTitle: "The Taste of Tradition, Made with Love.",
    story:
      "From the first idli of the morning to a banana leaf feast shared with family, AGAM brings the flavours of South Indian home cooking to Perumbakkam.",
    takeawayText: "Freshly prepared. Ready when you are.",
    cateringText: "Traditional food experiences for every celebration.",
    takeawayImage: "/assets/agam-idli-breakfast.webp",
    cateringImage: "/assets/agam-food-celebration-thali.webp",
  },
  visual: {
    enable3d: true,
    animations: true,
    reducedEffects: false,
    heroMode: "photo",
    platterModel: "",
  },
  settings: {
    address: "Perumbakkam, Chennai, Tamil Nadu",
    copyright: "AGAM – Taste of Home",
    batch: 50,
    maps: "https://www.google.com/search?q=Agam+Taste+of+Home+%7C+Perumbakkam",
  },
};
export const fees = [
  "preparation",
  "transport",
  "staff",
  "service",
  "equipment",
  "additional",
  "discount",
];
export const models = ["custom", "person", "batch", "package"];
export const states = {
  food: [
    "Pending Confirmation",
    "Confirmed",
    "Preparing",
    "Ready for Pickup",
    "Completed",
    "Cancelled",
  ],
  catering: [
    "Pending Review",
    "Quotation Prepared",
    "Sent for Approval",
    "Confirmed",
    "In Preparation",
    "Completed",
    "Cancelled",
    "Rejected",
  ],
};
// Statuses kept only so historical records (including retired delivery orders) still display.
export const legacyStates = ["Out for delivery", "Rejected"];
export const collectionKinds = [
  "Pongal special",
  "Festival menu",
  "Weekend special",
  "Special occasion",
  "Seasonal collection",
];
export const roles = {
  owner: "Owner",
  admin: "Admin",
  menu_manager: "Menu manager",
  order_manager: "Order manager",
  catering_manager: "Catering manager",
  content_manager: "Content manager",
};
// Permission each editable table needs. The server enforces this; the admin UI only mirrors it.
export const tablePermission = {
  foods: "menu",
  categories: "menu",
  pricing: "pricing",
  events: "content",
  collections: "content",
  content: "content",
  visual: "content",
  faq: "content",
  seo: "seo",
  settings: "settings",
  staff: "staff",
};
export const can = (actor, permission) =>
  !!actor?.permissions &&
  (actor.permissions.includes("*") || actor.permissions.includes(permission));
export const types = [
  "Wedding",
  "Engagement",
  "Birthday",
  "Corporate event",
  "Family function",
  "Festival",
  "Other",
];
export const fields = {
  faq: Object.fromEntries(faq.map((_, i) => ["answer" + i, "area"])),
  foods: {
    name: "required",
    description: "area",
    image: "image",
    images: "images",
    groupName: "text",
    labels: "text",
    categories: "categories",
    takeaway: "money",
    prepMinutes: "integer",
    preparation: "area",
    position: "integer",
    enabled: "check",
    available: "check",
    featured: "check",
    special: "check",
    archived: "check",
    seoTitle: "text",
    seoDescription: "area",
    alt: "text",
  },
  pricing: {
    catering: "check",
    model: models,
    price: "money",
    batch: "positive",
    increment: "positive",
    minGuests: "positive",
    maxGuests: "positive",
    style: "text",
    highlight: "check",
    specialMenu: "check",
  },
  categories: {
    name: "required",
    image: "image",
    position: "integer",
    storyItems: "area",
    storyTitle: "text",
    storyNote: "area",
    storyBackground: "image",
    hideChapter: "check",
    featured: "check",
    active: "check",
  },
  events: {
    title: "required",
    category: "required",
    date: "date",
    description: "area",
    guests: "positive",
    publishGuests: "check",
    images: "images",
    published: "check",
  },
  collections: {
    title: "required",
    kind: collectionKinds,
    description: "area",
    image: "image",
    start: "date",
    end: "date",
    items: "items",
    active: "check",
  },
  visual: {
    enable3d: "check",
    animations: "check",
    reducedEffects: "check",
    heroMode: ["3d", "photo"],
    platterModel: "model",
  },
  staff: {
    email: "email",
    name: "text",
    role: Object.keys(roles),
    active: "check",
    password: "secret",
  },
  content: {
    hideStory: "check",
    journeyTitle: "text",
    journeyEnd: "text",
    ...Object.fromEntries(
      Object.keys(defaults.content).map((k) => [
        k,
        /Image$|^hero$|^banner$/.test(k)
          ? "image"
          : /story$|subtitle/.test(k)
            ? "area"
            : k === "eyebrow"
              ? "text"
              : "required",
      ]),
    ),
  },
  settings: {
    address: "required",
    phone: "text",
    hours: "text",
    maps: "url",
    instagram: "url",
    facebook: "url",
    copyright: "required",
    googleVerification: "text",
    gaMeasurementId: "text",
    gtmContainerId: "text",
    businessProfile: "url",
    mapLink: "url",
    seoTitle: "text",
    seoDescription: "area",
    email: "text",
    paymentNote: "area",
    open: "time",
    close: "time",
    prepMinutes: "integer",
    slotMinutes: "positive",
    batch: "positive",
    taxPercent: "integer",
    ...Object.fromEntries(fees.map((f) => [f, "money"])),
  },
};
export const today = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 10);
export const money = (n) =>
  n == null
    ? "Price confirmed by AGAM team"
    : "₹" +
      Math.trunc(n / 100).toLocaleString("en-IN") +
      (n % 100 ? "." + String(n % 100).padStart(2, "0") : "");
export function check(ok, msg) {
  if (!ok) throw Object.assign(new Error(msg), { safe: true });
}
export function slots(date, s, foods) {
  if (!date || !s.open || !s.close || !s.slotMinutes || s.prepMinutes == null)
    return [];
  const minute = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const earliest =
    Date.now() +
    60000 *
      Math.max(s.prepMinutes, ...foods.map((f) => f.prepMinutes || 0));
  const result = [];
  for (let i = minute(s.open); i < minute(s.close); i += s.slotMinutes) {
    const time =
      String(Math.floor(i / 60)).padStart(2, "0") +
      ":" +
      String(i % 60).padStart(2, "0");
    if (Date.parse(date + "T" + time + ":00+05:30") > earliest)
      result.push(time);
  }
  return result;
}
export function calculate(cart, db, customer = {}, strict = false) {
  const { kind, items } = cart,
    cat = kind === "catering",
    s = db.settings,
    g = customer.guests;
  check(cat || kind === "takeaway", "Choose takeaway or catering.");
  const lines = Object.entries(items).map(([id, qty]) => {
    const f = db.foods.find((f) => f.id === id);
    check(
      f?.available &&
        !f.archived &&
        (cat ? f.catering : f.enabled && f.takeaway > 0),
      (f?.name || "Item") + " is unavailable. Remove it to proceed.",
    );
    let units = qty,
      capacity = null,
      rate = f.takeaway;
    if (cat) {
      check(
        qty === 1 && Number.isInteger(g) && g >= 1 && g <= 100000,
        "Enter 1 to 100,000 guests.",
      );
      const step = f.model === "batch" ? f.batch || s.batch : f.increment || 1;
      capacity = Math.ceil(g / step) * step;
      check(
        g >= (f.minGuests || 1) && capacity <= (f.maxGuests || 1000000),
        f.name +
          " cannot serve this group. Check the guest limits and increments.",
      );
      units =
        f.model === "person" ? g : f.model === "batch" ? capacity / step : 1;
      rate = f.model === "custom" ? null : (f.price ?? null);
    }
    return {
      id,
      name: f.name,
      categories: f.categories,
      model: cat ? f.model : "unit",
      rate,
      units,
      capacity,
      total: rate == null ? null : rate * units,
    };
  });
  const subtotal = lines.reduce((n, l) => n + (l.total || 0), 0);
  if (strict && !cat)
    check(
      slots(
        customer.date,
        s,
        db.foods.filter((f) => items[f.id]),
      ).includes(customer.time),
      "Choose a valid available pickup slot.",
    );
  const extras = cat
    ? Object.fromEntries(fees.map((k) => [k, s[k] || 0]))
    : {};
  const base =
    subtotal +
    Object.entries(extras).reduce(
      (n, [k, v]) => n + (k === "discount" ? -v : v || 0),
      0,
    );
  const review = lines.some((l) => l.total == null);
  check(
    Number.isSafeInteger(base) && base < 9e12,
    "Amount exceeds the supported range.",
  );
  const tax =
    cat && !review
      ? Math.floor((Math.max(0, base) * (s.taxPercent || 0) + 50) / 100)
      : 0;
  return {
    lines,
    subtotal,
    extras,
    tax,
    total: review ? null : Math.max(0, base) + tax,
  };
}
// Totals for an admin quotation revision. Shared so the editor previews exactly what the server stores.
export function revisionTotal(v) {
  const services = (v.charges || []).reduce((n, c) => n + c.amount, 0);
  return {
    services,
    total: v.food + services + v.tax - v.discount,
  };
}
export const feeLabels = {
  preparation: "Preparation",
  transport: "Transport",
  staff: "Service staff",
  service: "Service charge",
  equipment: "Equipment",
  additional: "Other charges",
  discount: "Discount",
};
