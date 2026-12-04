// AI chat for the "ask" section. Free OpenAI-compatible providers, tried in order.
import { prompts } from "./prompt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const env = process.env;
const DAILY_LIMIT = Number(env.DAILY_LIMIT || 500);
const IP_DAILY_LIMIT = Number(env.IP_DAILY_LIMIT || 25);
const IP_MINUTE_LIMIT = Number(env.IP_MINUTE_LIMIT || 6);
const MAX_CHARS = 400;
const MAX_TURNS = 12;
const HISTORY = 7;
const MAX_REPLY = 2400;
const TIMEOUT_MS = 12_000;
const HEADERS = { "Cache-Control": "no-store" };

const catalog = {
  groq: { url: "https://api.groq.com/openai/v1/chat/completions", key: env.GROQ_API_KEY, model: env.GROQ_MODEL || "openai/gpt-oss-120b" },
  gemini: { url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", key: env.GEMINI_API_KEY, model: env.GEMINI_MODEL || "gemini-flash-latest" },
  openrouter: { url: "https://openrouter.ai/api/v1/chat/completions", key: env.OPENROUTER_API_KEY, model: env.OPENROUTER_MODEL },
  custom: { url: env.CUSTOM_URL, key: env.CUSTOM_API_KEY || "none", model: env.CUSTOM_MODEL },
};
const providers = (env.CHAT_PROVIDERS || "groq,gemini,openrouter")
  .split(",")
  .map((n) => n.trim())
  .filter((n) => catalog[n]?.url && catalog[n].key && catalog[n].model)
  .map((n) => ({ name: n, ...catalog[n] }));

// Best-effort limits held per server instance; quotas reset at midnight WIB.
const today = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
let day = today();
let used = 0;
const visitors = new Map();

function allow(ip) {
  const d = today();
  if (d !== day) {
    day = d;
    used = 0;
    visitors.clear();
  }
  if (used >= DAILY_LIMIT) return false;
  const v = visitors.get(ip) ?? { count: 0, recent: [] };
  const now = Date.now();
  v.recent = v.recent.filter((t) => now - t < 60_000);
  if (v.count >= IP_DAILY_LIMIT || v.recent.length >= IP_MINUTE_LIMIT) return false;
  v.count++;
  v.recent.push(now);
  visitors.set(ip, v);
  used++;
  return true;
}

function parse(body) {
  const lang = body?.lang === "en" ? "en" : "id";
  const msgs = Array.isArray(body?.messages) ? body.messages : null;
  if (!msgs?.length) return null;
  const clean = [];
  for (const m of msgs) {
    if ((m?.role !== "user" && m?.role !== "assistant") || typeof m.content !== "string") return null;
    const text = m.content.trim();
    if (!text || text.length > (m.role === "user" ? MAX_CHARS : MAX_REPLY)) return null;
    clean.push({ role: m.role, content: text });
  }
  if (clean.at(-1).role !== "user" || clean.filter((m) => m.role === "user").length > MAX_TURNS) return null;
  return { lang, messages: clean.slice(-HISTORY) };
}

// Strips markdown; a reply that ran out of room ends at its last full sentence instead of mid-word.
function tidy(raw, cut) {
  let text = raw
    .replace(/\*\*|__|`+/g, "")
    .replace(/^#+\s*/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!cut && text.length <= MAX_REPLY) return text;
  text = text.slice(0, MAX_REPLY);
  const end = Math.max(text.lastIndexOf(". "), text.lastIndexOf(".\n"), text.lastIndexOf("\n"));
  return (end > MAX_REPLY / 3 ? text.slice(0, end + 1) : text).trim();
}

async function ask(p, lang, messages) {
  const extra = p.model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low", include_reasoning: false } : {};
  const res = await fetch(p.url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.key}` },
    body: JSON.stringify({ model: p.model, messages: [{ role: "system", content: prompts[lang] }, ...messages], max_tokens: 1400, temperature: 0.5, ...extra }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`${p.name} ${res.status}`);
  const data = await res.json();
  const choice = data?.choices?.[0];
  const text = choice?.message?.content;
  if (typeof text !== "string" || !text.trim()) throw new Error(`${p.name} empty`);
  return tidy(text, choice.finish_reason === "length");
}

const reply = (data, status = 200) => Response.json(data, { status, headers: HEADERS });

export function GET() {
  return reply({ ok: providers.length > 0 });
}

export async function POST(req) {
  const origin = req.headers.get("origin");
  if (origin && URL.parse(origin)?.host !== req.headers.get("host")) return reply({ error: "origin" }, 403);

  const raw = await req.text();
  let input = null;
  if (raw.length <= 32_768) {
    try {
      input = parse(JSON.parse(raw));
    } catch {}
  }
  if (!input) return reply({ error: "bad_request" }, 400);

  const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "?";
  if (!allow(ip)) return reply({ error: "limit" }, 429);

  for (const p of providers) {
    try {
      return reply({ reply: await ask(p, input.lang, input.messages) });
    } catch (e) {
      console.warn(`chat: ${e.message}`);
    }
  }
  return reply({ error: "busy" }, 503);
}
