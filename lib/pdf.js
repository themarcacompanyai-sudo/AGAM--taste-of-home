import PDF from "pdfkit";
import { money, check } from "../public/model.js";
export async function quotation(q, id) {
  const [row] = await q(
    "select v.*,r.customer from revisions v join requests r on r.id=v.request where v.id=$1",
    id,
  );
  check(row, "Revision unavailable.");
  const v = row.data,
    c = row.customer,
    doc = new PDF({ size: "A4", margin: 48 }),
    buffers = [];
  const done = new Promise((resolve) =>
    doc
      .on("data", (b) => buffers.push(b))
      .on("end", () => resolve(Buffer.concat(buffers))),
  );
  doc
    .fillColor("#64143e")
    .fontSize(24)
    .text("AGAM   /   Taste of Home")
    .moveDown()
    .fontSize(16)
    .text((v.approved ? "Approved" : "Draft") + " catering quotation")
    .fontSize(11)
    .fillColor("#10291b");
  const line = (s) => doc.moveDown(0.6).text(s.replaceAll("₹", "INR "));
  line("Request " + row.request);
  line(
    "Revision " +
      row.id +
      "   " +
      new Date(row.created).toISOString().slice(0, 10),
  );
  line(
    c.name +
      "   |   " +
      c.event +
      "   |   " +
      c.date +
      " " +
      c.time +
      "   |   " +
      c.guests +
      " guests",
  );
  line(c.address + ", " + c.pin);
  for (const { snapshot: l } of await q(
    "select snapshot from lines where request=$1",
    row.request,
  ))
    line(
      l.name +
        "   /   " +
        l.capacity +
        " servings   /   " +
        money(l.total) +
        " (initial estimate)",
    );
  line(v.serviceDetails);
  for (const k of ["food", "services", "tax", "discount", "total"])
    line(k.toUpperCase() + "   " + money(v[k]));
  line(v.notes);
  doc.end();
  return done;
}
