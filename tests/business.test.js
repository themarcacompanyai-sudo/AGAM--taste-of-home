import test from "node:test";
import assert from "node:assert/strict";
import {
  calculate,
  slots,
  defaults,
  revisionTotal,
  can,
  tablePermission,
} from "../public/model.js";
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
  takeaway: 100,
};
const db = { settings, foods: [f] };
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
test("takeaway slots and delivery retirement", () => {
  const order = (time, kind = "takeaway") =>
    calculate({ kind, items: { a: 1 } }, db, { date, time }, true);
  assert.deepEqual(slots(date, settings, [f]), [
    "08:00",
    "08:30",
    "09:00",
    "09:30",
  ]);
  assert.throws(() => order("08:05"));
  assert.throws(() => order("10:00"));
  assert.equal(order("08:30").total, 100);
  assert.throws(() => order("08:30", "delivery"), /takeaway or catering/);
  assert.equal(order("08:30").extras.delivery, undefined);
});
test("quotation revision totals in paise", () => {
  const v = {
    food: 1000000,
    charges: [
      { label: "Transport", amount: 150000 },
      { label: "Staff", amount: 250050 },
    ],
    tax: 70000,
    discount: 50000,
  };
  assert.deepEqual(revisionTotal(v), { services: 400050, total: 1420050 });
  assert.equal(revisionTotal({ ...v, charges: [] }).total, 1020000);
});
test("role permissions", () => {
  const owner = { permissions: ["*"] },
    menu = { permissions: ["overview", "menu", "pricing"] };
  assert.ok(can(owner, "staff"));
  assert.ok(can(menu, tablePermission.foods));
  assert.ok(can(menu, tablePermission.pricing));
  assert.ok(!can(menu, tablePermission.content));
  assert.ok(!can(menu, "orders"));
  assert.ok(!can(null, "menu"));
});
