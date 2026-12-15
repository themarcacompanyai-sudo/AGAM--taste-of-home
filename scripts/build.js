import { cp, mkdir, writeFile, rm } from "node:fs/promises";
import { dirname } from "node:path";
import { pages } from "../public/pages.js";
import { documentPage } from "../lib/seo.js";
process.env.NODE_ENV = "production";
const { readOnly, publicCatalog, siteOrigin } = await import("../lib/db.js");
const output = "dist";
await rm(output,{recursive:true,force:true});
await cp("public", output, {
  recursive: true,
  filter: (path) => !path.startsWith("public/uploads"),
});
if (readOnly) {
  const db = await publicCatalog();
  for (const path of [
    ...Object.keys(pages(db)),
    "/cart",
    "/checkout",
    "/catering/request",
    "/sitemap.xml",
  ]) {
    const target =
      output +
      (path === "/"
        ? "/index.html"
        : path === "/sitemap.xml"
          ? path
          : path + ".html");
    await mkdir(dirname(target), { recursive: true });
    const html = await documentPage(
      new URL(path, siteOrigin),
      siteOrigin,
      db,
      {},
    );
    await writeFile(target, html);
  }
  await writeFile(
    output + "/robots.txt",
    "User-agent: *\nDisallow: /admin\nSitemap: " +
      siteOrigin +
      "/sitemap.xml\n",
  );
  console.log("Built static browse-only AGAM menu");
}
