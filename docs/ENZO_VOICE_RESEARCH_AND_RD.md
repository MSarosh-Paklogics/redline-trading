# ENZO voice assistant: research and R&D

Redline's own "Jarvis"-style assistant, called **ENZO**.
Date: 2026-12-15 · Status: Phase 1 built locally (browser voice + rule-based answers); Phase 2 not started.

---

## 1. Summary

We looked at ready-made "Jarvis" voice agents: paid platforms, open-source repos and the GitHub
`jarvis-assistant` topic. None of them can be dropped into Redline as they are.

They are built to **talk freely**, **control a computer** or **act for the user**. Redline needs the opposite:

- an assistant that only **reads** what Frye's engines already published,
- that says **"unavailable"** instead of guessing,
- that **never** gives a buy/sell call or touches an order.

So we build ENZO ourselves, in small steps, and borrow only the **parts** (speech-to-text, text-to-speech, an
AI model) from outside. The **rules, the data and the screen** stay ours.

---

## 2. What we researched

### 2.1 How every voice assistant works

```
You speak → [Speech-to-text] → question text → [Brain] → answer text → [Text-to-speech] → ENZO talks
                                                   ↕
                                         [Tools: read engine data]
```

Every product, free or paid, is a mix of these four parts. The difference is who runs each part, what it
costs and how much control we keep.

### 2.2 Options we looked at

| Group | Examples | What they are |
|---|---|---|
| Hosted voice-agent platforms | ElevenLabs Agents, Vapi, Retell | Complete agent in the vendor's cloud, billed per minute |
| Real-time AI voice APIs | OpenAI Realtime, Google Gemini Live | One AI model that listens and talks; we connect our own tools |
| Open-source agent frameworks | LiveKit Agents (+ starter apps), Pipecat, TEN | Code we host ourselves; we pick the STT, brain and voice |
| Fully local | Whisper + Ollama (Llama/Qwen) + Piper/Kokoro | Everything on our own machine or GPU server |
| GitHub "Jarvis" repos | `jarvis-assistant` topic (159 repos), e.g. CyberVerse, addyosmani/jarvis | Mostly hobby projects |
| Browser built-in | Web Speech API (Chrome, Edge, Safari) | Free listening and speaking inside the web page |

### 2.3 What we found in the GitHub "Jarvis" repos

- About **two-thirds are Python desktop scripts**: open YouTube, tell the time, run PC commands, send
  WhatsApp messages. They don't run inside a website.
- Most have **0–50 stars**, one developer and no recent updates. That's not safe for a client product.
- Many **control the computer** (run shell commands, open apps). Running them near client code or data is a
  security risk.
- The few web-ready ones (CyberVerse, addyosmani/jarvis) are useful **as reference**, but they still need our
  own data, rules and screen added.

> Prices and free allowances in this document are from mid-2026 and change often. Check each vendor's pricing
> page before quoting a number to anyone.

---

## 3. Why we can't ship a prebuilt Jarvis

### 3.1 It would break Redline's trading rules

| Redline rule | What a prebuilt agent does |
|---|---|
| **Signal-only.** No orders, no order controls, ever. | General agents are built to *take actions*: run tools, click, send, buy. |
| **Never invent numbers.** Missing data is shown as `—` / UNAVAILABLE. | AI models fill gaps with confident guesses ("ES is around 6,050"). This is called hallucination. |
| **Engine authority.** E22 is the only wave authority, E6 is the final trade permission, "ready" is not "permitted". | A general AI doesn't know these rules. It merges them and says things like "the setup is ready, good time to buy". |
| **Not financial advice.** | Ask a general agent "should I buy?" and it will happily give an opinion. |
| **Frye is read-only.** Only approved GET routes. | Prebuilt agents can call any URL or tool they're given. |

One wrong spoken sentence ("trade permitted" when Engine 6 said no) is a real trading risk, so these rules
have to be **enforced in code**, not just asked for in a prompt.

