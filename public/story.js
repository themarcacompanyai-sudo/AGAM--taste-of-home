import { h, $ } from "./ui.js";
import { money } from "./model.js";
import {
  chapterCopy,
  onPlate,
  slugsFor,
  describe,
  dishMedia,
} from "./dishes.js";

const arrangements = ["breakfast", "lunch", "snacks", "dinner"];
const pad = (n) => String(n).padStart(2, "0");

function chapters(db) {
  return db.categories
    .filter((k) => !k.hideChapter)
    .map((k) => {
      const options = db.foods.filter((f) => f.categories.includes(k.id));
      const items = slugsFor(k)
        .map((s) =>
          options.find(
            (f) => f.slug === s || f.name.toLowerCase().replace(/\s+/g, "-") === s,
          ),
        )
        .filter(Boolean);
      return {
        k,
        items: items.length ? items : options.filter((f) => f.featured),
      };
    })
    .filter((v) => v.items.length);
}

export function cta(f) {
  if (!f.available) return '<span class="on-plate">Currently unavailable</span>';
  if (f.enabled && f.takeaway > 0)
    return `<button class="gold" data-add="${f.id}">Add · ${money(f.takeaway)}</button><a class="link light" href="/food/${h(f.slug)}">Details</a>`;
  if (f.catering)
    return `<a class="link light" href="/catering/menu?q=${encodeURIComponent(f.name)}">Select for catering</a><a class="link light" href="/food/${h(f.slug)}">Details</a>`;
  return `<a class="link light" href="/food/${h(f.slug)}">View details</a>`;
}

export function journey(db) {
  if (db.content.hideStory) return "";
  const list = chapters(db);
  if (!list.length) return "";
  return `<section class="journey" id="journey" aria-label="Food stories">
  <div class="prologue"><span class="eyebrow" style="justify-content:center">AGAM · Taste of Home</span><h2>${h(db.content.journeyTitle || "Tradition Served on Every Plate")}</h2><p>Scroll through the day at AGAM, from the first idli of the morning to an evening sweet.</p><a class="link light" href="#after-story">Skip to the menu ↓</a></div>
  ${list
    .map(({ k, items }, i) => {
      const arr = arrangements.includes(k.slug) ? k.slug : "lunch";
      const [title, note] = chapterCopy[k.slug] || [k.name, ""];
      return `<section class="chapter c${i % 4}" data-arr="${arr}" data-cat="${h(k.slug)}" style="--steps:${items.length}" aria-labelledby="ch${i}">
  <div class="stage">
    ${k.storyBackground ? `<img class="scenery" src="${h(k.storyBackground)}" alt="" loading="lazy">` : ""}
    <div class="zone-left">
      <small>Chapter ${pad(i + 1)} · ${h(k.name)}</small>
      <span class="count-label" aria-hidden="true">01</span>
      <h2 id="ch${i}">${h(k.storyTitle || title)}</h2>
      <p class="chapter-note">${h(k.storyNote || note)}</p>
      <div class="progress" aria-hidden="true"><i></i></div>
      <div class="active-dish" aria-live="off"></div>
      <a class="link light chapter-link" href="/menu/${h(k.slug)}">Browse the ${h(k.name)} menu</a>
    </div>
    <div class="zone-centre">
      <div class="halo"></div>
      <div class="plate-photo"><img src="${h(k.image)}" alt="${h(k.name)} at AGAM" loading="lazy"></div>
      <div class="plate-box"></div>
    </div>
    <div class="zone-right">
      <div class="dish-photo" aria-hidden="true"></div>
      <div class="chapter-meta"><span class="of">01 / ${pad(items.length)}</span><span>${h(k.name)}</span></div>
      <ul class="dish-index" aria-label="Dishes in this chapter">${items
        .map(
          (f, n) =>
            `<li><button type="button" data-step="${n}" aria-current="${n === 0}">${h(f.name)}</button></li>`,
        )
        .join("")}</ul>
    </div>
  </div>
  <div class="steps">${items
    .map(
      (f, n) => `<article data-i="${n}" data-slug="${h(f.slug)}">
      <div class="dish-photo">${dishMedia(f, f.name, i % 2 ? "maroon" : "green")}</div>
      <small>${pad(n + 1)} · ${h(f.groupName || k.name)}</small>
      <h3>${h(f.name)}</h3>
      <p>${h(describe(f, "Explore " + f.name + " on the " + k.name + " menu."))}</p>
      <div class="story-cta">${cta(f)}</div>
    </article>`,
    )
    .join("")}</div>
</section>`;
    })
    .join("")}
  <div class="prologue end"><h2>${h(db.content.journeyEnd || "Every Dish Has a Story. Every Meal Has a Taste of Home.")}</h2><div class="actions" style="justify-content:center"><a class="btn gold" href="/order-food">Explore the Complete Menu</a><a class="btn ghost" href="/catering">Plan Catering</a></div></div>
</section><div id="after-story"></div>`;
}

