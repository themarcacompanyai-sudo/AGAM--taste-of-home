import {
  tx,
  catalog,
  env,
  readOnly,
  siteOrigin as origin,
  publicCatalog,
} from "../lib/db.js";
import { auth, limit, upload } from "../lib/auth.js";
import { submit, records, update, save } from "../lib/workflows.js";

import { check } from "../public/model.js";
import { documentPage } from "../lib/seo.js";

async function body(req, raw) {
  if (req.body !== undefined) return req.body;
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    check(size <= (raw ? 4194304 : 200000), "Request too large.");
    chunks.push(c);
  }
  const bytes = Buffer.concat(chunks);
  return raw ? bytes : JSON.parse(bytes.toString() || "{}");
}
export default async function handler(req, res) {
  const url = new URL(req.url, origin),
    path = url.pathname,
    action = path.split("/")[2];
  const send = (v, type = "application/json") => {
    res.setHeader("Content-Type", type);
    res.end(type === "application/json" ? JSON.stringify(v) : v);
  };
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' https: data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  );
  try {
    if (path === "/robots.txt")
      return send(
        "User-agent: *\nDisallow: /admin\nSitemap: " + origin + "/sitemap.xml",
        "text/plain",
      );
    if (!path.startsWith("/api/")) {
      const destination =
        {
          "/order": "/order-food",
          "/menu": "/order-food",
          "/breakfast-catering": "/catering/breakfast",
          "/lunch-catering": "/catering/lunch",
          "/index.html": "/",
        }[path] ||
        (path.length > 1 && path.endsWith("/")
          ? path.replace(/\/+$/, "")
          : null);
      if (destination && !destination.startsWith("//")) {
        res.writeHead(301, { Location: destination + url.search });
        return res.end();
      }
      const db = path.startsWith("/admin") ? null : await publicCatalog();
      return send(
        await documentPage(url, origin, db, res),
        path === "/sitemap.xml"
          ? "application/xml"
          : "text/html; charset=utf-8",
      );
    }
    if (action === "catalog") {
      res.setHeader("Cache-Control", "public,max-age=0,must-revalidate");
      return send(await publicCatalog());
    }
    if (readOnly) {
      res.statusCode = 503;
      return send({
        error:
          "Online ordering and administration are temporarily unavailable. Please try again later.",
      });
    }
    const read = ["admin", "pdf"].includes(action);
    if (!read)
      check(
        req.method === "POST" && req.headers.origin === origin,
        "Invalid submission origin.",
      );
    const ip = env.VERCEL ? req.headers["x-real-ip"] : req.socket.remoteAddress;
    if (["login", "submit"].includes(action))
      await limit(ip, action, action === "login" ? 10 : 25);
    const b = read ? {} : await body(req, action === "upload");
    if (action === "submit") return send(await tx((q) => submit(q, b)));
    const actor = await auth(req, res, action, b);
    switch (action) {
      case "login":
      case "logout":
        return send({ ok: true });
      case "admin":
        return send(
          await tx(async (q) => ({
            ...(await catalog(q, true)),
            ...(await records(q)),
          })),
        );
      case "save":
        return send(await tx((q) => save(q, b, actor)));
      case "update":
        return send(await tx((q) => update(q, b, actor)));
      case "upload":
        return send(await upload(b));
      case "pdf":
        const { quotation } = await import("../lib/pdf.js");
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="AGAM-quotation.pdf"',
        );
        return send(
          await tx((q) => quotation(q, url.searchParams.get("id"))),
          "application/pdf",
        );
      default:
        res.statusCode = 404;
        send({ error: "Unknown action." });
    }
  } catch (e) {
    res.statusCode = e.status || 400;
    if (!e.safe) console.error(e.name, e.code, e.issues?.[0]?.path);
    send({
      error: e.safe
        ? e.message
        : e.issues
          ? "Check " + e.issues[0].path.join(" ") + ". " + e.issues[0].message
          : e.code === "23505"
            ? "Already saved. Check the existing record."
            : "Unable to complete this request. Check the details and retry.",
    });
  }
}
