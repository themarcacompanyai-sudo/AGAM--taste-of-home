import { env, hosted, tx } from "./db.js";
import {
  createHash,
  timingSafeEqual,
  scrypt,
  randomBytes,
} from "node:crypto";
import { promisify } from "node:util";
import { check } from "../public/model.js";

import { mkdir, writeFile } from "node:fs/promises";
const sessions = new Map(),
  url = env.NEXT_PUBLIC_SUPABASE_URL,
  derive = promisify(scrypt);
const digest = (s) => createHash("sha256").update(s).digest();

// Local development passwords only. Hosted staff sign in through Supabase Auth.
export async function hashPassword(password) {
  const salt = randomBytes(16);
  return (
    "scrypt$" +
    salt.toString("hex") +
    "$" +
    (await derive(password, salt, 32)).toString("hex")
  );
}
async function verifyPassword(password, stored) {
  const [kind, salt, hash] = String(stored || "").split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const actual = await derive(password, Buffer.from(salt, "hex"), 32);
  return timingSafeEqual(actual, Buffer.from(hash, "hex"));
}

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

const profileQuery =
  "select p.id,p.email,p.name,p.role,p.active,p.password_hash,r.name as role_name,r.permissions from profiles p join roles r on r.id=p.role where ";
const toActor = (p) =>
  p && p.active
    ? {
        id: p.id,
        email: p.email,
        name: p.name || p.email,
        role: p.role,
        roleName: p.role_name,
        permissions: p.permissions,
      }
    : null;

// The local owner signs in with ADMIN_BOOTSTRAP_EMAIL and LOCAL_ADMIN_PASSWORD.
// A matching owner profile is created on first sign-in so the audit log has a name.
async function localOwner(email) {
  return tx(async (q) => {
    const [found] = await q(
      profileQuery + "lower(p.email)=lower($1)",
      email,
    );
    if (found) {
      if (found.role !== "owner" || !found.active)
        await q(
          "update profiles set role='owner',active=true,updated=now() where id=$1",
          found.id,
        );
    } else
      await q(
        "insert into profiles(email,name,role) values($1,'Owner','owner')",
        email,
      );
    return (await q(profileQuery + "lower(p.email)=lower($1)", email))[0];
  });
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
  let actor = null;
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
      if (user?.id)
        actor = toActor(
          (await tx((q) => q(profileQuery + "p.id=$1", user.id)))[0],
        );
      if (login && !actor)
        console.warn("Sign-in refused: no active staff profile for this Supabase user");
    } else if (login) {
      // Supabase's reason (e.g. invalid_credentials, bad API key), never the password.
      const reason = await response.json().catch(() => ({}));
      console.warn(
        "Sign-in refused by Supabase Auth",
        response.status,
        reason.error_code || reason.error || reason.message || "",
      );
    }
  } else {
    if (login && typeof b.email === "string" && typeof b.password === "string") {
      let profile = null;
      if (
        env.ADMIN_BOOTSTRAP_EMAIL &&
        b.email.toLowerCase() === env.ADMIN_BOOTSTRAP_EMAIL.toLowerCase() &&
        env.LOCAL_ADMIN_PASSWORD?.length >= 12 &&
        timingSafeEqual(digest(b.password), digest(env.LOCAL_ADMIN_PASSWORD))
      )
        profile = await localOwner(env.ADMIN_BOOTSTRAP_EMAIL);
      else {
        const [p] = await tx((q) =>
          q(profileQuery + "lower(p.email)=lower($1)", b.email),
        );
        if (p && (await verifyPassword(b.password, p.password_hash)))
          profile = p;
      }
      if (toActor(profile)) {
        token = crypto.randomUUID();
        sessions.set(token, { id: profile.id, expires: Date.now() + 3600000 });
      }
    }
    const session = sessions.get(token);
    if (session?.expires > Date.now())
      actor = toActor(
        (await tx((q) => q(profileQuery + "p.id=$1", session.id)))[0],
      );
  }
  if (!actor)
    throw Object.assign(
      Error(
        login
          ? "Sign-in failed. Check your email and password, or ask the owner to grant access."
          : "Administrator sign-in required.",
      ),
      { safe: true, status: 401 },
    );
  if (login) cookie(token, 3600);
  return actor;
}

// Images are resized and re-encoded as WebP. A GLB platter model is accepted
// only when its header is a valid glTF 2.0 binary.
export async function upload(bytes, kind = "image") {
  let name, body, type;
  if (kind === "model") {
    check(
      bytes.length > 20 &&
        bytes.subarray(0, 4).toString() === "glTF" &&
        bytes.readUInt32LE(4) === 2 &&
        bytes.readUInt32LE(8) === bytes.length,
      "Upload a binary glTF 2.0 (.glb) model under 4 MB.",
    );
    name = crypto.randomUUID() + ".glb";
    body = bytes;
    type = "model/gltf-binary";
  } else {
    name = crypto.randomUUID() + ".webp";
    type = "image/webp";
    const { default: sharp } = await import("sharp");
    const source = sharp(bytes, { limitInputPixels: 25000000 });
    check(
      ["jpeg", "png", "webp", "avif"].includes(
        (await source.metadata()).format,
      ),
      "Use JPEG, PNG or WebP.",
    );
    body = await source
      .rotate()
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  }
  if (env.AGAM_TEST && !hosted) return { url: "/uploads/" + name };
  if (!hosted) {
    await mkdir("public/uploads", { recursive: true });
    await writeFile("public/uploads/" + name, body);
    return { url: "/uploads/" + name };
  }
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  const r = await fetch(url + "/storage/v1/object/agam/" + name, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": type,
    },
    body,
  });
  check(r.ok, "Storage upload failed. Check the bucket configuration.");
  return { url: url + "/storage/v1/object/public/agam/" + name };
}
