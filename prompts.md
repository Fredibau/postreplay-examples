# Prompts for Claude, ChatGPT and other agents

Add the connector first: in Claude or ChatGPT, add a custom connector with the URL `https://www.postreplay.com/api/mcp` and sign in. In Claude Code:

```bash
claude mcp add --transport http postreplay https://www.postreplay.com/api/mcp --header "Authorization: Bearer pr_…"
```

When you sign in, choose what the agent may do: read only, ask me before posting, or post without asking. Start with **ask me before posting**.

## Scheduling
- "Schedule final.mp4 to TikTok and Reels tomorrow at 18:00 and to Shorts at 19:00. Write one caption per platform and show them to me first."
- "Post this to all three accounts now. YouTube title: Behind the scenes."
- "What's scheduled this week? Move Thursday's post to Friday at the same time."
- "Cancel everything that hasn't gone out yet for my second brand."

## After posting
- "Did yesterday's video go live everywhere? Give me the three links."
- "One target failed. Why, and can you retry it?"

## Analytics
- "Compare my last ten Shorts at 72 hours. Which openings kept the most viewers?"
- "Which platform gave this video the best watch time per view?"
- "Summarize the last 30 days per platform in three lines."