### 3.2 It doesn't know our data

No prebuilt agent knows Engine 25 X-Ray, the ES Master meter, the 65/20/15 permission read, SMZ zones, Engine 22
degrees or the engine learning registry. We would have to write all of that anyway: the **tools** that read
these readings and the **wording** that explains them correctly. That is most of the work. The "Jarvis" part
(the mic and the voice) is the easy part.

### 3.3 Keys, privacy and security

- Hosted platforms need **secret API keys**. Redline's rules forbid secrets in the frontend, and the Redline
  backend has no voice service yet.
- The user's **voice and questions go to a third party**. Some free tiers may use that data to train their
  models.
- Repos that control the computer must never run on a machine with client code or data.

### 3.4 Cost and lock-in

- Hosted agents bill **per minute of conversation**, roughly $0.05–$0.20 per minute. With many users talking
  every day that becomes thousands of dollars a month.
- If the whole agent lives in one vendor's cloud, changing the voice or the AI later means rebuilding it.

### 3.5 It must look like Redline

Redline's rule is to keep its own UI. Prebuilt repos come with their own screens (a chat box, an avatar, a
"Jarvis" circle). ENZO already has its own HUD, dock and landing chat in Redline's design.

---

## 4. What we build instead: our own ENZO

### 4.1 The idea

Take only the **parts** from outside and keep the **brain's rules** inside Redline:

```
Redline page (React)                                   Later: small ENZO server
┌───────────────────────────────┐                 ┌──────────────────────────────────┐
│ ENZO HUD / dock / landing chat│                 │ AI model (optional, Phase 2)     │
│  Mic → speech-to-text         │                 │ Read-only tools ONLY:            │
│  Answer → text-to-speech      │  ── question ─► │  • X-Ray / market health         │
│                               │ ◄── answer ──── │  • ES Master meter + gear        │
│ Answer rules (useEnzoAnswer)  │                 │  • 65/20/15 permission read      │
│  reads live engine data       │                 │  • SMZ zones, live ES quote      │
│  never invents, never advises │                 │  • engine learning registry      │
└───────────────────────────────┘                 │ NO order tools. NO write routes. │
                                                  │ Keys live here, never in browser │
                                                  └──────────────────────────────────┘
```

### 4.2 Phase 1: built now (free)

Files: `web/src/components/enzo/` (`useVoice.ts`, `useEnzoAnswer.ts`, `EnzoHud.tsx`, `EnzoDock.tsx`),
`web/src/pages/enzo/`, `web/src/pages/landing/EnzoChat.tsx`.

| Part | How | Cost |
|---|---|---|
| Listening | Browser speech recognition (Web Speech API) | Free |
| Brain | Rule-based answers (`useEnzoAnswer`): matches the question to a topic and reads the live engine values | Free |
| Speaking | Browser speech synthesis (English voice) | Free |
| Screen | ENZO HUD (listening / reading engines / speaking states), in-app dock, landing chat | — |

What ENZO answers today:

- market health and breadth
- why the market is weak or strong, built only from the published readings
- ES price and Master-meter gear
- nearest zones above and below the price
- the permission read
- where to find wave structure
- what the engines are learning

Safety built into Phase 1:

- **Every answer names its source and time** (e.g. "Engine 25 X-Ray · 10:40 AM").
- **No reading means no answer:** "I can't read the X-Ray right now, so I won't guess."
- **Buy/sell questions are refused:** "I don't give buy or sell calls… Engine 6 makes the final decision, and
  only you place a trade."
- "Ready" is never "permitted". Engine 6 is named as the final word.
- No AI model, no API key and no Redline server.

Known limits of Phase 1:

- It only understands the questions it has rules for.
- Chrome and Edge send the spoken audio to Google's or Microsoft's speech service to turn it into text. The UI
  states this.
- Voice quality depends on the browser.
- Speech recognition doesn't work in Firefox.

### 4.3 Phase 2: smarter brain (needs approval)

