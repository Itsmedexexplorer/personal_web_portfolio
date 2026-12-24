#!/usr/bin/env node
// Sets or resets the studio login. Forgotten passwords can't be recovered, only replaced.
//   npm run setup-studio -- --vercel   sends the new login to the linked Vercel project
//   npm run setup-studio               prints the values to paste into Vercel yourself
// Nothing is written to disk, and nothing is sent until your authenticator code has been checked.
import { spawnSync } from "node:child_process";
import { createHmac, randomBytes, scrypt } from "node:crypto";
import { createInterface } from "node:readline";
import { promisify } from "node:util";

const toVercel = process.argv.includes("--vercel");
const SITE = "www.dhaneshshetty.in";

const ask = (q, hidden) =>
  new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) rl._writeToOutput = (s) => rl.output.write(s.includes(q) ? q : "");
    rl.question(q, (a) => { rl.close(); if (hidden) process.stdout.write("\n"); resolve(a); });
  });
const stop = (msg) => { console.error(`\n${msg}\n`); process.exit(1); };
const vercel = (args, opts = {}) => spawnSync("npx", ["-y", "vercel", ...args], { encoding: "utf8", ...opts });

const b32 = (buf) => {
  const a = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "", out = "";
  for (const b of buf) bits += b.toString(2).padStart(8, "0");
  for (let i = 0; i + 5 <= bits.length; i += 5) out += a[parseInt(bits.slice(i, i + 5), 2)];
  return out;
};
const totp = (key, step) => {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const mac = createHmac("sha1", key).update(msg).digest(), o = mac[mac.length - 1] & 0xf;
  return String((mac.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
};

if (toVercel) {
  console.log("Checking that this folder can reach your Vercel project…");
  if (vercel(["env", "ls", "production"], { stdio: ["ignore", "ignore", "ignore"], timeout: 60_000 }).status !== 0)
    stop("Can't reach the project. Run `npx vercel login`, then `npx vercel link`, and try again. Nothing was changed.");
}

const password = await ask("\nChoose a studio password (12+ characters, typing stays hidden): ", true);
if (!password || password.length < 12) stop("Use at least 12 characters. Nothing was changed.");
if ((await ask("Type it again: ", true)) !== password) stop("The two passwords don't match. Nothing was changed.");

const choice = (await ask("\nSecond step at sign-in:\n  1  a code from an authenticator app on your phone (recommended)\n  2  a long secret key you keep in a password manager\nType 1 or 2: ")).trim();
if (choice !== "1" && choice !== "2") stop("Type 1 or 2. Nothing was changed.");

const vars = { SESSION_SECRET: randomBytes(48).toString("base64url") };
let unused;
if (choice === "1") {
  const raw = randomBytes(20), key = b32(raw);
  vars.ADMIN_TOTP_SECRET = key;
  unused = "ADMIN_SECRET_KEY";
  console.log(`
In your authenticator app: +  →  Enter a setup key
  Account:  Dhanesh Studio
  Key:      ${key.match(/.{1,4}/g).join(" ")}
  Type:     Time based

Save this key in your password manager too. It brings the codes back if you lose your phone.
`);
  for (let left = 3; ; left--) {
    const code = (await ask("Type the 6-digit code the app shows now: ")).replace(/\s/g, "");
    const now = Math.floor(Date.now() / 30000);
    if ([-1, 0, 1].some((d) => totp(raw, now + d) === code)) break;
    if (left <= 1) stop("The codes still don't match. Check that your phone's clock is automatic. Nothing was changed.");
    console.log("That code doesn't match. Check the key and try the next one.");
  }
  console.log("✓ The code matches");
} else {
  vars.ADMIN_SECRET_KEY = randomBytes(24).toString("base64url");
  unused = "ADMIN_TOTP_SECRET";
  console.log(`\nSave this secret key in your password manager now:\n\n  ${vars.ADMIN_SECRET_KEY}\n`);
  if ((await ask("Paste it back to confirm you saved it: ")).trim() !== vars.ADMIN_SECRET_KEY) stop("That isn't the same key. Nothing was changed.");
}

const salt = randomBytes(16);
const hash = await promisify(scrypt)(password.normalize("NFKC"), salt, 64);
vars.ADMIN_PASSWORD_HASH = `scrypt:${salt.toString("hex")}:${hash.toString("hex")}`;

if (!toVercel) {
  console.log("\nIn Vercel → Project → Settings → Environment Variables (Production), set:\n");
  for (const [name, value] of Object.entries(vars)) console.log(`${name}=${value}`);
  console.log(`\nThen delete ${unused} if it is there, or the studio will keep asking for it, and redeploy.\n`);
  process.exit(0);
}

console.log("\nSending the new login to Vercel…");
for (const [name, value] of Object.entries(vars)) {
  const r = vercel(["env", "add", name, "--environment", "production", "--sensitive", "--force"], { input: value, stdio: ["pipe", "ignore", "inherit"] });
  if (r.status !== 0) stop(`Could not save ${name}. The live site keeps its old login until a redeploy. Run this again.`);
  console.log(`✓ ${name}`);
}
// an old second step left behind would still be asked for at sign-in
const listed = () => {
  const r = vercel(["env", "ls", "production"]);
  if (r.status !== 0) stop(`Could not check for an old ${unused}. Look in Vercel → Settings → Environment Variables and delete it there.`);
  return `${r.stdout}${r.stderr}`.includes(unused);
};
if (listed()) {
  vercel(["env", "rm", unused, "--environment", "production", "--confirm-name", unused], { stdio: ["ignore", "ignore", "inherit"] });
  if (listed()) stop(`Delete ${unused} in Vercel → Settings → Environment Variables, then redeploy. Until then the studio would still ask for it.`);
  console.log(`✓ old ${unused} removed`);
}

if (/^y/i.test(await ask(`\nRedeploy ${SITE} now so the new login works? (y/n): `))) {
  if (vercel(["redeploy", SITE], { stdio: "inherit" }).status !== 0) stop("The redeploy didn't finish. In Vercel → Deployments, open the latest one → ⋯ → Redeploy.");
  console.log(`\nDone. Sign in at https://${SITE}/studio\n`);
} else {
  console.log("\nSaved. In Vercel → Deployments, open the latest one → ⋯ → Redeploy to switch the new login on.\n");
}
