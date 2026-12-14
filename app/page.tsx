"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AgentNode, ALL_TOOLS, ROLE_ICON, Role, TEMPLATES, ModelTier,
  exportCrewAI, exportJSON, exportLangGraph, exportMermaid,
  simulateStep, stepStats, uid, workflowHealth,
} from "../lib/agent";

const ROLES = Object.keys(ROLE_ICON) as Role[];
const MODELS: ModelTier[] = ["Fast", "Balanced", "Reasoning"];
interface LogEntry { nodeId: string; name: string; role: Role; text: string; tokens: number; cost: number; ms: number; conf: number; }

export default function Home() {
  const [goal, setGoal] = useState(TEMPLATES[0].goal);
  const [nodes, setNodes] = useState<AgentNode[]>(() => TEMPLATES[0].nodes());
  const [selected, setSelected] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [stream, setStream] = useState("");
  const [exportTab, setExportTab] = useState<"LangGraph" | "CrewAI" | "JSON" | "Mermaid">("LangGraph");
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("agentforge-v1");
      if (raw) { const d = JSON.parse(raw); if (d.nodes?.length) { setNodes(d.nodes); setGoal(d.goal || goal); } }
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    try { localStorage.setItem("agentforge-v1", JSON.stringify({ goal, nodes })); } catch { /* ignore */ }
  }, [goal, nodes]);

  const enabled = nodes.filter(n => n.enabled);
  const health = useMemo(() => workflowHealth(nodes), [nodes]);
  const totals = log.reduce((a, l) => ({ tokens: a.tokens + l.tokens, cost: a.cost + l.cost, ms: a.ms + l.ms }), { tokens: 0, cost: 0, ms: 0 });
  const sel = nodes.find(n => n.id === selected) || null;
  const exportText = exportTab === "LangGraph" ? exportLangGraph(nodes, goal)
    : exportTab === "CrewAI" ? exportCrewAI(nodes, goal)
    : exportTab === "JSON" ? exportJSON(nodes, goal) : exportMermaid(nodes);

  const patch = (id: string, p: Partial<AgentNode>) => setNodes(ns => ns.map(n => n.id === id ? { ...n, ...p } : n));
  const move = (id: string, dir: -1 | 1) => setNodes(ns => {
    const i = ns.findIndex(n => n.id === id); const j = i + dir;
    if (i < 0 || j < 0 || j >= ns.length) return ns;
    const copy = [...ns]; [copy[i], copy[j]] = [copy[j], copy[i]]; return copy;
  });
  const addNode = () => {
    const n: AgentNode = { id: uid(), name: `Agent ${nodes.length + 1}`, role: "Writer", model: "Balanced", temperature: 0.5, tools: [], prompt: "Describe exactly what this agent should do.", enabled: true };
    setNodes(ns => [...ns, n]); setSelected(n.id);
  };
  const loadTemplate = (id: string) => {
    const t = TEMPLATES.find(x => x.id === id); if (!t) return;
    stop(); setGoal(t.goal); setNodes(t.nodes()); setLog([]); setSelected(null);
  };
  function stop() { if (timer.current) clearTimeout(timer.current); setRunning(false); setActiveId(null); setStream(""); }

  const run = () => {
    if (!enabled.length || !goal.trim()) return;
    stop(); setLog([]); setRunning(true);
    let i = 0; const prev: string[] = [];
    const step = () => {
      if (i >= enabled.length) { setRunning(false); setActiveId(null); setStream(""); return; }
      const n = enabled[i];
      const full = simulateStep(n, goal, prev, i, enabled.length);
      const st = stepStats(n, full);
      setActiveId(n.id);
      let c = 0;
      const type = () => {
        c += 14; setStream(full.slice(0, c));
        if (c < full.length) { timer.current = setTimeout(type, 24); return; }
        prev.push(full);
        setLog(l => [...l, { nodeId: n.id, name: n.name, role: n.role, text: full, tokens: st.tokens, cost: st.costUsd, ms: st.latencyMs, conf: st.confidence }]);
        setStream(""); i++; timer.current = setTimeout(step, 420);
      };
      timer.current = setTimeout(type, 500);
    };
    step();
  };

  const copy = async () => { try { await navigator.clipboard.writeText(exportText); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* ignore */ } };
  const download = () => {
    const ext = exportTab === "JSON" ? "json" : exportTab === "Mermaid" ? "mmd" : "py";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([exportText], { type: "text/plain" }));
    a.download = `agentforge-${exportTab.toLowerCase()}.${ext}`; a.click(); URL.revokeObjectURL(a.href);
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <header className="text-center">
        <div className="text-5xl">🤖</div>
        <h1 className="mt-2 text-4xl font-extrabold tracking-tight">AgentForge</h1>
        <p className="mx-auto mt-2 max-w-2xl text-slate-300">
          Design a multi-agent AI workflow visually, <b>watch it run step by step</b>, check its health score,
          then export real <b>LangGraph</b> or <b>CrewAI</b> code. No API keys — the simulation runs 100% in your browser.
        </p>
      </header>

      <section className="mt-8 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <label className="text-sm font-semibold text-slate-300">🎯 Goal for the crew</label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input value={goal} onChange={e => setGoal(e.target.value)}
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 outline-none focus:border-violet-500"
            placeholder="What should your agents achieve?" />
          {running
            ? <button onClick={stop} className="rounded-xl bg-rose-600 px-6 py-3 font-bold hover:bg-rose-500">■ Stop</button>
            : <button onClick={run} disabled={!enabled.length || !goal.trim()}
                className="rounded-xl bg-violet-600 px-6 py-3 font-bold hover:bg-violet-500 disabled:opacity-40">▶ Run simulation</button>}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {TEMPLATES.map(t => (
            <button key={t.id} onClick={() => loadTemplate(t.id)}
              className="rounded-full border border-slate-700 px-3 py-1 text-sm hover:border-violet-500 hover:text-violet-300">{t.label}</button>
          ))}
        </div>
      </section>

      {/* Graph */}
      <section className="mt-6 overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <h2 className="text-sm font-semibold text-slate-300">Workflow graph — click an agent to edit it</h2>
        <div className="mt-4 flex min-w-max items-stretch gap-0 pb-2">
          <div className="flex items-center"><span className="rounded-full bg-emerald-600/20 px-3 py-2 text-sm font-bold text-emerald-300">🎯 Goal</span></div>
          {nodes.map(n => (
            <div key={n.id} className="flex items-center">
              <span className={`mx-1 text-xl ${activeId === n.id ? "animate-pulse text-violet-300" : "text-slate-600"}`}>→</span>
              <button onClick={() => setSelected(selected === n.id ? null : n.id)}
                className={`w-40 rounded-2xl border p-3 text-left transition ${
                  activeId === n.id ? "border-violet-400 bg-violet-600/25 shadow-[0_0_24px_rgba(139,92,246,.55)]"
                  : selected === n.id ? "border-violet-500 bg-slate-800"
                  : "border-slate-700 bg-slate-950 hover:border-slate-500"} ${n.enabled ? "" : "opacity-40"}`}>
                <div className="text-2xl">{ROLE_ICON[n.role]}</div>
                <div className="mt-1 truncate font-bold">{n.name}</div>
                <div className="text-xs text-slate-400">{n.role} · {n.model} · 🌡 {n.temperature.toFixed(1)}</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {n.tools.map(t => <span key={t} className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">{t}</span>)}
                </div>
                {activeId === n.id && <div className="mt-2 text-xs font-bold text-violet-300 animate-pulse">● thinking…</div>}
                {log.some(l => l.nodeId === n.id) && activeId !== n.id && <div className="mt-2 text-xs font-bold text-emerald-400">✓ done</div>}
              </button>
            </div>
          ))}
          <div className="flex items-center"><span className="mx-1 text-xl text-slate-600">→</span>
            <span className="rounded-full bg-violet-600/20 px-3 py-2 text-sm font-bold text-violet-300">🏁 Answer</span></div>
        </div>
        <button onClick={addNode} className="mt-2 rounded-xl border border-dashed border-slate-600 px-4 py-2 text-sm hover:border-violet-500 hover:text-violet-300">+ Add agent</button>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        {/* Editor / health */}
        <section className="lg:col-span-2 space-y-6">
          {sel ? (
            <div className="rounded-2xl border border-violet-800 bg-slate-900/60 p-4">
              <h2 className="font-bold">{ROLE_ICON[sel.role]} Edit agent</h2>
              <label className="mt-3 block text-xs text-slate-400">Name</label>
              <input value={sel.name} onChange={e => patch(sel.id, { name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 outline-none focus:border-violet-500" />
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div><label className="block text-xs text-slate-400">Role</label>
                  <select value={sel.role} onChange={e => patch(sel.id, { role: e.target.value as Role })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-2">
                    {ROLES.map(r => <option key={r}>{r}</option>)}</select></div>
                <div><label className="block text-xs text-slate-400">Model tier</label>
                  <select value={sel.model} onChange={e => patch(sel.id, { model: e.target.value as ModelTier })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-2">
                    {MODELS.map(m => <option key={m}>{m}</option>)}</select></div>
              </div>
              <label className="mt-3 block text-xs text-slate-400">Temperature: <b className="text-slate-200">{sel.temperature.toFixed(1)}</b> {sel.temperature < 0.3 ? "(precise)" : sel.temperature > 0.8 ? "(creative)" : "(balanced)"}</label>
              <input type="range" min={0} max={1} step={0.1} value={sel.temperature}
                onChange={e => patch(sel.id, { temperature: Number(e.target.value) })} className="w-full accent-violet-500" />
              <label className="mt-2 block text-xs text-slate-400">Tools</label>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {ALL_TOOLS.map(t => {
                  const on = sel.tools.includes(t);
                  return <button key={t} onClick={() => patch(sel.id, { tools: on ? sel.tools.filter(x => x !== t) : [...sel.tools, t] })}
                    className={`rounded-full px-2.5 py-1 text-xs ${on ? "bg-violet-600 font-bold" : "border border-slate-700 text-slate-300"}`}>{t}</button>;
                })}
              </div>
              <label className="mt-3 block text-xs text-slate-400">System prompt</label>
              <textarea value={sel.prompt} onChange={e => patch(sel.id, { prompt: e.target.value })} rows={3}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 outline-none focus:border-violet-500" />
              <div className="mt-3 flex flex-wrap gap-2 text-sm">
                <button onClick={() => move(sel.id, -1)} className="rounded-lg border border-slate-700 px-3 py-1.5">← Move</button>
                <button onClick={() => move(sel.id, 1)} className="rounded-lg border border-slate-700 px-3 py-1.5">Move →</button>
                <button onClick={() => patch(sel.id, { enabled: !sel.enabled })} className="rounded-lg border border-slate-700 px-3 py-1.5">{sel.enabled ? "Disable" : "Enable"}</button>
                <button onClick={() => { setNodes(ns => ns.filter(n => n.id !== sel.id)); setSelected(null); }}
                  className="rounded-lg border border-rose-800 px-3 py-1.5 text-rose-300">Delete</button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-sm text-slate-400">
              👆 Click any agent in the graph to edit its role, model, temperature, tools and system prompt — or add a new one.
            </div>
          )}

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">🩺 Workflow health</h2>
              <span className={`text-2xl font-extrabold ${health.score >= 85 ? "text-emerald-400" : health.score >= 60 ? "text-amber-400" : "text-rose-400"}`}>{health.score}/100</span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-800">
              <div className={`h-full transition-all ${health.score >= 85 ? "bg-emerald-500" : health.score >= 60 ? "bg-amber-500" : "bg-rose-500"}`} style={{ width: `${health.score}%` }} />
            </div>
            <ul className="mt-3 space-y-1.5 text-sm text-slate-300">
              {health.tips.map((t, i) => <li key={i}>• {t}</li>)}
            </ul>
          </div>
        </section>

        {/* Run log */}
        <section className="lg:col-span-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">▶ Live run</h2>
            {log.length > 0 && (
              <div className="flex gap-3 text-xs text-slate-300">
                <span>🪙 {totals.tokens.toLocaleString()} tokens</span>
                <span>💵 ~${totals.cost.toFixed(4)}</span>
                <span>⏱ {(totals.ms / 1000).toFixed(1)}s est.</span>
              </div>
            )}
          </div>
          {log.length === 0 && !running && (
            <p className="mt-4 text-sm text-slate-400">Press <b className="text-slate-200">Run simulation</b> and watch each agent think, use its tools and hand off to the next — with token, cost and confidence estimates per step. Try deleting the Reviewer and see the health score drop.</p>
          )}
          <div className="mt-3 space-y-3">
            {log.map((l, i) => (
              <article key={i} className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <b>{ROLE_ICON[l.role]} {l.name} <span className="font-normal text-slate-400">· {l.role}</span></b>
                  <span className="text-xs text-slate-400">🪙 {l.tokens} · 💵 ${l.cost.toFixed(4)} · ⏱ {(l.ms / 1000).toFixed(1)}s · 🎯 {l.conf}% confidence</span>
                </div>
                <p className="mt-1.5 whitespace-pre-line text-sm text-slate-300">{l.text}</p>
              </article>
            ))}
            {running && (
              <article className="rounded-xl border border-violet-700 bg-violet-950/30 p-3">
                <b className="text-violet-300">{ROLE_ICON[enabled.find(n => n.id === activeId)?.role || "Planner"]} {enabled.find(n => n.id === activeId)?.name} is working…</b>
                <p className="mt-1.5 whitespace-pre-line text-sm text-slate-200">{stream}<span className="animate-pulse">▌</span></p>
              </article>
            )}
          </div>
          {!running && log.length > 0 && log.length === enabled.length && (
            <p className="mt-3 rounded-xl bg-emerald-600/15 p-3 text-sm font-semibold text-emerald-300">
              ✅ Crew finished: {enabled.length} agents, {totals.tokens.toLocaleString()} tokens, ~${totals.cost.toFixed(4)} estimated cost. Export the code below to run it for real.
            </p>
          )}
        </section>
      </div>

      {/* Export */}
      <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">⬇ Export production code</h2>
          <div className="flex gap-2">
            <button onClick={copy} className="rounded-lg bg-violet-600 px-4 py-1.5 text-sm font-bold hover:bg-violet-500">{copied ? "✓ Copied" : "Copy"}</button>
            <button onClick={download} className="rounded-lg border border-slate-700 px-4 py-1.5 text-sm">Download</button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {(["LangGraph", "CrewAI", "JSON", "Mermaid"] as const).map(t => (
            <button key={t} onClick={() => setExportTab(t)}
              className={`rounded-full px-3 py-1 text-sm ${exportTab === t ? "bg-violet-600 font-bold" : "border border-slate-700 text-slate-300"}`}>{t}</button>
          ))}
        </div>
        <pre className="mt-3 max-h-96 overflow-auto rounded-xl bg-slate-950 p-4 text-xs leading-relaxed text-slate-200">{exportText}</pre>
      </section>

      <footer className="mt-8 pb-4 text-center text-sm text-slate-500">
        AgentForge — a free multi-agent workflow studio. Simulation is illustrative and runs locally; exported LangGraph/CrewAI code runs with your own API key.
        Built with Next.js, TypeScript &amp; Tailwind CSS.
      </footer>
    </main>
  );
}