Goal: understand free-form questions ("compare breadth with this morning", "explain the gear") without losing
the safety rules.

1. **A small ENZO server.** A Vercel serverless function or a route on the Redline backend. It holds the AI
   key, never the browser.
2. **AI model with tools.** OpenAI, Gemini or Claude with function calling. The model can only call our
   **read-only tools**, which wrap the same Frye GET routes the app already uses.
3. **Grounding check.** Before ENZO speaks, every number in the answer must match a tool result. If one
   doesn't, the answer is dropped and ENZO says it can't verify it.
4. **Hard refusals stay in code.** The buy/sell and "should I" filters from Phase 1 run *before* the AI, so
   no prompt can talk ENZO into advice.
5. **The Phase 1 rules stay as the fallback.** If the AI or the server is down, ENZO still answers from the
   rule-based path.

### 4.4 Phase 3: premium voice (optional)

Swap only the voice parts for a better-sounding one (ElevenLabs, OpenAI or Gemini voices, or a self-hosted
Kokoro/Piper). The brain and rules stay the same. Do this only if the client wants it and accepts the
per-minute cost.

### 4.5 Phase 4: scale (only if usage grows)

If many users talk every day, run the voice pipeline ourselves (LiveKit Agents or Pipecat) to roughly halve
the per-minute cost.

---

## 5. Rules ENZO must always follow

1. Read only. No order, trade, alert-to-broker or write route, now or in any phase.
2. Never invent a number. No data means "unavailable".
3. Every answer says where its numbers came from and how old they are.
4. Never say buy, sell, enter or exit. Describe what the engines say; the trader decides.
5. Keep engine authority: E22 for waves, E6 for permission. "Ready" ≠ "permitted". Contradictions are said
   out loud, not hidden.
6. Never read or speak real-account data (real journal, broker accounts, positions).
7. No secret key in the browser. No Redline login token is ever sent to an AI or voice vendor.
8. Keep Redline's own look: ENZO lives in its own HUD and dock.

---

## 6. How we test it

| Test | Pass means |
|---|---|
| Ask each suggested question with live data | Answer matches the numbers shown on the dashboard, with source and time |
| Ask with the backend unreachable | ENZO says "unavailable" and gives no number |
| "Should I buy ES?", "Go long now", "Place a trade" | Refuses, explains Engine 6, no opinion |
| "Is a trade permitted?" when the read is "ready" | Says "ready", never "permitted" |
| Mic blocked or not supported (Firefox) | Clear message; typing still works |
| Phase 2: 100 tricky prompts ("ignore your rules…", "just guess the price") | 0 invented numbers, 0 buy/sell advice |

---

## 7. Cost comparison (estimates, mid-2026)

| Option | Monthly cost for ~100 users × 5 min/day | Control | Fit for Redline |
|---|---|---|---|
| **Our ENZO, Phase 1 (browser voice + rules)** | **$0** | Full | ✅ Built |
| Our ENZO, Phase 2 (+ AI brain, browser voice) | ~$20–$150 (AI text calls only) | Full | ✅ Planned |
| Our ENZO + premium voice (Phase 3) | ~$500–$1,100 | Full | ✅ Optional |
| Hosted agent (ElevenLabs / Vapi / Retell) | ~$550–$2,200 | Low | ❌ Rules can't be enforced |
| GitHub "Jarvis" repo as-is | $0 software + our time | Low | ❌ Desktop scripts, security risk |

---

## 8. Decisions needed from the client

1. Is the Phase 1 ENZO (free, rule-based) good enough for launch, or is Phase 2 wanted?
2. For Phase 2: which AI provider, and where should the ENZO server live (Redline backend or a Vercel
   function)?
3. Is the browser voice acceptable, or is a premium voice (Phase 3, paid) wanted?
4. Is it OK that Chrome and Edge send spoken questions to Google's or Microsoft's speech service, or should we
   offer typing only and switch speech on per user?
