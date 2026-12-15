#!/usr/bin/env python3
"""Schedule one video to TikTok, Instagram Reels and YouTube Shorts with the PostReplay API.

Python 3.8+, standard library only. Token: POSTREPLAY_TOKEN (create one at https://www.postreplay.com/agents).

    python post.py video.mp4 --at 2026-12-20T18:00 --timezone Europe/Vienna --caption "New drop" \
        --tiktok @yourbrand --instagram @yourbrand --youtube @yourbrand --title "New drop"

--dry-run uploads and validates without scheduling anything. --media med_... reuses an earlier upload.
Several brands in one workspace? Add --brand brand_... (GET /me lists them).
"""
import argparse, json, os, sys, uuid, urllib.request, urllib.error

API = os.environ.get("POSTREPLAY_API", "https://www.postreplay.com/api/v1")


def call(token, method, path, body=None, headers=None, raw=None):
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    req = urllib.request.Request(API + path, data=data, method=method)
    req.add_header("Authorization", "Bearer " + token)
    if raw is None and body is not None:
        req.add_header("Content-Type", "application/json")
    for k, v in (headers or {}).items():
        req.add_header(k, v)
    try:
        with urllib.request.urlopen(req, timeout=300) as res:
            return json.load(res)
    except urllib.error.HTTPError as e:
        payload = json.loads(e.read() or b"{}")
        if e.code == 422:  # every target refused: the post still lists why
            return payload
        sys.exit(f"{method} {path} -> {e.code}: {payload.get('error', {}).get('message', payload)}")


def main():
    p = argparse.ArgumentParser(description="Schedule one video to TikTok, Reels and Shorts.")
    p.add_argument("file", nargs="?")
    p.add_argument("--at", required=True, help='ISO time, local time with --timezone, or "now"')
    p.add_argument("--timezone"); p.add_argument("--caption", default=""); p.add_argument("--brand")
    p.add_argument("--tiktok"); p.add_argument("--instagram"); p.add_argument("--youtube"); p.add_argument("--title")
    p.add_argument("--media", help="reuse an upload (med_...)"); p.add_argument("--key", help="Idempotency-Key")
    p.add_argument("--ai", action="store_true", help="label the video as AI-generated")
    p.add_argument("--dry-run", action="store_true")
    a = p.parse_args()

    token = os.environ.get("POSTREPLAY_TOKEN") or sys.exit("Set POSTREPLAY_TOKEN (create a token at https://www.postreplay.com/agents).")
    if not a.file and not a.media:
        sys.exit("Give a video file or --media med_...")

    targets = []
    if a.tiktok: targets.append({"platform": "tiktok", "account": a.tiktok})
    if a.instagram: targets.append({"platform": "instagram", "account": a.instagram})
    if a.youtube:
        if not a.title: sys.exit("YouTube needs --title.")
        targets.append({"platform": "youtube", "account": a.youtube, "title": a.title, "made_for_kids": False})
    if not targets: sys.exit("Name at least one account: --tiktok, --instagram or --youtube.")

    # 1. Upload the MP4 once (up to 100 MB). Uploads are kept 48 hours, up to 5 per workspace.
    media_id = a.media
    if not media_id:
        with open(a.file, "rb") as f:
            media_id = call(token, "POST", "/media", raw=f.read(),
                            headers={"Content-Type": "video/mp4", "X-Filename": os.path.basename(a.file)})["media_id"]
        print("Uploaded", media_id)

    post = {"media_id": media_id, "scheduled_at": a.at, "caption": a.caption, "ai_generated": a.ai, "targets": targets}
    if a.timezone: post["timezone"] = a.timezone
    if a.brand: post["brand"] = a.brand

    # 2. Validate without creating anything.
    check = call(token, "POST", "/posts/validate", post)
    if not check["valid"]:
        sys.exit("Not valid:\n" + "\n".join(f"- {i.get('field') + ': ' if i.get('field') else ''}{i['message']}" for i in check["issues"]))
    if a.dry_run:
        print("Valid. Nothing scheduled (--dry-run)."); return

    # 3. Schedule. A retry with the same Idempotency-Key returns the same post instead of posting twice.
    created = call(token, "POST", "/posts", post, headers={"Idempotency-Key": a.key or str(uuid.uuid4())})
    print(f"{created['id']}: {created['status']}")
    for t in created["targets"]:
        print(f"  {t['platform']:<9} {t['status']}" + (f" - {t['error']}" if t.get("error") else ""))
    print(f"Follow it: GET {API}/posts/{created['id']}")


if __name__ == "__main__":
    main()
