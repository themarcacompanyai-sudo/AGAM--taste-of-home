import PDF from "pdfkit";
import { money, check, feeLabels } from "../public/model.js";

// PDFKit's standard fonts are Latin-1 only, so rupee amounts are written as "INR".
const inr = (n) => (n == null ? "To be confirmed" : money(n).replace("₹", "INR "));
const C = {
  green: "#10291b",
  brand: "#287d18",
  maroon: "#64143e",
  gold: "#d4a017",
  cream: "#fff9ef",
  ink: "#20211c",
  muted: "#6b6a60",
};
const modelLabel = {
  person: "per guest",
  batch: "per batch",
  package: "package",
  custom: "custom quote",
  unit: "each",
};

function layout(title, subtitle) {
  const doc = new PDF({ size: "A4", margin: 48, info: { Title: title } }),
    buffers = [];
  const done = new Promise((resolve) =>
    doc
      .on("data", (b) => buffers.push(b))
      .on("end", () => resolve(Buffer.concat(buffers))),
  );
  const W = doc.page.width;
  doc.rect(0, 0, W, 118).fill(C.green);
  doc.rect(0, 118, W, 4).fill(C.gold);
  // Logo on its own white plate: the supplied PNG has a white background.
  doc.roundedRect(48, 26, 150, 72, 8).fill("#ffffff");
  doc.image("public/assets/logo.png", 56, 32, { fit: [134, 60] });
  doc
    .fillColor("#f5d77a")
    .font("Helvetica-Bold")
    .fontSize(9)
    .text(subtitle.toUpperCase(), 230, 38, { characterSpacing: 2 })
    .fillColor("#ffffff")
    .font("Times-Roman")
    .fontSize(24)
    .text(title, 230, 54)
    .font("Helvetica")
    .fontSize(9)
    .fillColor("#d9e6dc")
    .text("AGAM – Taste of Home · Perumbakkam, Chennai", 230, 86);
  doc.y = 146;
  doc.x = 48;
  return { doc, done };
}
function pairs(doc, rows) {
  const top = doc.y,
    colW = (doc.page.width - 96) / 2;
  rows.forEach(([k, v], i) => {
    const x = 48 + (i % 2) * colW,
      y = top + Math.floor(i / 2) * 30;
    doc
      .font("Helvetica-Bold")
      .fontSize(7.5)
      .fillColor(C.muted)
      .text(k.toUpperCase(), x, y, { characterSpacing: 1, width: colW - 12 })
      .font("Helvetica")
      .fontSize(10)
      .fillColor(C.ink)
      .text(String(v ?? "—"), x, y + 10, { width: colW - 12, lineBreak: false, ellipsis: true });
  });
  doc.y = top + Math.ceil(rows.length / 2) * 30 + 8;
  doc.x = 48;
}
function heading(doc, text) {
  doc.moveDown(0.6);
  doc
    .font("Times-Roman")
    .fontSize(15)
    .fillColor(C.maroon)
    .text(text, 48, doc.y);
  doc
    .moveTo(48, doc.y + 2)
    .lineTo(doc.page.width - 48, doc.y + 2)
    .lineWidth(0.6)
    .strokeColor(C.gold)
    .stroke();
  doc.y += 8;
}
function table(doc, head, rows, widths) {
  const x0 = 48;
  const draw = (cells, bold, fill) => {
    if (doc.y > doc.page.height - 120) doc.addPage();
    const y = doc.y;
    if (fill) doc.rect(x0, y - 3, doc.page.width - 96, 18).fill(fill);
    let x = x0 + 6;
    cells.forEach((c, i) => {
      doc
        .font(bold ? "Helvetica-Bold" : "Helvetica")
        .fontSize(bold ? 8 : 9.5)
        .fillColor(bold ? C.green : C.ink)
        .text(String(c), x, y, {
          width: widths[i] - 8,
          align: i === cells.length - 1 ? "right" : "left",
          lineBreak: false,
          ellipsis: true,
        });
      x += widths[i];
    });
    doc.y = y + 18;
  };
  draw(head, true, "#f3ead8");
  rows.forEach((r, i) => draw(r, false, i % 2 ? "#fbf6ec" : null));
}
function totals(doc, rows) {
  const x = doc.page.width - 48 - 240;
  doc.moveDown(0.4);
  for (const [k, v, strong] of rows) {
    const y = doc.y;
    if (strong) doc.rect(x, y - 4, 240, 22).fill(C.green);
    doc
      .font(strong ? "Helvetica-Bold" : "Helvetica")
      .fontSize(strong ? 11 : 9.5)
      .fillColor(strong ? "#ffffff" : C.ink)
      .text(k, x + 8, y, { width: 130 })
      .text(v, x + 120, y, { width: 112, align: "right" });
    doc.y = y + (strong ? 24 : 16);
  }
  doc.x = 48;
}
function footer(doc, text) {
  doc.moveDown(1.2);
  doc
    .font("Helvetica")
    .fontSize(8.5)
    .fillColor(C.muted)
    .text(text, 48, doc.y, { width: doc.page.width - 96 });
}
function customerRows(c, reference) {
  return [
    ["Reference", reference || "Not yet submitted"],
    ["Customer", c.name],
    ["Mobile", c.phone],
    ["Email", c.email || "—"],
    ["Event", c.event],
    ["Guests", c.guests],
    ["Date and time", c.date + " · " + c.time + " IST"],
    ["Location", c.location],
    ["Address", [c.address, c.pin].filter(Boolean).join(", ")],
    ["Requirements", c.requirements || "—"],
  ];
}
const lineRows = (lines) =>
  lines.map((l) => [
    l.name,
    l.capacity ? "Serves " + l.capacity : "×" + l.units,
    modelLabel[l.model] || l.model,
    inr(l.rate),
    inr(l.total),
  ]);
