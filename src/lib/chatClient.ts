// DEMO BUILD: there is no AI backend. This file keeps the same exports as the real chat client, but
// answers are composed in the browser from the fictional demo data and streamed word by word.
import { useData } from "../store";
import { PLAY_LABEL } from "../types";
import type { Account } from "../types";

export type ChatStreamEvent =
  | { type: "token"; text: string }
  | { type: "tool"; phase: "start" | "end"; name: string; label?: string }
  | { type: "usage"; model: string; input: number; output: number }
  | { type: "session"; id: string; title: string }
  | { type: "done" }
  | { type: "error"; message: string };

export interface ChatBody {
  messages: { role: "user" | "assistant"; content: string }[];
  model: string;
  account?: string;
  session_id?: string | null;
}

export type ChatAgent = "assistant" | "callintel" | "trainer";
export interface ChatSession {
  id: string;
  title: string | null;
  updated_at: string;
}
// Saved chat history does not exist in the demo.
export async function listSessions(_agent: ChatAgent): Promise<ChatSession[]> {
  return [];
}
export async function loadSession(_id: string): Promise<{ role: "user" | "assistant"; content: string }[]> {
  return [];
}
export async function deleteSession(_id: string): Promise<void> {
  /* nothing stored */
}

const nice = (slug: string) => slug.replace(/-/g, " ");

function playsOf(a: Account, kind?: "strategic" | "secondary") {
  return a.scoring.plays.filter((p) => !kind || p.kind === kind);
}
function line(a: Account, i: number): string {
  const top = playsOf(a, "strategic")[0];
  return `${i + 1}. **${nice(a.account)}** — score ${a.scoring.expansion_score}, ${a.scale_tier}, ${a.scoring.readiness}${top ? `, lead play: ${PLAY_LABEL[top.id] ?? top.id}` : ""}`;
}

function compose(question: string, endpoint: string, accountHint?: string): string {
  const { accounts, byName, callsByAccount, insights } = useData.getState();
  const q = question.toLowerCase();
  const ranked = [...accounts].sort((a, b) => a.scoring.rank_portfolio - b.scoring.rank_portfolio);

  // 1. a specific account mentioned (or selected in the UI)
  const mentioned =
    (accountHint && byName[accountHint]) ||
    accounts.find((a) => q.includes(nice(a.account).toLowerCase()) || q.includes(a.account.toLowerCase()));
  if (mentioned) {
    const a = mentioned;
    const strat = playsOf(a, "strategic");
    const calls = callsByAccount[a.account] ?? [];
    if (endpoint === "/call-intel") {
      if (!calls.length) return `There are no call notes for **${nice(a.account)}** in this demo dataset.`;
      return (
        `Here is what the calls with **${nice(a.account)}** say:\n\n` +
        calls.map((c) => `- **${c.title}** (${c.call_type}, ${c.sentiment}): ${c.summary} Outcome: ${c.outcome}`).join("\n") +
        `\n\n*All call notes in this demo are fictional.*`
      );
    }
    const brief = insights[a.account]?.brief;
    return (
      `**${nice(a.account)}** — ${a.scale_tier} tier, rank #${a.scoring.rank_portfolio} of ${accounts.length}, expansion score ${a.scoring.expansion_score}, ` +
      `${a.scoring.value_band} opportunity, ${a.scoring.readiness}.\n\n` +
      (strat.length
        ? `Open strategic plays:\n${strat.map((p) => `- **${PLAY_LABEL[p.id] ?? p.id}** — ${p.rationale}`).join("\n")}\n\n`
        : "No strategic whitespace is open on this account.\n\n") +
      (a.scoring.risks.length ? `Risks flagged: ${a.scoring.risks.map((r) => r.replace(/_/g, " ")).join(", ")}.\n\n` : "") +
      (brief ? `Brief: ${brief}` : "")
    );
  }

  // 2. product-specific questions
  const product = /nova|ndr|voice/.test(q) ? ["nova", "nova_scaleup"] : /vantage|control tower|tracking/.test(q) ? ["vantage", "vantage_module"] : /smartalloc|recommend|allocation/.test(q) ? ["smartalloc"] : null;
  if (product) {
    const best = (a: Account) => Math.max(...a.scoring.plays.filter((p) => product.includes(p.id)).map((p) => p.play_score ?? 0));
    const open = ranked.filter((a) => a.scoring.plays.some((p) => product.includes(p.id)));
    const list = [...open].sort((a, b) => best(b) - best(a)).slice(0, 5);
    const label = PLAY_LABEL[product[0]] ?? product[0];
    return `**${label}** is open on ${open.length} of ${accounts.length} demo accounts. The five strongest:\n\n${list.map(line).join("\n")}\n\nOpen any account for the rule and the numbers that fired the play.`;
  }

  // 3. risk / protect
  if (/risk|churn|protect|decline|decay/.test(q)) {
    const list = ranked.filter((a) => a.scoring.readiness === "Protect-first").slice(0, 6);
    return `These accounts are **Protect-first** — fix the base before pitching:\n\n${list.map(line).join("\n")}\n\nTypical reasons: usage decay, features gone silent, or a single-product footprint.`;
  }

  // 4. how scoring works
  if (/score|how|explain|why|work|mean/.test(q) || endpoint === "/product-help") {
    return (
      "The **Expansion Score (0–100)** is computed by a deterministic engine, not by AI:\n\n" +
      "- **Scale** — log of shipment volume\n- **Strategic whitespace** — how many of the three headline plays are open and how large\n- **Secondary opportunity** — smaller cross-sell plays\n- **Momentum** — growing usage adds a little\n- **Risk drag** — decay, churn and single-product accounts subtract\n\n" +
      "AI only *narrates* the result. Every play shows the rule and the numbers that fired it, and value is shown as Low / Med / High / Very-High bands — never invented currency. *This demo uses fictional data and pre-written answers.*"
    );
  }

  // 5. default: who to call
  const ready = ranked.filter((a) => a.scoring.readiness === "Ready-now").slice(0, 5);
  return `Here are the top **Ready-now** accounts to call this week:\n\n${ready.map(line).join("\n")}\n\nYou can also ask about a specific account, about Nova, Vantage or SmartAlloc, about at-risk accounts, or how the score works.\n\n*Demo mode: answers are composed in your browser from fictional data.*`;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function streamChat(
  body: ChatBody,
  onEvent: (e: ChatStreamEvent) => void,
  signal?: AbortSignal,
  endpoint: "/chat" | "/call-intel" | "/product-help" = "/chat",
): Promise<void> {
  const last = [...body.messages].reverse().find((m) => m.role === "user")?.content ?? "";
  onEvent({ type: "tool", phase: "start", name: "search_portfolio", label: "Looking through the demo portfolio…" });
  await sleep(450);
  onEvent({ type: "tool", phase: "end", name: "search_portfolio" });
  let text: string;
  try {
    text = compose(last, endpoint, body.account);
  } catch {
    text = "Demo mode: I could not compose an answer for that. Try asking who to call this week.";
  }
  for (const w of text.split(/(\s+)/)) {
    if (signal?.aborted) return;
    onEvent({ type: "token", text: w });
    await sleep(14);
  }
  onEvent({ type: "usage", model: body.model, input: 0, output: 0 });
  onEvent({ type: "done" });
}

export const CHAT_MODELS = [{ id: "demo-model", label: "Demo model · canned replies" }];
