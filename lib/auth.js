import { env, hosted, tx } from "./db.js";
import { createHash, timingSafeEqual } from "node:crypto";
import { check } from "../public/model.js";

import { mkdir, writeFile } from "node:fs/promises";
const sessions = new Map(),
  url = env.NEXT_PUBLIC_SUPABASE_URL;
const digest = (s) => createHash("sha256").update(s).digest();
export async function limit(ip, scope, max) {
  const [r] = await tx(async (q) => {
    await q("delete from limits where expires<now()");
    return q(
      "insert into limits values($1,1,now()+interval '10 minutes') on conflict(key) do update set hits=limits.hits+1 returning hits",
      digest(scope + ip).toString("hex"),
    );
  });
  check(r.hits <= max, "Too many attempts. Try again in ten minutes.");
}
export async function auth(req, res, action, b) {
  let token = req.headers.cookie?.match(/(?:^|; )agam=([^;]+)/)?.[1];
  function cookie(value, age) {
    res.setHeader(
      "Set-Cookie",
      "agam=" +
        value +
        "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
        age +
        (hosted ? "; Secure" : ""),
    );
  }
  if (action === "logout") {
    sessions.delete(token);
    cookie("", 0);
    return;
  }
  const login = action === "login";
  let actor;
  if (hosted) {
    const response = await fetch(
      url + "/auth/v1/" + (login ? "token?grant_type=password" : "user"),
      {
        method: login ? "POST" : "GET",
        headers: {
          apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
          "Content-Type": "application/json",
          ...(login ? {} : { Authorization: "Bearer " + token }),
        },
        body: login
          ? JSON.stringify({ email: b.email, password: b.password })
          : undefined,
      },
    );
    if (response.ok) {
      const data = await response.json(),
        user = login ? data.user : data;
      if (login) token = data.access_token;
      if (
        user?.id &&
        (await tx((q) => q("select id from admins where id=$1", user.id)))
          .length
      )
        actor = user.id;
    }
  } else {
    if (
      login &&
      (!env.ADMIN_BOOTSTRAP_EMAIL || b.email === env.ADMIN_BOOTSTRAP_EMAIL) &&
      env.LOCAL_ADMIN_PASSWORD?.length >= 12 &&
      typeof b.password === "string" &&
      timingSafeEqual(digest(b.password), digest(env.LOCAL_ADMIN_PASSWORD))
    ) {
      token = crypto.randomUUID();
      sessions.set(token, Date.now() + 3600000);
    }
    if (sessions.get(token) > Date.now()) actor = "local";
  }
  if (!actor)
    throw Object.assign(Error("Administrator sign-in required."), {
      safe: true,
      status: 401,
    });
  if (login) cookie(token, 3600);
  return actor;
}
export async function upload(bytes) {
  const name = crypto.randomUUID() + ".webp";
  const { default: sharp } = await import("sharp");
  const source = sharp(bytes, { limitInputPixels: 25000000 });
  check(
    ["jpeg", "png", "webp", "avif"].includes((await source.metadata()).format),
    "Use JPEG, PNG or WebP.",
  );
  const image = await source
    .rotate()
    .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
    .webp()
    .toBuffer();
  if (env.AGAM_TEST && !hosted) return { url: "/uploads/" + name };
  if (!hosted) {
    await mkdir("public/uploads", { recursive: true });
    await writeFile("public/uploads/" + name, image);
    return { url: "/uploads/" + name };
  }
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  const r = await fetch(url + "/storage/v1/object/agam/" + name, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "image/webp",
    },
    body: image,
  });
  check(r.ok, "Storage upload failed. Check the bucket configuration.");
  return { url: url + "/storage/v1/object/public/agam/" + name };
}
