import http from "node:http";
import { readFile } from "node:fs/promises";
import handler from "./api/agam.js";
import { tx, readOnly } from "./lib/db.js";
if (!readOnly) await tx((q) => q("select 1"));
http
  .createServer(async (req, res) => {
    const p = new URL(req.url, "http://localhost").pathname;
    if (/^\/(assets\/|uploads\/|vendor\/|fonts\/)?[\w-]+\.(js|css|webp|png|mp4|woff2|glb|svg)$/.test(p)) {
      try {
        const buf = await readFile("public" + p);
        res.setHeader(
          "Content-Type",
          {
            js: "text/javascript",
            css: "text/css",
            webp: "image/webp",
            png: "image/png",
            mp4: "video/mp4",
            woff2: "font/woff2",
            glb: "model/gltf-binary",
            svg: "image/svg+xml",
          }[p.split(".").pop()],
        );
        return res.end(buf);
      } catch {
        res.writeHead(404);
        return res.end();
      }
    }
    return handler(req, res);
  })
  .listen(Number(process.env.PORT || 3000), "127.0.0.1", () =>
    console.log(
      "Listening on " + (process.env.SITE_URL || "http://localhost:3000"),
    ),
  );
