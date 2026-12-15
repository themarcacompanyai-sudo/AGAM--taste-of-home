import { z } from "zod";
import {
  fields,
  states,
  types,
  calculate,
  check,
  today,
} from "../public/model.js";
import { catalog } from "./db.js";
const str = z.string().trim().max(1500),
  required = str.min(1),
  pin = z.string().regex(/^[1-9]\d{5}$/),
  date = z.iso.date(),
  time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  id = z.uuid(),
  amount = z.int().min(0).max(9000000000000);
const schemas = {
  required,
  pin,
  date,
  time,
  text: str,
  area: str,
  check: z.boolean().default(false),
  positive: z.int().min(1).max(100000),
  integer: z.int().min(0).max(100000),
  money: amount.max(100000000),
  url: z.url({ protocol: /^https$/ }),
  image: z.string().regex(/^(\/assets\/|\/uploads\/|https:\/\/)[^"<> ]+$/),
  items: z.array(id),
  categories: z.array(id).min(1),
};
schemas.images = z.array(schemas.image);
const contact = {
  name: required,
  phone: z.string().regex(/^[6-9]\d{9}$/),
  email: z.union([z.email(), z.literal("")]).optional(),
  date,
  time,
};
const delivery = { address: required, pin, notes: str.optional() };
export async function submit(q, b) {
  const ref = id.parse(b.id);
  const cart = z
    .object({
      kind: z.enum(["takeaway", "delivery", "catering"]),
      items: z.record(id, z.int().min(1).max(100)),
    })
    .parse(b.cart);
  check(
    Object.keys(cart.items).length > 0 && Object.keys(cart.items).length <= 200,
    "Select dishes first.",
  );
  const cat = cart.kind === "catering";
  const customer = z
    .object({
      ...contact,
      ...(cart.kind === "takeaway" ? {} : delivery),
      ...(cat
        ? {
            guests: z.int().min(1).max(100000),
            location: required,
            event: z.enum(types),
            requirements: str.optional(),
          }
        : {}),
    })
    .parse(b.customer);
  check(
    Date.parse(customer.date + "T" + customer.time + ":00+05:30") > Date.now(),
    "Choose a future date and time.",
  );
  const summary = calculate(cart, await catalog(q), customer, true);
  check(
    JSON.stringify(summary) === JSON.stringify(b.review),
    "Menu or pricing changed. Refresh and review again.",
  );
  const { lines, ...totals } = summary;
  await q(
    "insert into requests(id,kind,customer,summary,status) values($1,$2,$3,$4,$5)",
    ref,
    cart.kind,
    customer,
    totals,
    states[cat ? "catering" : "food"][0],
  );
  for (const l of lines)
    await q("insert into lines values($1,$2,$3)", ref, l.id, l);
  await audit(q, "guest", "Submitted", ref);
  return { ref };
}
const audit = (q, actor, action, ref = null, note = "") =>
  q(
    "insert into audit(actor,action,request,note) values($1,$2,$3,$4)",
    actor,
    action,
    ref,
    note,
  );
export async function save(q, b, actor) {
  if (b.table === "seo") {
    const path = z
      .string()
      .regex(/^\/[a-z0-9/-]*$/)
      .max(180)
      .parse(b.path);
    const data = z
      .object({
        title: str,
        description: str,
        body: str,
        canonical: z.union([z.literal(""), schemas.url]),
        image: z.union([z.literal(""), schemas.image]),
        alt: str,
        noindex: z.boolean(),
      })
      .parse(b.data);
    await q(
      "insert into blocks(id,data) values('seo',jsonb_build_object($1::text,$2::jsonb)) on conflict(id) do update set data=blocks.data || excluded.data,updated=now()",
      path,
      data,
    );
    await audit(q, actor, "Updated SEO " + path);
    return { ok: true };
  }
  const table = z.enum(Object.keys(fields)).parse(b.table);
  const key = b.id ? id.parse(b.id) : crypto.randomUUID();
  if (b.remove) {
    check(
      ["categories", "areas", "events", "collections"].includes(table),
      "Archive this item instead.",
    );
    await q("delete from " + table + " where id=$1", key);
  } else {
    const data = z
      .object(
        Object.fromEntries(
          Object.entries(fields[table]).map(([k, t]) => [
            k,
            Array.isArray(t)
              ? z.enum(t)
              : ["required", "pin", "date", "categories", "check"].includes(t)
                ? schemas[t]
                : schemas[t].nullish(),
          ]),
        ),
      )
      .parse(b.data);
    if (table === "pricing") {
      check(
        !data.maxGuests || data.maxGuests >= (data.minGuests || 1),
        "Check guest limits.",
      );
      if (data.model === "custom") data.price = null;
      await q(
        "insert into pricing(food,data) values($1,$2) on conflict(food) do update set data=$2,updated=now()",
        key,
        data,
      );
    } else if (["content", "settings", "faq"].includes(table)) {
      if (table === "settings")
        check(
          ((!data.open && !data.close) ||
            (data.open < data.close &&
              data.slotMinutes &&
              data.prepMinutes != null)) &&
            data.batch &&
            data.taxPercent <= 100,
          "Check operating times, preparation time, batch and tax (0–100%).",
        );
      await q(
        "insert into blocks(id,data) values($1,$2) on conflict(id) do update set data=$2,updated=now()",
        table,
        data,
      );
    } else if (["foods", "categories"].includes(table)) {
      const { name, categories, ...rest } = data;
      const slug =
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || key;
      if (table === "foods" && rest.enabled)
        check(
          rest.takeaway > 0 || rest.delivery > 0,
          "Set a price before enabling online orders.",
        );
      await q(
        "insert into " +
          table +
          "(id,name,slug,data) values($1,$2,$3,$4) on conflict(id) do update set name=$2,data=$4,updated=now()",
        key,
        name,
        slug,
        rest,
      );
      if (categories) {
        await q("delete from assignments where food=$1", key);
        for (const c of categories)
          await q("insert into assignments values($1,$2)", key, c);
      }
    } else if (table === "areas") {
      const { pin, ...rest } = data;
      check(
        !data.active ||
          (data.fee != null && data.minimum != null && data.minutes),
        "Set a fee, minimum and travel time.",
      );
      await q(
        "insert into areas(id,pin,data) values($1,$2,$3) on conflict(id) do update set pin=$2,data=$3,updated=now()",
        key,
        pin,
        rest,
      );
    } else {
      const { items, ...rest } = data;
      if (table === "collections")
        check(
          data.start <= data.end && items?.length,
          "Choose dishes and a valid date range.",
        );
      else check(data.date <= today(), "Choose a completed event.");
      await q(
        "insert into " +
          table +
          "(id,data) values($1,$2) on conflict(id) do update set data=$2,updated=now()",
        key,
        rest,
      );
      if (items) {
        await q("delete from members where collection=$1", key);
        for (const food of items)
          await q("insert into members values($1,$2)", key, food);
      }
    }
  }
  await audit(q, actor, (b.remove ? "Deleted " : "Saved ") + table + " " + key);
  return { ok: true };
}
export async function update(q, b, actor) {
  const ref = id.parse(b.id),
    [r] = await q("select * from requests where id=$1 for update", ref);
  check(r, "Request not found.");
  const cat = r.kind === "catering",
    status = z.enum(states[cat ? "catering" : "food"]).parse(b.status);
  check(
    !(
      (status === "Ready for pickup" && r.kind !== "takeaway") ||
      (status === "Out for delivery" && r.kind !== "delivery")
    ),
    "Choose a status matching fulfilment.",
  );
  if (cat) {
    const versions = await q(
      "select * from revisions where request=$1 order by created desc",
      ref,
    );
    check(
      versions.length === b.version,
      "Quote changed. Reload before editing.",
    );
    let approved = versions[0]?.data.approved;
    if (b.revise) {
      const v = z
        .object({
          food: amount,
          services: amount,
          serviceDetails: str,
          discount: amount,
          tax: amount,
          approved: z.boolean(),
          notes: str,
        })
        .parse(b.revise);
      v.total = v.food + v.services + v.tax - v.discount;
      check(v.total >= 0, "Discount exceeds costs.");
      approved = v.approved;
      await q("insert into revisions(request,data) values($1,$2)", ref, v);
    }
    if (["Confirmed", "In Preparation", "Completed"].includes(status))
      check(approved, "Approve the latest quotation first.");
  } else if (b.payment) {
    const p = z
      .object({ amount, reference: required, provider: required })
      .parse(b.payment);
    check(
      r.payment_status === "Pending" && p.amount === r.summary.total,
      "Only a verified full payment can be recorded once.",
    );
    await q(
      "update requests set payment_status='Paid',paid_amount=$1,transaction_reference=$2,payment_provider=$3,paid_at=now() where id=$4",
      p.amount,
      p.reference,
      p.provider,
      ref,
    );
    await audit(q, actor, "Manually verified payment", ref, p.reference);
  }
  await q("update requests set status=$1 where id=$2", status, ref);
  await audit(
    q,
    actor,
    status + (b.revise ? " • new revision" : ""),
    ref,
    str.parse(b.note || ""),
  );
  return { ok: true };
}
export async function records(q) {
  const requests = await q(
    "select r.*,array(select snapshot from lines where request=r.id) as lines,array(select row_to_json(v) from revisions v where request=r.id order by created desc) as versions from requests r order by created desc",
  );
  return {
    requests,
    activity: await q("select * from audit order by created desc"),
  };
}
