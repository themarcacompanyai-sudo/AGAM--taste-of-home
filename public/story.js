import { illustration } from "./food-photos.js";
import { h, img, link, $ } from "./ui.js";
import { money } from "./model.js";
const menu = {
  breakfast:
    "idli mini-idli kanchipuram-idli rava-idli thatte-idli ghee-roast masala-dosa ven-pongal idiyappam vada coconut-chutney filter-coffee",
  lunch:
    "steamed-rice ghee-rice lemon-rice vegetable-biryani arachuvitta-sambar vatha-kuzhambu pepper-rasam beans-poriyal avial vegetable-kootu appalam pickle paal-payasam mysore-pak",
  snacks:
    "medhu-vada masala-vada mysore-bonda onion-pakoda vegetable-bajji pani-puri masala-puri murukku thattai adhirasam filter-coffee masala-tea badam-milk",
  dinner:
    "idli ghee-dosa kal-dosa appam idiyappam poori-masala chapati vegetable-kurma paneer-butter-masala vegetable-biryani fruit-salad",
};
const notes = {
  breakfast:
    "Start with a morning tiffin. Pair a favourite with chutney and finish with a hot drink.",
  lunch:
    "Follow a traditional lunch from the first serving of rice to the final sweet.",
  snacks: "Pick a savoury bite, a sweet and a drink for an afternoon pause.",
  dinner:
    "Choose a lighter evening tiffin or pair a bread with a favourite gravy.",
};
const lunch = [
  [
    "Rice varieties",
    "Freshly Prepared Rice Varieties",
    "Explore traditional rice preparations from our South Indian lunch menu.",
  ],
  [
    "Sambar / Kuzhambu",
    "Rich Traditional Flavours",
    "Choose a sambar or kuzhambu to serve with rice.",
  ],
  [
    "Rasam",
    "A Taste of Tradition",
    "Discover the rasam varieties in our lunch selection.",
  ],
  [
    "Poriyal and vegetable dishes",
    "Fresh Vegetable Preparations",
    "Explore poriyal, avial and kootu alongside the main course.",
  ],
  [
    "Special accompaniments",
    "Perfect Complements",
    "Choose an accompaniment to complete your meal.",
  ],
  [
    "Sweets and desserts",
    "A Sweet Ending",
    "Finish lunch with a traditional sweet or dessert.",
  ],
];
export function journey(db, mode) {
  if (db.content.hideStory) return "";
  const chapters = db.categories
    .filter((k) => !k.hideChapter)
    .map((k) => {
      const options = db.foods.filter((f) => f.categories.includes(k.id));
      const slugs = k.storyItems?.trim()
        ? k.storyItems
            .trim()
            .split(/[,\n]+/)
            .map((v) => v.trim().toLowerCase().replaceAll(" ", "-"))
        : menu[k.slug]?.split(" ");
      const items = slugs
        ? slugs
            .map((s) =>
              options.find(
                (f) =>
                  f.slug === s ||
                  f.name.toLowerCase().replaceAll(" ", "-") === s,
              ),
            )
            .filter(Boolean)
        : options.filter((f) => f.featured);
      return { k, items };
    })
    .filter((v) => v.items.length);
  if (!chapters.length) return "";
  return `<div id="journey" aria-label="Food stories"><div class="prologue"><small>AGAM · Taste of Home</small><h2>${h(db.content.journeyTitle || "Tradition Served on Every Plate")}</h2><p>Discover the authentic flavours of traditional South Indian cooking.</p><a href="#after-story">Skip to ordering ↓</a></div>${chapters
    .map(
      ({ k, items }, i) => `
 <div class="chapter theme${i % 4}" data-steps="${items.length}">
 <div class="stage">
 ${k.storyBackground ? img(k.storyBackground, "", "scenery") : ""}
 <div class="chapter-title"><small>Chapter 0${i + 1} / 0${chapters.length}</small><h2>${h(k.storyTitle || k.name)}</h2><div class="rule"></div><p>${h(k.storyNote || notes[k.slug])}</p>${link("/menu/" + k.slug, "Browse this menu →", "chapter-link")}</div>
 <div class="dish-ring">${img(k.image, k.name, "platter")}</div>
 <div class="dish-panel">
 <div class="dish-controls"><button aria-label="Previous dish">←</button><span></span><button aria-label="Next dish">→</button></div>
 <div class="dish-frames">${items
   .map((f, n) => {
     const info = k.slug === "lunch" && lunch.find((v) => v[0] === f.groupName);
     return `<div class="dish-frame" ${n ? "inert" : ""}>${img(f.image || illustration(f.slug) || "/assets/logo.png", f.image ? f.name : "Illustration of " + f.name, f.image || illustration(f.slug) ? "photo" : "placeholder")}<small>${h(info?.[1] || f.groupName || k.name)}</small><h3>${link("/food/" + f.slug, f.name, "")}</h3><p>${h(f.description || info?.[2] || "Explore " + f.name + " on the " + k.name.toLowerCase() + " menu.")}</p>
 ${!f.available ? "Unavailable" : f.enabled && f[mode] > 0 ? `<button data-add="${f.id}">Add · ${money(f[mode])}</button>` : f.catering ? link("/catering/menu?q=" + encodeURIComponent(f.name), "Select for catering →", "chapter-link") : link("/food/" + f.slug, "View details", "chapter-link")}
 </div>`;
   })
   .join("")}</div></div></div></div>`,
    )
    .join("")}
 <div class="prologue"><h2>${h(db.content.journeyEnd || "Every Dish Has a Story. Every Meal Has a Taste of Home.")}</h2>${link("/order-food", "Explore the Complete Menu", "btn gold")}</div></div><div id="after-story"></div>`;
}
const scripts = {};
function library(name) {
  return (scripts[name] ??= new Promise((resolve, reject) => {
    const node = document.createElement("script");
    node.src = "/" + name + ".js";
    node.onload = resolve;
    node.onerror = reject;
    document.head.append(node);
  }));
}
export function animateJourney() {
  if (!$("#journey")) return;
  const chapters = Array.from(document.querySelectorAll(".chapter"), (el) => {
    const frames = Array.from(el.querySelectorAll(".dish-frame")),
      controls = el.querySelector(".dish-controls");
    let index = -1;
    function activate(n) {
      if (index === n) return;
      if (index >= 0) frames[index].inert = true;
      frames[n].inert = false;
      index = n;
      controls.querySelector("span").textContent =
        String(n + 1).padStart(2, "0") + "  /  " + frames.length;
      el.style.setProperty("--fraction", (n + 1) / frames.length);
    }
    activate(0);
    controls
      .querySelectorAll("button")
      .forEach(
        (b, i) =>
          (b.onclick = () =>
            activate((index + (i ? 1 : -1) + frames.length) % frames.length)),
      );
    return { el, activate, frames };
  });
  const motion = matchMedia(
    "(min-width: 900px) and (min-height: 720px) and (prefers-reduced-motion: no-preference)",
  );
  let context;
  async function setup() {
    context?.revert();
    if (!motion.matches) return;
    await library("gsap");
    await library("scrolltrigger");
    if (!motion.matches) return;
    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);
    context = gsap.context(() => {
      for (const { el, activate, frames } of chapters) {
        el.classList.add("pinned");
        el.style.setProperty(
          "--travel",
          Math.min(14, frames.length) * 23 + "vh",
        );
        const platter = el.querySelector(".platter");
        gsap.fromTo(
          platter,
          { rotation: -4, scale: 0.95 },
          {
            rotation: 4,
            scale: 1.015,
            ease: "none",
            scrollTrigger: {
              trigger: el,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.35,
            },
          },
        );
        ScrollTrigger.create({
          trigger: el,
          start: "top 138px",
          end: "bottom bottom",
          onUpdate: (self) => {
            if (!el.contains(document.activeElement))
              activate(
                Math.min(
                  frames.length - 1,
                  Math.floor(self.progress * frames.length),
                ),
              );
          },
        });
      }
      return () => chapters.forEach(({ el }) => el.classList.remove("pinned"));
    });
    ScrollTrigger.refresh();
  }
  motion.addEventListener("change", setup);
  setup().catch(() => context?.revert());
  addEventListener("pagehide", () => context?.revert());
  addEventListener("pageshow", (e) => {
    if (e.persisted) setup();
  });
}
