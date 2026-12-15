import test from "node:test";
import assert from "node:assert/strict";
import { calculate, slots, defaults } from "../public/model.js";
const settings = {
  ...defaults.settings,
  open: "08:00",
  close: "10:00",
  slotMinutes: 30,
  prepMinutes: 5,
};
const f = {
  id: "a",
  name: "Test",
  available: true,
  enabled: true,
  catering: true,
  model: "batch",
  price: 111,
  delivery: 120,
  takeaway: 100,
};
const db = {
  settings,
  foods: [f],
  areas: [{ pin: "600001", active: true, minimum: 100, fee: 20, minutes: 5 }],
};
const cart = { kind: "catering", items: { a: 1 } },
  date = "2099-01-01";
function quote(guests, changes = {}, fees = {}) {
  return calculate(
    cart,
    {
      ...db,
      settings: { ...settings, ...fees },
      foods: [{ ...f, ...changes }],
    },
    { guests },
  );
}
for (const [g, n] of [
  [50, 1],
  [100, 2],
  [120, 3],
  [150, 3],
])
  test("50 guest batch at " + g, () => {
    const v = quote(g);
    assert.equal(v.total, 111 * n);
    assert.equal(v.lines[0].capacity, n * 50);
  });
test("batch override, package, person and custom", () => {
  assert.equal(quote(120, { batch: 35 }).total, 444);
  assert.equal(quote(120, { model: "package" }).total, 111);
  assert.equal(quote(120, { model: "person" }).total, 13320);
  assert.equal(quote(120, { model: "custom" }).total, null);
  assert.equal(quote(120, { price: null }).total, null);
  assert.equal(
    quote(120, {}, { transport: 100, discount: 33, taxPercent: 10 }).total,
    440,
  );
});
test("reject invalid capacity and unavailable dishes", () => {
  for (const g of [0, -1, 3.5, 100001]) assert.throws(() => quote(g));
  assert.throws(() => quote(120, { maxGuests: 140 }));
  assert.throws(() => quote(20, { minGuests: 50 }));
  assert.throws(() => quote(20, { available: false }));
});
test("delivery gates, minimums and slot validation", () => {
  const order = (pin, time, kind = "delivery", area = {}) =>
    calculate(
      { kind, items: { a: 1 } },
      { ...db, areas: [{ ...db.areas[0], ...area }] },
      { pin, date, time },
      true,
    );
  assert.deepEqual(slots(date, settings, [f]), [
    "08:00",
    "08:30",
    "09:00",
    "09:30",
  ]);
  assert.throws(() => order("600100", "08:00"));
  assert.throws(() => order("600001", "08:00", "delivery", { minimum: 121 }));
  assert.throws(() => order("600001", "10:00"));
  assert.throws(() => order("600001", "08:05", "takeaway"));
  assert.equal(order("600001", "08:30").total, 140);
  assert.equal(order(null, "08:30", "takeaway").total, 100);
});
