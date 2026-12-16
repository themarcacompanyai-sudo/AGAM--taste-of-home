import { z } from "zod";
import {
  fields,
  states,
  legacyStates,
  types,
  calculate,
  check,
  today,
  can,
  tablePermission,
  revisionTotal,
} from "../public/model.js";
import { catalog, hosted } from "./db.js";
import { hashPassword } from "./auth.js";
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
  model: z.string().regex(/^(\/uploads\/|https:\/\/)[^"<> ]+\.glb$/),
  email: z.email().max(254),
  secret: z.string().min(12).max(200),
  items: z.array(id),
  categories: z.array(id).min(1),
};
schemas.images = z.array(schemas.image).max(12);
const denied = () =>
  Object.assign(Error("Your role does not allow this action."), {
    safe: true,
    status: 403,
  });
export const allow = (actor, permission) => {
  if (!can(actor, permission)) throw denied();
};
const contact = {
  name: required.max(120),
  phone: z.string().regex(/^[6-9]\d{9}$/),
  email: z.union([z.email(), z.literal("")]).optional(),
  date,
  time,
};
// Validates a public cart and customer exactly as checkout does.
export function parseRequest(b) {
  const cart = z
    .object({
      kind: z.enum(["takeaway", "catering"]),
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
      ...(cat
        ? {
            address: required,
            pin,
            notes: str.optional(),
            guests: z.int().min(1).max(100000),
            location: required,
            event: z.enum(types),
            requirements: str.optional(),
          }
        : { notes: str.optional() }),
    })
    .parse(b.customer);
  return { cart, customer, cat };
}
const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function reference(kind) {
  const day = today().slice(2).replaceAll("-", "");
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return (
    "AGM-" +
    (kind === "catering" ? "C" : "T") +
    "-" +
    day +
    "-" +
    Array.from(bytes, (n) => alphabet[n % alphabet.length]).join("")
  );
}
export async function submit(q, b) {
  const ref = id.parse(b.id);
  const { cart, customer, cat } = parseRequest(b);
  check(
    Date.parse(customer.date + "T" + customer.time + ":00+05:30") > Date.now(),
    "Choose a future date and time.",
  );
  const summary = calculate(cart, await catalog(q), customer, true);
  check(
    JSON.stringify(summary) === JSON.stringify(b.review),
    "Menu or pricing changed. Refresh and review again.",
  );
  const { lines, ...totals } = summary,
    code = reference(cart.kind);
  await q(
    "insert into requests(id,kind,customer,summary,status,reference) values($1,$2,$3,$4,$5,$6)",
    ref,
    cart.kind,
    customer,
    totals,
    states[cat ? "catering" : "food"][0],
    code,
  );
  for (const l of lines)
    await q("insert into lines values($1,$2,$3)", ref, l.id, l);
  await audit(q, "Customer", "Submitted " + code, ref);
  return { ref, reference: code };
}
const who = (actor) =>
  typeof actor === "string" ? actor : actor.email + " · " + actor.roleName;
const audit = (q, actor, action, ref = null, note = "", entity = null) =>
  q(
    "insert into audit(actor,action,request,note,entity) values($1,$2,$3,$4,$5)",
    who(actor),
    action,
    ref,
    note,
    entity,
  );
async function saveStaff(q, b, actor, key) {
  const data = z
    .object({
      email: schemas.email,
      name: str.max(120).nullish(),
      role: z.enum(fields.staff.role),
      active: z.boolean(),
      password: z.union([z.literal(""), schemas.secret]).nullish(),
    })
    .parse(b.data);
  const [existing] = b.id
    ? await q("select * from profiles where id=$1", key)
    : [];
  check(!b.id || existing, "Staff member not found.");
  if (existing?.id === actor.id)
    check(
      data.role === "owner" && data.active,
      "You cannot remove your own owner access.",
    );
  if (existing?.role === "owner" && (data.role !== "owner" || !data.active)) {
    const [{ n }] = await q(
      "select count(*)::int as n from profiles where role='owner' and active and id<>$1",
      key,
    );
    check(n > 0, "Keep at least one active owner.");
  }
  let userId = existing?.id || key,
    hash = existing?.password_hash || null;
  if (hosted) {
    if (!existing) {
      const [user] = await q(
        "select id from auth.users where lower(email)=lower($1) and email_confirmed_at is not null",
        data.email,
      );
      check(
        user,
        "Create and confirm this user in Supabase Authentication first, then add them here.",
      );
      userId = user.id;
    }
  } else {
    if (data.password) hash = await hashPassword(data.password);
    check(hash, "Set a local password of at least 12 characters.");
  }
  await q(
    "insert into profiles(id,email,name,role,active,password_hash) values($1,$2,$3,$4,$5,$6) on conflict(id) do update set email=$2,name=$3,role=$4,active=$5,password_hash=$6,updated=now()",
    userId,
    data.email,
    data.name || null,
    data.role,
    data.active,
    hash,
  );
  await audit(
    q,
    actor,
    "Saved staff " + data.email + " as " + data.role,
    null,
    "",
    "staff",
  );
  return { ok: true };
}
export async function save(q, b, actor) {
  if (b.table === "seo") {
    allow(actor, "seo");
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
    await audit(q, actor, "Updated SEO " + path, null, "", "seo");
    return { ok: true };
  }
  const table = z.enum(Object.keys(fields)).parse(b.table);
  allow(actor, tablePermission[table]);
  const key = b.id ? id.parse(b.id) : crypto.randomUUID();
  if (table === "staff") return saveStaff(q, b, actor, key);
  let title = key;
  if (b.remove) {
    check(
      ["categories", "events", "collections", "foods"].includes(table),
      "Archive this item instead.",
    );
    if (table === "foods") {
      const [used] = await q("select 1 from lines where food=$1 limit 1", key);
      check(
        !used,
        "This dish appears in past orders or quotations. Archive it instead so records stay intact.",
      );
    }
    await q("delete from " + table + " where id=$1", key);
  } else {
    const data = z
      .object(
        Object.fromEntries(
          Object.entries(fields[table]).map(([k, t]) => [
            k,
            Array.isArray(t)
              ? table === "collections" || table === "visual"
                ? z.enum(t).nullish()
                : z.enum(t)
              : ["required", "pin", "date", "categories", "check"].includes(t)
                ? schemas[t]
                : schemas[t].nullish(),
          ]),
        ),
      )
      .parse(b.data);
    title = data.name || data.title || table;
    if (table === "pricing") {
      check(
        !data.maxGuests || data.maxGuests >= (data.minGuests || 1),
        "Check guest limits.",
      );
      if (data.model === "custom") data.price = null;
      else
        check(
          data.price > 0 || !data.catering,
          "Enter a price, or choose Custom so the team quotes it.",
        );
      const [food] = await q("select name from foods where id=$1", key);
      check(food, "Dish not found.");
      title = food.name;
      await q(
        "insert into pricing(food,data) values($1,$2) on conflict(food) do update set data=$2,updated=now()",
        key,
        data,
      );
    } else if (["content", "settings", "faq", "visual"].includes(table)) {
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
      if (table === "foods") {
        if (rest.enabled)
          check(
            rest.takeaway > 0,
            "Set a takeaway price before enabling online orders.",
          );
        // Keep the retired delivery price on the record without exposing it for editing.
        const [old] = await q("select data from foods where id=$1", key);
        if (old?.data.delivery != null) rest.delivery = old.data.delivery;
      }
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
    } else {
      const { items, ...rest } = data;
      if (table === "collections")
        check(
          data.start <= data.end && items?.length,
          "Choose dishes and a valid date range.",
        );
      else check(data.date <= today(), "Choose a completed event date.");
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
  await audit(
    q,
    actor,
    (b.remove ? "Deleted " : "Saved ") + table + " · " + title,
    null,
    "",
    table,
  );
  return { ok: true };
}
const charge = z.object({
  label: required.max(80),
  amount: amount.max(100000000),
});
export async function update(q, b, actor) {
  const ref = id.parse(b.id),
    [r] = await q("select * from requests where id=$1 for update", ref);
  check(r, "Request not found.");
  const cat = r.kind === "catering";
  allow(actor, cat ? "catering" : "orders");
  const status = z
    .enum([...states[cat ? "catering" : "food"], r.status])
    .parse(b.status);
  if (!cat)
    check(
      status !== "Ready for Pickup" || r.kind === "takeaway",
      "Retired delivery orders can only be completed or cancelled.",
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
          charges: z.array(charge).max(20).default([]),
          serviceDetails: str,
          discount: amount,
          tax: amount,
          approved: z.boolean(),
          notes: str,
        })
        .parse(b.revise);
      Object.assign(v, revisionTotal(v), { by: who(actor) });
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
    status + (b.revise ? " · new quotation revision" : ""),
    ref,
    str.parse(b.note || ""),
  );
  return { ok: true };
}
// Returns only the records the signed-in role may see.
export async function records(q, actor) {
  const kinds = [
    ...(can(actor, "orders") ? ["takeaway", "delivery"] : []),
    ...(can(actor, "catering") ? ["catering"] : []),
  ];
  const requests = kinds.length
    ? await q(
        "select r.*,array(select snapshot from lines where request=r.id) as lines,array(select row_to_json(v) from revisions v where request=r.id order by created desc) as versions from requests r where kind = any($1) order by created desc",
        kinds,
      )
    : [];
  const visible = new Set(requests.map((r) => r.id));
  const activity = (
    await q("select * from audit order by created desc limit 2000")
  ).filter((a) =>
    can(actor, "audit") ? true : a.request && visible.has(a.request),
  );
  const staff = can(actor, "staff")
    ? await q(
        "select id,email,name,role,active,created,(password_hash is not null) as local_password from profiles order by created",
      )
    : [];
  const roleList = await q("select * from roles order by id");
  return {
    requests,
    activity,
    staff,
    roles: roleList,
    legacyStates,
    hosted,
    me: actor,
  };
}
