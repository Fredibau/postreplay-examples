#!/usr/bin/env node
// Schedule one video to TikTok, Instagram Reels and YouTube Shorts with the PostReplay API.
// Node 18+, no dependencies. Token: POSTREPLAY_TOKEN (create one at https://www.postreplay.com/agents).
//
//   node post.mjs video.mp4 --at 2026-12-20T18:00 --timezone Europe/Vienna --caption "New drop" \
//     --tiktok @yourbrand --instagram @yourbrand --youtube @yourbrand --title "New drop"
//
// --dry-run uploads and validates without scheduling anything. --media med_… reuses an earlier upload.
// Several brands in one workspace? Add --brand brand_… (GET /me lists them).
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { randomUUID } from "node:crypto";

const API = process.env.POSTREPLAY_API ?? "https://www.postreplay.com/api/v1";
const USAGE = "Usage: node post.mjs <video.mp4> --at <time|now> [--timezone Europe/Vienna] [--caption text] [--tiktok @handle] [--instagram @handle] [--youtube @handle --title text] [--brand brand_…] [--media med_…] [--ai] [--dry-run]";
class Stop extends Error {}

main().catch(e => {
  if (!(e instanceof Stop)) { console.error(e); process.exitCode = 1; }
});

async function main() {
  const token = process.env.POSTREPLAY_TOKEN;
  if (!token) fail("Set POSTREPLAY_TOKEN (create a token at https://www.postreplay.com/agents).");
  const { file, opts } = parseArgs(process.argv.slice(2));
  if ((!file && !opts.media) || !opts.at) fail(USAGE);

  const targets = [];
  if (opts.tiktok) targets.push({ platform: "tiktok", account: opts.tiktok });
  if (opts.instagram) targets.push({ platform: "instagram", account: opts.instagram });
  if (opts.youtube) {
    if (!opts.title) fail("YouTube needs --title.");
    targets.push({ platform: "youtube", account: opts.youtube, title: opts.title, made_for_kids: false });
  }
  if (!targets.length) fail("Name at least one account: --tiktok, --instagram or --youtube.");

  const call = async (method, path, body, headers = {}) => {
    const json = !(body instanceof Uint8Array);
    const res = await fetch(API + path, {
      method, body: json ? JSON.stringify(body) : body,
      headers: { Authorization: `Bearer ${token}`, ...(json && { "Content-Type": "application/json" }), ...headers },
    });
    const data = await res.json().catch(() => ({}));
    // 207 and 422 still carry the post with an error per target; anything else outside 2xx is an error.
    if (!res.ok && res.status !== 422) fail(`${method} ${path} → ${res.status}: ${data.error?.message ?? JSON.stringify(data)}`);
    return data;
  };

  // 1. Upload the MP4 once (up to 100 MB). Uploads are kept 48 hours, up to 5 per workspace,
  //    so reuse one with --media while you test.
  let mediaId = opts.media;
  if (!mediaId) {
    const media = await call("POST", "/media", await readFile(file), { "Content-Type": "video/mp4", "X-Filename": basename(file) });
    mediaId = media.media_id;
    console.log(`Uploaded ${mediaId}`);
  }

  const post = {
    media_id: mediaId, scheduled_at: opts.at, caption: opts.caption ?? "", ai_generated: Boolean(opts.ai), targets,
    ...(opts.timezone && { timezone: opts.timezone }), ...(opts.brand && { brand: opts.brand }),
  };

  // 2. Validate: checks accounts, caption and time without creating anything.
  const check = await call("POST", "/posts/validate", post);
  if (!check.valid) fail("Not valid:\n" + check.issues.map(i => `- ${i.field ? i.field + ": " : ""}${i.message}`).join("\n"));
  if (opts["dry-run"]) { console.log("Valid. Nothing scheduled (--dry-run)."); return; }

  // 3. Schedule. The Idempotency-Key makes a retried request return the same post instead of posting twice.
  const created = await call("POST", "/posts", post, { "Idempotency-Key": opts.key ?? randomUUID() });
  console.log(`${created.id}: ${created.status}`);
  for (const t of created.targets) console.log(`  ${t.platform.padEnd(9)} ${t.status}${t.error ? " - " + t.error : ""}`);
  console.log(`Follow it: GET ${API}/posts/${created.id}`);
}

function parseArgs(argv) {
  const opts = {}; let file;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) { file = a; continue; }
    const name = a.slice(2), next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) opts[name] = true; else { opts[name] = next; i++; }
  }
  return { file, opts };
}

// Print and stop by throwing, not process.exit(), so Node closes its sockets cleanly (process.exit after fetch crashes on Windows).
function fail(message) { console.error(message); process.exitCode = 1; throw new Stop(); }
