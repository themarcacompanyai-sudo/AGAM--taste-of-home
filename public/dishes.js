import { illustration } from "./food-photos.js";
import { h } from "./ui.js";

// Default story line-up per chapter. Admins override it per category ("Story dishes").
export const lineup = {
  breakfast:
    "idli mini-idli kanchipuram-idli rava-idli thatte-idli ghee-roast masala-dosa onion-dosa ven-pongal idiyappam poori-masala medhu-vada coconut-chutney filter-coffee",
  lunch:
    "steamed-rice ghee-rice lemon-rice puliyodharai vegetable-biryani arachuvitta-sambar vatha-kuzhambu mor-kuzhambu pepper-rasam beans-poriyal avial vegetable-kootu appalam pickle paal-payasam mysore-pak",
  snacks:
    "medhu-vada masala-vada mysore-bonda onion-pakoda vegetable-bajji pani-puri masala-puri murukku thattai seedai adhirasam filter-coffee masala-tea badam-milk",
  dinner:
    "idli ghee-dosa kal-dosa appam idiyappam puttu-kadala-curry poori-masala chapati vegetable-kurma paneer-butter-masala mushroom-masala vegetable-biryani payasam gulab-jamun rasmalai",
};
export const chapterCopy = {
  breakfast: [
    "Begin Your Day with Tradition.",
    "Discover the comfort of traditional South Indian breakfast, from soft idli varieties to freshly prepared dosa and pongal.",
  ],
  lunch: [
    "Tradition on Every Banana Leaf.",
    "A traditional lunch served in its proper order, from the first serving of rice to the final sweet.",
  ],
  snacks: [
    "Small Bites. Beautiful Memories.",
    "Savoury bites, traditional sweets and a warm cup for the moments in between.",
  ],
  dinner: [
    "An Evening Filled with Flavour.",
    "Lighter evening tiffin, breads with rich gravies and a sweet to close the day.",
  ],
};
// Which object on the procedural platter genuinely represents a dish, per arrangement.
// Dishes without a matching object are not highlighted.
export const onPlate = {
  breakfast: {
    idli: "idli", "mini-idli": "idli", "kanchipuram-idli": "idli", "rava-idli": "idli", "thatte-idli": "idli",
    "ghee-roast": "dosa", "masala-dosa": "dosa", "onion-dosa": "dosa",
    "ven-pongal": "pongal", "medhu-vada": "vada", "coconut-chutney": "chutney",
    "tomato-chutney": "red-chutney", "mint-chutney": "green-chutney", "coriander-chutney": "green-chutney",
    "tiffin-sambar": "sambar", "filter-coffee": "coffee",
  },
  lunch: {
    "steamed-rice": "rice", "arachuvitta-sambar": "sambar", "pepper-rasam": "rasam",
    "tomato-rasam": "rasam", "garlic-rasam": "rasam", "mysore-rasam": "rasam",
    "beans-poriyal": "poriyal", "cabbage-poriyal": "poriyal", "carrot-beans-poriyal": "poriyal",
    avial: "avial", "vegetable-kootu": "kootu", "chow-chow-kootu": "kootu", appalam: "appalam",
    pickle: "pickle", "paal-payasam": "payasam", "semiya-payasam": "payasam", "thayir-pachadi": "curd",
  },
  snacks: {
    "medhu-vada": "vada", "mysore-bonda": "bonda", "onion-pakoda": "pakoda", murukku: "murukku",
    "filter-coffee": "coffee", "masala-tea": "tea", tea: "tea", "boondi-laddu": "sweet",
    "coconut-chutney": "chutney",
  },
  dinner: {
    "ghee-dosa": "dosa", appam: "appam", idiyappam: "idiyappam", "poori-masala": "poori",
    chapati: "chapati", phulka: "chapati", "vegetable-kurma": "kurma", "white-kurma": "kurma",
    "paneer-butter-masala": "paneer", "vegetable-biryani": "biryani", payasam: "payasam",
    "gulab-jamun": "jamun",
  },
};
// Short, editable default copy. It describes the dish's place in a meal, never a recipe,
// ingredient list or price. A description saved in Admin › Food always wins.
const lines = {
  idli: "Soft, steamed and gentle: the classic way to begin a South Indian morning.",
  "mini-idli": "Bite-sized idli, made for sharing and for little hands.",
  "kanchipuram-idli": "A celebrated temple-town style of idli, fragrant and full of character.",
  "rava-idli": "A favourite variation on the morning idli with its own distinctive texture.",
  "thatte-idli": "The broad, plate-shaped idli, generous and comforting.",
  "ghee-roast": "A long, golden roast dosa that arrives crisp at the table.",
  "masala-dosa": "The much-loved dosa with its traditional masala filling.",
  "onion-dosa": "A homely dosa favourite for a hearty start to the day.",
  "ven-pongal": "Warm, comforting pongal, a breakfast tradition in Tamil homes.",
  idiyappam: "Delicate string hoppers, light enough for morning or evening.",
  "poori-masala": "Puffed poori paired with its traditional masala.",
  "medhu-vada": "The crisp, ring-shaped vada that completes a tiffin plate.",
  "coconut-chutney": "The chutney that accompanies almost every South Indian tiffin.",
  "filter-coffee": "Frothy South Indian filter coffee, poured between tumbler and davara.",
  "steamed-rice": "The heart of a traditional lunch, at the centre of the leaf.",
  "ghee-rice": "Fragrant ghee rice for a festive lunch.",
  "lemon-rice": "A bright, tangy rice variety from the traditional kitchen.",
  puliyodharai: "Tamarind rice, a temple-kitchen favourite.",
  "vegetable-biryani": "A celebratory rice dish, layered and fragrant.",
  "arachuvitta-sambar": "Sambar in the traditional ground-masala style, served over rice.",
  "vatha-kuzhambu": "A deep, tangy kuzhambu for the second course of rice.",
  "mor-kuzhambu": "A soothing buttermilk kuzhambu from the traditional lunch.",
  "pepper-rasam": "Peppery rasam, sipped or poured over rice.",
  "beans-poriyal": "A dry vegetable poriyal served alongside rice.",
  avial: "A celebrated mixed-vegetable dish of South Indian feasts.",
  "vegetable-kootu": "A gentle kootu of vegetables and lentils.",
  appalam: "The crisp appalam that every banana-leaf meal is waiting for.",
  pickle: "A small, bold serving of pickle at the edge of the leaf.",
  "paal-payasam": "A traditional milk payasam to close the meal.",
  "mysore-pak": "A classic South Indian sweet for celebrations.",
  "masala-vada": "A crunchy, spiced vada for tea time.",
  "mysore-bonda": "Soft, round bondas, best enjoyed warm.",
  "onion-pakoda": "Crisp, crumbly pakoda for an evening pause.",
  "vegetable-bajji": "Golden fritters, a tea-time favourite.",
  "pani-puri": "The playful chaat favourite.",
  "masala-puri": "A hearty chaat of crushed puri and masala.",
  murukku: "The spiralled, crunchy savoury of festival tins.",
  thattai: "Thin, crisp thattai from the traditional snack box.",
  seedai: "Little crunchy seedai, a festival classic.",
  adhirasam: "A traditional festive sweet of Tamil Nadu.",
  "masala-tea": "A warming cup of spiced tea.",
  "badam-milk": "A rich, comforting almond milk.",
  "ghee-dosa": "A golden dosa finished with ghee.",
  "kal-dosa": "Soft, thick dosa from the stone griddle tradition.",
  appam: "Lacy-edged appam with a soft centre.",
  "puttu-kadala-curry": "Steamed puttu served with kadala curry.",
  chapati: "Soft chapati for a lighter dinner.",
  "vegetable-kurma": "A mild kurma to pair with breads and tiffin.",
  "paneer-butter-masala": "A rich, much-requested paneer gravy.",
  "mushroom-masala": "A hearty mushroom gravy for the dinner table.",
  payasam: "A traditional payasam to end the evening.",
  "gulab-jamun": "The celebration sweet everyone reaches for.",
  rasmalai: "A delicate, chilled sweet to close dinner.",
};
export const describe = (f, fallback = "") =>
  f.description || lines[f.slug] || fallback;
export const slugsFor = (category) =>
  category.storyItems?.trim()
    ? category.storyItems
        .trim()
        .split(/[,\n]+/)
        .map((v) => v.trim().toLowerCase().replace(/\s+/g, "-"))
    : (lineup[category.slug] || "").split(" ").filter(Boolean);
// Returns markup for a dish visual: uploaded photo, labelled illustration, or designed placeholder.
export function dishMedia(f, alt, tone = "maroon", showName = false) {
  const src = f.image || f.images?.[0];
  const badge = showName ? `<span class="tag">${h(f.name)}</span>` : "";
  if (src) return `<img src="${h(src)}" alt="${h(f.alt || alt || f.name)}" loading="lazy">${badge}`;
  const art = illustration(f.slug);
  if (art)
    return `<img src="${art}" alt="Illustration of ${h(f.name)}" width="640" height="640" decoding="async" loading="lazy">${badge || '<span class="tag">Illustration</span>'}`;
  return `<div class="art ${tone === "green" ? "green" : ""}" role="img" aria-label="${h(f.name)}: photograph to be added"><b>${h(f.name)}</b><span>AGAM · Photograph coming soon</span></div>`;
}
