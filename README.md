This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.js`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## AI chat ("Tanya AI")

The "ask" section talks to `app/api/chat/route.js`, which forwards questions to free OpenAI-compatible LLM providers. The system prompt is built from `app/content.js`, so the assistant only knows what the portfolio shows. The section stays hidden until at least one provider key is set.

Set these in Vercel (Project → Settings → Environment Variables), or in `.env.local` for local dev:

| Variable | Notes |
| --- | --- |
| `GROQ_API_KEY` | Primary provider. Key from https://console.groq.com/keys |
| `GROQ_MODEL` | Optional, defaults to `openai/gpt-oss-120b` |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Optional fallback, defaults to `gemini-flash-latest` |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | Optional fallback, model required (pick a `:free` one) |
| `CUSTOM_URL`, `CUSTOM_API_KEY`, `CUSTOM_MODEL` | Any other OpenAI-compatible endpoint; add `custom` to `CHAT_PROVIDERS` |
| `CHAT_PROVIDERS` | Order to try, defaults to `groq,gemini,openrouter` |
| `DAILY_LIMIT`, `IP_DAILY_LIMIT`, `IP_MINUTE_LIMIT` | Defaults 500, 25, 6. Counted per server instance, reset at midnight WIB |
