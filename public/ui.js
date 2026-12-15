export const main = document.querySelector("main"),
  $ = (s) => document.querySelector(s);
export const h = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
export const label = (s) =>
  s
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (c) => c.toUpperCase())
    .replaceAll("-", " ");
export const link = (path, name, cls = "btn") =>
  `<a class="${cls}" href="${h(path)}">${h(name)}</a>`;
export const img = (src, alt, cls = "") =>
  `<img class="${cls}" src="${h(src || "/assets/logo.png")}" alt="${h(alt)}" loading="lazy">`;
export const input = (
  key,
  type = "text",
  title = label(key),
  value = "",
  extra = "required",
) =>
  `<label>${h(title)}<input name="${key}" type="${type}" value="${h(value)}" ${extra}></label>`;
export const options = (items, value) =>
  items
    .map((i) => `<option ${i === value ? "selected" : ""}>${h(i)}</option>`)
    .join("");
export const select = (key, items, value, title = label(key)) =>
  `<label>${h(title)}<select name="${key}" required>${options(items, value)}</select></label>`;
export const grid = (items) => `<div class="grid">${items.join("")}</div>`;
export const section = (title, body, cls = "") =>
  `<section class="${cls}"><h2>${h(title)}</h2>${body}</section>`;
export const entries = (o) =>
  Object.entries(o)
    .map(([k, v]) =>
      v != null && v !== ""
        ? `<div class="row"><span>${h(label(k))}</span><b>${h(v)}</b></div>`
        : "",
    )
    .join("");
export function toast(s) {
  $("#toast").textContent = s;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => ($("#toast").textContent = ""), 4500);
}
export async function api(action, data) {
  const r = await fetch(
    "/api/" + action,
    data
      ? {
          method: "POST",
          headers: {
            "Content-Type":
              data instanceof File
                ? "application/octet-stream"
                : "application/json",
          },
          body: data instanceof File ? data : JSON.stringify(data),
        }
      : {},
  );
  const v = await r.json();
  if (!r.ok) throw Object.assign(Error(v.error), { status: r.status });
  return v;
}