const widths = [190, 80, 80, 74, 75];

export async function quotation(q, id) {
  const [row] = await q(
    "select v.*,r.customer,r.reference,r.summary from revisions v join requests r on r.id=v.request where v.id=$1",
    id,
  );
  check(row, "Revision unavailable.");
  const v = row.data,
    c = row.customer;
  const [{ n }] = await q(
    "select count(*)::int as n from revisions where request=$1 and created<=$2",
    row.request,
    row.created,
  );
  const { doc, done } = layout(
    v.approved ? "Catering Quotation" : "Draft Quotation",
    "Revision " + n + " · " + new Date(row.created).toISOString().slice(0, 10),
  );
  pairs(doc, customerRows(c, row.reference));
  heading(doc, "Selected menu");
  const lines = (
    await q("select snapshot from lines where request=$1", row.request)
  ).map((r) => r.snapshot);
  table(doc, ["Dish", "Quantity", "Pricing", "Rate", "Initial estimate"], lineRows(lines), widths);
  heading(doc, "Quotation");
  const charges =
    v.charges ||
    (v.services ? [{ label: "Services", amount: v.services }] : []);
  totals(doc, [
    ["Food", inr(v.food)],
    ...charges.map((ch) => [ch.label, inr(ch.amount)]),
    ["Tax", inr(v.tax)],
    ["Discount", "− " + inr(v.discount)],
    [v.approved ? "Approved total" : "Draft total", inr(v.total), true],
  ]);
  if (v.serviceDetails) {
    heading(doc, "Service details");
    doc.font("Helvetica").fontSize(10).fillColor(C.ink).text(v.serviceDetails);
  }
  if (v.notes) {
    heading(doc, "Notes");
    doc.font("Helvetica").fontSize(10).fillColor(C.ink).text(v.notes);
  }
  footer(
    doc,
    (v.approved
      ? "This quotation has been approved by the AGAM catering team."
      : "Draft for discussion. Final pricing is confirmed only on an approved quotation.") +
      " No payment has been collected online. Payment arrangements are agreed directly with AGAM.",
  );
  doc.end();
  return done;
}

export async function estimate({ customer: c, summary: s, reference }) {
  const { doc, done } = layout("Catering Estimate", "Automated estimate");
  pairs(doc, customerRows(c, reference));
  heading(doc, "Selected menu");
  table(doc, ["Dish", "Quantity", "Pricing", "Rate", "Estimate"], lineRows(s.lines), widths);
  heading(doc, "Estimated quotation");
  totals(doc, [
    ["Food", inr(s.subtotal)],
    ...Object.entries(s.extras)
      .filter(([, n]) => n)
      .map(([k, n]) => [
        feeLabels[k] || k,
        (k === "discount" ? "− " : "") + inr(n),
      ]),
    ["Tax", inr(s.tax)],
    ["Estimated total", s.total == null ? "Requires review" : inr(s.total), true],
  ]);
  footer(
    doc,
    "This is an automated estimate, not a confirmed quotation. Dishes marked 'To be confirmed' are priced by the AGAM catering team. The final quotation is issued after the team reviews your date, venue and menu. No payment has been collected.",
  );
  doc.end();
  return done;
}