// ---------- shared WebGL platter ----------
// WebGL that runs on the CPU (SwiftShader, llvmpipe, basic display drivers) makes the
// continuous platter loop block the main thread, so those visitors get the photograph.
// localStorage "agam-gl" = "force" overrides this for screenshots and tests.
function webgl() {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    if (!gl) return false;
    if (localStorage.getItem("agam-gl") === "force") return true;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  } catch {
    return false;
  }
}
// Let the page paint and settle before the 3D scene competes for the main thread.
const settled = () =>
  new Promise((done) => {
    const idle = () => (window.requestIdleCallback ? requestIdleCallback(done, { timeout: 1500 }) : setTimeout(done, 300));
    document.readyState === "complete" ? idle() : addEventListener("load", idle, { once: true });
  });
export async function platterStage(visual = {}) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const still = reduced || visual.animations === false;
  if (visual.enable3d === false || visual.heroMode !== "3d" || !webgl())
    return null;
  await settled();
  const lite =
    visual.reducedEffects ||
    matchMedia("(max-width: 900px)").matches ||
    (navigator.hardwareConcurrency || 8) <= 4;
  const { createPlatter } = await import("./platter.js");
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const api = await createPlatter(canvas, { lite, still });
  if (visual.platterModel)
    await api.useModel(visual.platterModel).catch(() => {});
  let host = null,
    last = "lunch";
  const stage = {
    api,
    still,
    reframe() {
      if (host) {
        api.resize();
        stage.attach(host, last);
      }
    },
    attach(box, arrangement, scale = box.closest('.hero') ? 1.02 : 0.95) {
      last = arrangement;
      if (host !== box) {
        box.append(canvas);
        host = box;
        api.resize();
      }
      const r = box.getBoundingClientRect();
      api.setFrame(
        { x: r.width / 2, y: r.height / 2, size: Math.min(r.width, r.height) * scale },
        true,
      );
      api.setArrangement(arrangement);
    },
    get host() {
      return host;
    },
  };
  document.documentElement.classList.add("gl-ready");
  addEventListener("pagehide", () => api.dispose(), { once: true });
  return stage;
}

