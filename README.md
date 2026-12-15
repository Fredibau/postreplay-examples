# PostReplay examples

Schedule one video to **TikTok, Instagram Reels and YouTube Shorts** from code, an automation or an AI agent, with the [PostReplay](https://www.postreplay.com/?ref=github-examples) API and MCP server.

You upload the MP4 once, give each platform its own caption, title and time, and PostReplay does the platform-specific work. You don't need your own TikTok, Meta or Google developer apps.

| Example | What it does |
|---|---|
| [`node/post.mjs`](node/post.mjs) | Upload, validate and schedule from the command line. Node 18+, no dependencies. |
| [`python/post.py`](python/post.py) | The same in Python, standard library only. |
| [`github-action/post-video.yml`](github-action/post-video.yml) | A GitHub Actions workflow that posts a video from your repo. |
| [`prompts.md`](prompts.md) | Connect Claude, ChatGPT, Claude Code or Cursor over MCP, plus prompts that work. |

## Setup

1. Create a free account at [postreplay.com](https://www.postreplay.com/register?ref=github-examples) and connect your YouTube, Instagram (professional account) and TikTok accounts.
2. Create an access token under **Agents**. It starts with `pr_`.
3. Export it:

```bash
export POSTREPLAY_TOKEN=pr_...
```

## Try it without posting

`--dry-run` uploads the video and checks everything (accounts, caption length, time), but schedules nothing:

```bash
node node/post.mjs video.mp4 --at 2026-12-20T18:00 --timezone Europe/Vienna \
  --caption "New drop" --tiktok @yourbrand --instagram @yourbrand \
  --youtube @yourbrand --title "New drop" --dry-run
```

Remove `--dry-run` to schedule it. Use `--at now` to post right away. The output shows each platform's status and the post ID.

If an account name doesn't match the account connected to the brand, the request is refused and nothing is posted. With several brands in one workspace, add `--brand brand_…` (`GET /api/v1/me` lists them).

## The API in three calls

```bash
# 1. Upload (raw MP4 body, up to 100 MB) → {"media_id": "med_…"}
curl -X POST https://www.postreplay.com/api/v1/media \
  -H "Authorization: Bearer $POSTREPLAY_TOKEN" -H "Content-Type: video/mp4" \
  --data-binary @video.mp4

# 2. Check without creating anything → {"valid": true, "issues": []}
curl -X POST https://www.postreplay.com/api/v1/posts/validate \
  -H "Authorization: Bearer $POSTREPLAY_TOKEN" -H "Content-Type: application/json" -d @post.json

# 3. Schedule. The Idempotency-Key makes a retry return the same post instead of posting twice.
curl -X POST https://www.postreplay.com/api/v1/posts \
  -H "Authorization: Bearer $POSTREPLAY_TOKEN" -H "Content-Type: application/json" \
  -H "Idempotency-Key: launch-2026-12-20" -d @post.json
```

`post.json`:

```json
{
  "media_id": "med_…",
  "scheduled_at": "2026-12-20T18:00",
  "timezone": "Europe/Vienna",
  "caption": "New drop",
  "ai_generated": false,
  "targets": [
    { "platform": "tiktok", "account": "@yourbrand" },
    { "platform": "instagram", "account": "@yourbrand" },
    { "platform": "youtube", "account": "@yourbrand", "title": "New drop", "made_for_kids": false }
  ]
}
```

Then follow the post with `GET /api/v1/posts/{id}`, or register a webhook (`POST /api/v1/webhooks`) to get `post.published` and `post.failed` events. After publishing, `GET /api/v1/posts/{id}/analytics` returns views, watch time and retention per platform.

Full reference: [OpenAPI document](https://www.postreplay.com/api/v1/openapi.json) · [step-by-step article](https://www.postreplay.com/blog/api-post-video-tiktok-instagram-reels-youtube-shorts?ref=github-examples)

## AI agents (MCP)

The same actions are available as an MCP server at `https://www.postreplay.com/api/mcp`. It's listed in the official MCP Registry as `com.postreplay/postreplay`. Claude and ChatGPT connect with a sign-in; Claude Code, Cursor and other tools use the access token. See [prompts.md](prompts.md).

The agent only gets the access you choose: read only, drafts that wait for your approval, or full scheduling.

## Limits worth knowing

- MP4 up to 100 MB. Uploads are kept 48 hours, up to 5 at a time per workspace.
- You can schedule from 1 minute to 7 days ahead (15 minutes ahead when YouTube is included).
- The free plan includes 10 published videos a month, API and MCP included.

## License

MIT
