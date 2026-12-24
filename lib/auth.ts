import "server-only";
import { createHash, createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies, headers } from "next/headers";

// Studio auth: a scrypt-hashed password plus at least one second step (an authenticator-app
// code, a secret key, or both), then a signed, httpOnly session cookie. Nothing secret is ever stored in plain text or sent to the browser.
//
// Env:
//   STUDIO_LOGIN   the whole login in one value, made by `npm run setup-studio`. When set, it
//                  replaces the four older variables below.
//   ADMIN_PASSWORD_HASH, SESSION_SECRET, ADMIN_TOTP_SECRET, ADMIN_SECRET_KEY

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const COOKIE = "studio_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days on this browser, or until you sign out

type Var = "STUDIO_LOGIN" | "ADMIN_PASSWORD_HASH" | "ADMIN_SECRET_KEY" | "ADMIN_TOTP_SECRET" | "SESSION_SECRET";
/** Values are often pasted by hand, so drop line breaks, quotes and a copied "NAME=" prefix. */
const raw = (name: Var) => {
  let v = (process.env[name] ?? "").replace(/\s+/g, "").replace(/^["']+|["']+$/g, "");
  if (v.startsWith(`${name}=`)) v = v.slice(name.length + 1).replace(/^["']+/, "");
  return v;
};

/** STUDIO_LOGIN is "studio1." + base64url(salt 16, hash 64, session 32, authenticator key 20, checksum 4). */
function unpack(value: string): Partial<Record<Var, string>> {
  const b = Buffer.from(value.replace(/^studio1\./, ""), "base64url"), body = b.subarray(0, 132);
  // a cut-off or altered paste fails the checksum, and the studio says it isn't set up
  if (b.length !== 136 || !createHash("sha256").update(body).digest().subarray(0, 4).equals(b.subarray(132))) return {};
  const hex = (from: number, to: number) => body.subarray(from, to).toString("hex");
  return { ADMIN_PASSWORD_HASH: `scrypt:${hex(0, 16)}:${hex(16, 80)}`, SESSION_SECRET: hex(80, 112), ADMIN_TOTP_SECRET: toBase32(body.subarray(112)) };
}
const env = (name: Exclude<Var, "STUDIO_LOGIN">) => {
  const one = raw("STUDIO_LOGIN");
  return one ? unpack(one)[name] ?? "" : raw(name);
};

export const secretRequired = () => Boolean(env("ADMIN_SECRET_KEY"));
export const totpRequired = () => Boolean(env("ADMIN_TOTP_SECRET"));
/** A password alone is never enough: without a second step the studio stays locked. */
export const authConfigured = () =>
  Boolean(env("ADMIN_PASSWORD_HASH") && (secretRequired() || totpRequired()) && env("SESSION_SECRET").length >= 32);

const sameBytes = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);
const sameText = (a: string, b: string) => {
  // hash both sides so length differences don't leak through timing
  const h = (s: string) => createHmac("sha256", "cmp").update(s).digest();
  return timingSafeEqual(h(a), h(b));
};

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(password.normalize("NFKC"), salt, 64);
  return `scrypt:${salt.toString("hex")}:${hash.toString("hex")}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, saltHex, hashHex] = stored.split(":");
  if (algo !== "scrypt" || !saltHex || !hashHex) return false;
  const hash = await scrypt(password.normalize("NFKC"), Buffer.from(saltHex, "hex"), 64);
  return sameBytes(hash, Buffer.from(hashHex, "hex"));
}

// --- TOTP (RFC 6238, SHA-1, 6 digits, 30 s) ---
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function toBase32(b: Buffer): string {
  const bits = [...b].map((x) => x.toString(2).padStart(8, "0")).join("");
  return (bits.match(/.{5}/g) ?? []).map((x) => alphabet[parseInt(x, 2)]).join("");
}
function base32(s: string): Buffer {
  let bits = "";
  for (const c of s.replace(/[\s=-]/g, "").toUpperCase()) {
    const v = alphabet.indexOf(c);
    if (v >= 0) bits += v.toString(2).padStart(5, "0");
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}
function totpAt(key: Buffer, step: number): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const mac = createHmac("sha1", key).update(msg).digest();
  const o = mac[mac.length - 1] & 0xf;
  const code = ((mac.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString();
  return code.padStart(6, "0");
}
function verifyTotp(code: string, secret: string): boolean {
  const key = base32(secret), step = Math.floor(Date.now() / 30000);
  return [-1, 0, 1].some((d) => sameText(totpAt(key, step + d), code.replace(/\D/g, "")));
}

// --- rate limiting (per server instance) ---
const attempts = new Map<string, { n: number; until: number }>();
async function clientKey() {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

export async function checkLogin(form: { password: string; secret: string; code?: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!authConfigured()) return { ok: false, error: "Studio is not configured yet. Run npm run setup-studio." };
  const key = await clientKey(), now = Date.now(), a = attempts.get(key);
  if (a && a.n >= 5 && a.until > now) return { ok: false, error: `Too many attempts. Try again in ${Math.ceil((a.until - now) / 60000)} min.` };

  const passOk = await verifyPassword(form.password, env("ADMIN_PASSWORD_HASH"));
  const secretOk = !secretRequired() || sameText(form.secret, env("ADMIN_SECRET_KEY"));
  const codeOk = !totpRequired() || verifyTotp(form.code ?? "", env("ADMIN_TOTP_SECRET"));
  if (passOk && secretOk && codeOk) {
    attempts.delete(key);
    return { ok: true };
  }
  // For the owner, in the server logs only: which part failed and whether the saved values are intact. No secrets.
  console.warn("[studio] sign-in refused", JSON.stringify({
    password: passOk ? "ok" : "wrong",
    savedPassword: /^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/i.test(env("ADMIN_PASSWORD_HASH")) ? "intact" : "damaged, paste it again",
    ...(totpRequired() && { code: codeOk ? "ok" : "wrong", savedCodeKey: /^[A-Z2-7]{32}$/i.test(env("ADMIN_TOTP_SECRET")) ? "intact" : "damaged, paste it again" }),
    ...(secretRequired() && { secretKey: secretOk ? "ok" : "wrong" }),
  }));
  const n = (a && a.until > now ? a.n : 0) + 1;
  attempts.set(key, { n, until: now + 15 * 60 * 1000 });
  await new Promise((r) => setTimeout(r, 700));
  return { ok: false, error: "Those details don't match." };
}

// --- session ---
const sign = (payload: string) => createHmac("sha256", env("SESSION_SECRET")).update(payload).digest("base64url");

export async function startSession() {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + MAX_AGE * 1000, n: randomBytes(8).toString("hex") })).toString("base64url");
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function isAuthed(): Promise<boolean> {
  if (!authConfigured()) return false;
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return false;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig || !sameText(sig, sign(payload))) return false;
  try {
    const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { exp: number };
    return typeof exp === "number" && exp > Date.now();
  } catch {
    return false;
  }
}