// ---------- scroll storytelling ----------
export function animateJourney(stage, db) {
  const hero = $(".hero-visual .plate-box");
  const mobile = matchMedia("(max-width: 900px)");
  const pointer = matchMedia("(hover: hover) and (pointer: fine)");
  const foods = new Map(db.foods.map((f) => [f.slug, f]));
  const chapters = Array.from(document.querySelectorAll(".chapter"), (el) => {
    const steps = Array.from(el.querySelectorAll(".steps article"));
    return {
      el,
      steps,
      arr: el.dataset.arr,
      box: el.querySelector(".plate-box"),
      active: el.querySelector(".active-dish"),
      photo: el.querySelector(".zone-right .dish-photo"),
      count: el.querySelector(".count-label"),
      of: el.querySelector(".of"),
      buttons: Array.from(el.querySelectorAll("[data-step]")),
      index: -1,
      progress: 0,
    };
  });
  function activate(c, i) {
    if (c.index === i) return;
    c.index = i;
    const step = c.steps[i],
      f = foods.get(step.dataset.slug);
    c.steps.forEach((s, n) => s.classList.toggle("active", n === i));
    c.buttons.forEach((b, n) => b.setAttribute("aria-current", n === i));
    c.count.textContent = pad(i + 1);
    c.of.textContent = pad(i + 1) + " / " + pad(c.steps.length);
    const key = onPlate[c.arr]?.[step.dataset.slug];
    const lit = !!(stage && key && !stage.api.hasModel);
    c.active.classList.remove("swap-in");
    void c.active.offsetWidth;
    c.active.innerHTML = `<small>${pad(i + 1)} · ${h(f.groupName || "")}</small><h3>${h(f.name)}</h3><p>${h(describe(f, step.querySelector("p").textContent))}</p><div class="story-cta">${cta(f)}${lit ? '<span class="on-plate">✦ Highlighted on the platter</span>' : ""}</div>`;
    c.active.classList.add("swap-in");
    if (!mobile.matches) {
      const old = c.photo.firstElementChild;
      const next = document.createElement("div");
      next.style.cssText = "position:absolute;inset:0";
      next.innerHTML = step.querySelector(".dish-photo").innerHTML;
      next.className = "out";
      c.photo.append(next);
      requestAnimationFrame(() => {
        next.classList.remove("out");
        old?.classList.add("out");
        setTimeout(() => old?.remove(), 800);
      });
    }
  }
  for (const c of chapters) {
    activate(c, 0);
    c.buttons.forEach(
      (b, n) =>
        (b.onclick = () => {
          if (mobile.matches) c.steps[n].scrollIntoView({ block: "center" });
          else {
            const top = c.el.getBoundingClientRect().top + scrollY,
              travel = c.el.offsetHeight - innerHeight;
            scrollTo({ top: top + ((n + 0.5) / c.steps.length) * travel, behavior: "smooth" });
          }
        }),
    );
  }
  // Desktop scroll steps are spacers; keep their duplicate controls out of the tab order.
  const syncInert = () =>
    chapters.forEach((c) => c.steps.forEach((s) => (s.inert = !mobile.matches)));
  syncInert();
  mobile.addEventListener("change", syncInert);

  let observer;
  function observeMobile() {
    observer?.disconnect();
    if (!mobile.matches) return;
    observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            const c = chapters.find((c) => c.el.contains(e.target));
            activate(c, Number(e.target.dataset.i));
          }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    chapters.forEach((c) => c.steps.forEach((s) => observer.observe(s)));
  }
  observeMobile();
  mobile.addEventListener("change", observeMobile);

  let ticking = false;
  function update() {
    ticking = false;
    const vh = innerHeight;
    let best = null,
      bestArea = 0;
    // Hero
    if (hero) {
      const r = hero.getBoundingClientRect();
      const area = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
      if (area > bestArea) {
        best = { box: hero, arr: "lunch", p: Math.min(1, Math.max(0, -r.top / r.height)) };
        bestArea = area;
      }
    }
    for (const c of chapters) {
      const r = c.el.getBoundingClientRect();
      const travel = Math.max(1, c.el.offsetHeight - vh);
      c.progress = Math.min(1, Math.max(0, -r.top / travel));
      c.el.style.setProperty("--p", c.progress.toFixed(4));
      if (!mobile.matches && r.top < vh && r.bottom > 0)
        activate(c, Math.min(c.steps.length - 1, Math.floor(c.progress * c.steps.length)));
      const b = c.box.getBoundingClientRect();
      const area = Math.max(0, Math.min(b.bottom, vh) - Math.max(b.top, 0)) * 1.3;
      if (r.top < vh * 0.5 && r.bottom > vh * 0.5 && area > bestArea) {
        best = { box: c.box, arr: c.arr, p: c.progress, chapter: c };
        bestArea = area;
      }
    }
    if (!stage) return;
    if (!best) return stage.api.stop();
    stage.attach(best.box, best.arr);
    if (best.chapter) {
      const c = best.chapter;
      const key = onPlate[c.arr]?.[c.steps[c.index]?.dataset.slug];
      stage.api.highlight(key || null);
    } else stage.api.highlight(null);
    if (!stage.still)
      stage.api.setView({
        turn: best.p * Math.PI * 1.1 - 0.4,
        tilt: best.chapter ? 0.58 + Math.sin(best.p * Math.PI) * 0.28 : 0.62 - best.p * 0.15,
      });
    if (!document.hidden) stage.api.start();
  }
  const request = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };
  addEventListener("scroll", request, { passive: true });
  addEventListener("resize", () => {
    stage?.reframe();
    request();
  });
  document.addEventListener("visibilitychange", () =>
    document.hidden ? stage?.api.stop() : request(),
  );
  if (stage && !stage.still)
    addEventListener(
      "pointermove",
      (e) => {
        if (pointer.matches)
          stage.api.setPointer(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5);
      },
      { passive: true },
    );
  update();
}
