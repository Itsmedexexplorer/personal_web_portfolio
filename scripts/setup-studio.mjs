#!/usr/bin/env node
// Makes or resets the studio login. Forgotten passwords can't be recovered, only replaced.
//   npm run setup-studio               gives you one value to paste into Vercel
//   npm run setup-studio -- --vercel   sends it to the linked Vercel project for you
// Nothing is written to disk, and nothing is made until your authenticator code has been checked.
import { spawnSync } from "node:child_process";
import { createHash, createHmac, randomBytes, scrypt } from "node:crypto";
import { createInterface } from "node:readline";
import { promisify } from "node:util";
import qrcode from "qrcode-terminal";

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
    stop("This Vercel account can't open the project. Run this without --vercel to paste the login yourself. Nothing was changed.");
}

const password = await ask("\nChoose a studio password (12+ characters, typing stays hidden): ", true);
if (!password || password.length < 12) stop("Use at least 12 characters. Nothing was changed.");
if ((await ask("Type it again: ", true)) !== password) stop("The two passwords don't match. Nothing was changed.");


const key = randomBytes(20), secret = b32(key);
// the date tells this entry apart from older ones in the app
const day = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const uri = `otpauth://totp/${encodeURIComponent(`Dhanesh Studio:${day}`)}?secret=${secret}&issuer=${encodeURIComponent("Dhanesh Studio")}`;
console.log("\nIn Google Authenticator tap +, then Scan a QR code:\n");
qrcode.generate(uri, { small: true }, (qr) => console.log(qr.split("\n").map((l) => (l ? `  \x1b[97;40m${l}\x1b[0m` : l)).join("\n")));
console.log(`It appears in the app as "Dhanesh Studio (${day})". Delete any older Dhanesh Studio entry.\n`);
for (let left = 4; ; ) {
  const code = (await ask("Type the 6-digit code the app shows (or k if you can't scan): ")).trim();
  if (/^k$/i.test(code)) {
    console.log(`\nTap +, then Enter a setup key. Choose Time based and type this key:\n\n  ${secret.match(/.{1,4}/g).join(" ")}\n`);
    continue;
  }
  const now = Math.floor(Date.now() / 30000);
  if ([-1, 0, 1].some((d) => totp(key, now + d) === code.replace(/\D/g, ""))) break;
  if (--left <= 0) stop("The codes still don't match. Check that your phone's clock is set automatically. Nothing was changed.");
  console.log("That code doesn't match. Wait for the next one and try again.");
}
console.log("✓ The code matches");

// one value: salt 16, password hash 64, session key 32, authenticator key 20, checksum 4 (read by lib/auth.ts)
const salt = randomBytes(16);
const body = Buffer.concat([salt, await promisify(scrypt)(password.normalize("NFKC"), salt, 64), randomBytes(32), key]);
const value = `studio1.${Buffer.concat([body, createHash("sha256").update(body).digest().subarray(0, 4)]).toString("base64url")}`;

if (!toVercel) {
  console.log(`
Your new login is ready. Copy this whole line (triple-click selects it):

${value}

Then in Vercel → your project → Settings → Environment Variables:
  1. Add Environment Variable (or edit it if it is already there)
       Name:         STUDIO_LOGIN
       Value:        the line above
       Environment:  Production
  2. Deployments → ⋯ on the newest Production one → Redeploy
  3. When it says Ready, sign in at https://${SITE}/studio

Treat that line like a password: don't share or screenshot it. Clear this terminal afterwards.
`);
  process.exit(0);
}

console.log("\nSending the new login to Vercel…");
if (vercel(["env", "add", "STUDIO_LOGIN", "--environment", "production", "--sensitive", "--force"], { input: value, stdio: ["pipe", "ignore", "inherit"] }).status !== 0)
  stop("Could not save it. The live site keeps its old login. Run this again.");
console.log("✓ Saved");

if (/^y/i.test(await ask(`\nRedeploy ${SITE} now so the new login works? (y/n): `))) {
  if (vercel(["redeploy", SITE], { stdio: "inherit" }).status !== 0) stop("The redeploy didn't finish. In Vercel → Deployments, open the latest one → ⋯ → Redeploy.");
  console.log(`\nDone. Sign in at https://${SITE}/studio\n`);
} else {
  console.log("\nSaved. In Vercel → Deployments, open the latest one → ⋯ → Redeploy to switch the new login on.\n");
}
