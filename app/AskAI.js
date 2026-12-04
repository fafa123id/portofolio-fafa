"use client";

import { useEffect, useRef, useState } from "react";

const MAX_TURNS = 10;

export default function AskAI({ lang, t }) {
  const [log, setLog] = useState([]);
  const [turns, setTurns] = useState([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const box = useRef(null);
  const seq = useRef(0);
  const pending = useRef(null);

  useEffect(() => () => pending.current?.abort(), []);

  // Keep the newest line in view inside the log without moving the page.
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [log, busy]);

  const asked = turns.filter((m) => m.role === "user").length;
  const full = asked >= MAX_TURNS;
  const add = (from, text) => setLog((l) => [...l, { key: seq.current++, from, text }]);

  const ask = async (text) => {
    const q = text.trim().slice(0, 400);
    if (!q || busy || full) return;
    setDraft("");
    add("you", q);
    const next = [...turns, { role: "user", content: q }];
    setBusy(true);
    const ctl = new AbortController();
    pending.current = ctl;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang, messages: next.slice(-7) }),
        signal: ctl.signal,
      });
      const data = res.ok ? await res.json() : null;
      if (typeof data?.reply !== "string") throw new Error(res.status === 429 ? "busy" : "error");
      add("ai", data.reply);
      const done = [...next, { role: "assistant", content: data.reply }];
      setTurns(done);
      if (done.filter((m) => m.role === "user").length >= MAX_TURNS) add("sys", t.limit);
    } catch (e) {
      if (ctl.signal.aborted) return;
      add("sys", e.message === "busy" ? t.busy : t.error);
    }
    pending.current = null;
    setBusy(false);
  };

  const clear = () => {
    pending.current?.abort();
    pending.current = null;
    setLog([]);
    setTurns([]);
    setBusy(false);
  };

  return (
    <div>
      <p className="mb-6 max-w-[64ch] font-[family-name:var(--font-sans)] text-lg leading-relaxed text-[#D8D4C6]">{t.description}</p>
      <div className="border border-[#232733] bg-[#10131A]">
        <div className="flex items-center justify-between border-b border-[#232733] px-4 py-2 text-xs text-[#8B8F98]">
          <span>
            <span className="text-[#5CE1E6]">●</span> ai_assistant
          </span>
          {log.length > 0 && (
            <button type="button" onClick={clear} className="px-1 hover:text-[#FFB547] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#5CE1E6]">
              {t.clear}
            </button>
          )}
        </div>

        <div ref={box} aria-live="polite" className="max-h-[420px] min-h-[160px] space-y-4 overflow-y-auto px-4 py-4 text-sm sm:text-base">
          {log.length === 0 && <p className="text-[#8B8F98]"># {t.hello}</p>}
          {log.map((l) =>
            l.from === "you" ? (
              <p key={l.key} className="break-words">
                <span className="font-bold text-[#FFB547]">guest</span>
                <span className="text-[#8B8F98]">:~$ </span>
                {l.text}
              </p>
            ) : l.from === "ai" ? (
              <p key={l.key} className="whitespace-pre-line break-words font-[family-name:var(--font-sans)] leading-relaxed text-[#D8D4C6]">
                <span className="font-[family-name:var(--font-mono)] text-[#5CE1E6]">ai&gt; </span>
                {l.text}
              </p>
            ) : (
              <p key={l.key} className="text-[#FF5C7A]">! {l.text}</p>
            ),
          )}
          {busy && (
            <p className="text-[#8B8F98]">
              <span className="text-[#5CE1E6]">ai&gt; </span>
              {t.thinking}
              <span aria-hidden className="blink ml-1 inline-block h-[1em] w-[0.5em] translate-y-[0.15em] bg-[#5CE1E6]" />
            </p>
          )}
        </div>

        {log.length === 0 && (
          <ul className="flex flex-wrap gap-2 px-4 pb-4 text-sm">
            {t.suggestions.map((s) => (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => ask(s)}
                  className="border border-[#2E3340] px-3 py-1.5 text-left text-[#C9C5B8] hover:border-[#FFB547] hover:text-[#FFB547] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#5CE1E6]"
                >
                  {s}
                </button>
              </li>
            ))}
          </ul>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(draft);
          }}
          className="flex items-center gap-2 border-t border-[#232733] px-4 py-3 focus-within:bg-[#141821]"
        >
          <label htmlFor="ask-input" className="font-bold text-[#FFB547]">
            $<span className="sr-only">{t.placeholder}</span>
          </label>
          <input
            id="ask-input"
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={400}
            placeholder={t.placeholder}
            disabled={full}
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent text-base text-[#E6E1D3] outline-none placeholder:text-[#5A5F6B] disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={busy || full || !draft.trim()}
            className="shrink-0 bg-[#FFB547] px-3 py-1.5 text-sm font-bold text-[#0A0C10] hover:bg-[#FFC873] disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5CE1E6]"
          >
            {t.send}
          </button>
        </form>
      </div>
      <p className="mt-3 max-w-[70ch] text-xs leading-relaxed text-[#8B8F98]">{t.note}</p>
    </div>
  );
}
