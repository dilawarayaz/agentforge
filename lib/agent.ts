export type Role = "Planner" | "Researcher" | "Coder" | "Writer" | "Reviewer" | "Analyst" | "Support" | "Router";
export type ModelTier = "Fast" | "Balanced" | "Reasoning";
export interface AgentNode {
  id: string; name: string; role: Role; model: ModelTier;
  temperature: number; tools: string[]; prompt: string; enabled: boolean;
}
export const ALL_TOOLS = ["Web Search", "Code Runner", "Database", "File Reader", "Calculator", "API Caller", "Memory", "Email"];
export const ROLE_ICON: Record<Role, string> = {
  Planner: "🧭", Researcher: "🔎", Coder: "💻", Writer: "✍️",
  Reviewer: "🛡️", Analyst: "📊", Support: "🎧", Router: "🔀",
};
const MODEL_COST: Record<ModelTier, number> = { Fast: 0.15, Balanced: 0.6, Reasoning: 2.5 }; // $ / 1M tokens, illustrative
const MODEL_SPEED: Record<ModelTier, number> = { Fast: 900, Balanced: 1800, Reasoning: 3400 }; // ms base latency

let seq = 100;
export const uid = () => `a${++seq}${Math.random().toString(36).slice(2, 6)}`;
function node(name: string, role: Role, model: ModelTier, temperature: number, tools: string[], prompt: string): AgentNode {
  return { id: uid(), name, role, model, temperature, tools, prompt, enabled: true };
}
export interface Template { id: string; label: string; goal: string; nodes: () => AgentNode[]; }
export const TEMPLATES: Template[] = [
  { id: "research", label: "🔎 Research Crew", goal: "Research the best way to add AI search to a Next.js app and summarise the options",
    nodes: () => [
      node("Planner", "Planner", "Reasoning", 0.3, ["Memory"], "Break the goal into clear sub-questions and decide the order of work."),
      node("Researcher", "Researcher", "Balanced", 0.5, ["Web Search", "File Reader"], "Gather evidence for each sub-question. Cite sources, prefer primary docs."),
      node("Analyst", "Analyst", "Reasoning", 0.2, ["Calculator", "Database"], "Compare options on cost, latency and effort. Score each one."),
      node("Writer", "Writer", "Balanced", 0.7, [], "Turn the findings into a short, clear report with a recommendation."),
      node("Reviewer", "Reviewer", "Fast", 0.1, [], "Check every claim against the evidence. Flag anything unsupported."),
    ] },
  { id: "coding", label: "💻 Coding Crew", goal: "Build a rate-limiter middleware for an Express API with tests",
    nodes: () => [
      node("Planner", "Planner", "Reasoning", 0.3, ["Memory"], "Design the solution: files, interfaces and edge cases before any code."),
      node("Coder", "Coder", "Balanced", 0.4, ["Code Runner", "File Reader"], "Implement the plan in clean, typed code. Keep functions small."),
      node("Reviewer", "Reviewer", "Reasoning", 0.1, ["Code Runner"], "Run the tests, hunt for bugs and security issues, suggest fixes."),
      node("Writer", "Writer", "Fast", 0.6, [], "Write the README section and usage examples."),
    ] },
  { id: "support", label: "🎧 Support Crew", goal: "Handle a customer who says their payment failed but money was deducted",
    nodes: () => [
      node("Router", "Router", "Fast", 0.1, [], "Classify the ticket: billing, technical or account. Route it onward."),
      node("Support", "Support", "Balanced", 0.5, ["Database", "API Caller"], "Look up the payment, explain what happened in simple words."),
      node("Reviewer", "Reviewer", "Fast", 0.1, [], "Check tone and policy. Never promise a refund timeline you cannot verify."),
      node("Writer", "Writer", "Balanced", 0.6, ["Email"], "Draft the final reply: empathetic, short, with next steps."),
    ] },
  { id: "content", label: "✍️ Content Crew", goal: "Write a LinkedIn post announcing a new open-source developer tool",
    nodes: () => [
      node("Researcher", "Researcher", "Fast", 0.6, ["Web Search"], "Find what developers in this niche are talking about right now."),
      node("Planner", "Planner", "Balanced", 0.5, [], "Pick one sharp angle and a hook. Outline 3 beats."),
      node("Writer", "Writer", "Balanced", 0.9, [], "Draft the post. Short lines, one idea per line, strong first line."),
      node("Reviewer", "Reviewer", "Fast", 0.2, [], "Cut fluff, check claims, make sure the call to action is clear."),
    ] },
];

export function keywords(goal: string): string[] {
  const stop = new Set("the a an and or to of for in on with is are be build write make create add handle best way".split(" "));
  return [...new Set(goal.toLowerCase().replace(/[^a-z0-9\s-]/g, "").split(/\s+/).filter(w => w.length > 2 && !stop.has(w)))].slice(0, 6);
}

/** Deterministic simulated output for one agent step. */
export function simulateStep(n: AgentNode, goal: string, prev: string[], index: number, total: number): string {
  const kw = keywords(goal);
  const topic = kw.slice(0, 3).join(", ") || "the goal";
  const toolLine = n.tools.length ? ` Using ${n.tools.join(" + ")}.` : "";
  const lines: Record<Role, string[]> = {
    Planner: [`Goal understood: “${goal}”`, `Plan: 1) clarify scope around ${topic}  2) gather evidence  3) produce the deliverable  4) verify before shipping.`, `Handing a structured brief to the next agent.${toolLine}`],
    Researcher: [`Searched for reliable sources on ${topic}.${toolLine}`, `Found 3 strong references and 2 conflicting opinions — keeping the primary sources, dropping the blogspam.`, `Key facts extracted and passed on with citations.`],
    Coder: [`Implementing the plan for ${topic}.${toolLine}`, `Wrote the core module with typed interfaces and error handling for the edge cases the Planner listed.`, `Local checks pass — handing over for review.`],
    Writer: [`Drafting the final output about ${topic}, using everything upstream.`, `Tightened the structure: hook first, evidence second, clear next step at the end.`, `Draft ready for the Reviewer.`],
    Reviewer: [`Checking the work against the original goal: “${goal}”`, `Verified claims, removed one unsupported statement, fixed a tone issue.`, `Verdict: ✅ approved — safe to ship.`],
    Analyst: [`Comparing the options for ${topic} on cost, speed and effort.${toolLine}`, `Scored each option; the winner is clear on 2 of 3 criteria.`, `Recommendation + numbers passed to the Writer.`],
    Support: [`Looked up the case details.${toolLine}`, `Root cause found and explained in plain words, with what happens next and when.`, `Reply drafted — empathetic, no unverifiable promises.`],
    Router: [`Classified the request about ${topic} and picked the right specialist path.`, `Priority: normal. Context attached for the next agent.`],
  };
  const body = lines[n.role].join("\n");
  const handoff = index === total - 1 ? "\n🏁 Final answer delivered to the user." : "";
  return body + handoff + (prev.length ? "" : "");
}

export interface RunStats { tokens: number; costUsd: number; latencyMs: number; confidence: number; }
export function stepStats(n: AgentNode, output: string): RunStats {
  const tokens = Math.round(220 + output.length / 3.2 + n.prompt.length / 4 + n.tools.length * 90);
  return {
    tokens,
    costUsd: (tokens / 1_000_000) * MODEL_COST[n.model] * 8,
    latencyMs: Math.round(MODEL_SPEED[n.model] * (0.7 + tokens / 1400)),
    confidence: Math.max(62, Math.min(98, Math.round(96 - n.temperature * 18 + (n.role === "Reviewer" ? 4 : 0)))),
  };
}

export interface Health { score: number; tips: string[]; }
export function workflowHealth(nodes: AgentNode[]): Health {
  const on = nodes.filter(n => n.enabled);
  const tips: string[] = []; let score = 100;
  if (!on.length) return { score: 0, tips: ["Enable at least one agent to run this workflow."] };
  if (on[0].role !== "Planner" && on[0].role !== "Router") { score -= 14; tips.push("Start with a Planner (or Router) so the goal is broken down before work begins."); }
  if (!on.some(n => n.role === "Reviewer")) { score -= 18; tips.push("No Reviewer agent — add one at the end to catch unsupported claims before shipping."); }
  else if (on[on.length - 1].role !== "Reviewer") { score -= 8; tips.push("Your Reviewer is not last — move it to the end so it checks the final output."); }
  if (on.some(n => n.temperature > 0.8 && (n.role === "Reviewer" || n.role === "Analyst"))) { score -= 10; tips.push("A Reviewer/Analyst above temperature 0.8 gets creative with facts — keep it ≤ 0.3."); }
  if (on.some(n => !n.prompt.trim())) { score -= 10; tips.push("An agent has an empty system prompt — vague agents produce vague work."); }
  if (on.length > 7) { score -= 8; tips.push("More than 7 agents usually means handoff losses — consider merging steps."); }
  if (on.length === 1) { score -= 12; tips.push("A single agent has no one checking its work — add a Reviewer."); }
  if (!tips.length) tips.push("Solid structure: planned, specialised, and reviewed before shipping. 🎉");
  return { score: Math.max(5, score), tips };
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "agent";
export function exportJSON(nodes: AgentNode[], goal: string): string {
  return JSON.stringify({ goal, agents: nodes.filter(n => n.enabled).map(n => ({ name: n.name, role: n.role, model_tier: n.model, temperature: n.temperature, tools: n.tools, system_prompt: n.prompt })) }, null, 2);
}
export function exportLangGraph(nodes: AgentNode[], goal: string): string {
  const on = nodes.filter(n => n.enabled);
  const fns = on.map(n => `def ${slug(n.name)}(state: State):\n    # ${n.role} · ${n.model} · temp ${n.temperature}${n.tools.length ? ` · tools: ${n.tools.join(", ")}` : ""}\n    llm = ChatOpenAI(model="gpt-4o-mini", temperature=${n.temperature})\n    reply = llm.invoke([SystemMessage("${n.prompt.replace(/"/g, "'")}")] + state["messages"])\n    return {"messages": [reply]}`).join("\n\n");
  const edges = on.slice(0, -1).map((n, i) => `graph.add_edge("${slug(n.name)}", "${slug(on[i + 1].name)}")`).join("\n");
  return `# AgentForge export — LangGraph\n# Goal: ${goal}\nfrom typing import Annotated, TypedDict\nfrom langgraph.graph import StateGraph, START, END\nfrom langgraph.graph.message import add_messages\nfrom langchain_openai import ChatOpenAI\nfrom langchain_core.messages import SystemMessage\n\nclass State(TypedDict):\n    messages: Annotated[list, add_messages]\n\n${fns}\n\ngraph = StateGraph(State)\n${on.map(n => `graph.add_node("${slug(n.name)}", ${slug(n.name)})`).join("\n")}\ngraph.add_edge(START, "${slug(on[0]?.name || "agent")}")\n${edges}\ngraph.add_edge("${slug(on[on.length - 1]?.name || "agent")}", END)\napp = graph.compile()\n`;
}
export function exportCrewAI(nodes: AgentNode[], goal: string): string {
  const on = nodes.filter(n => n.enabled);
  const agents = on.map(n => `${slug(n.name)} = Agent(\n    role="${n.role}",\n    goal="${n.prompt.replace(/"/g, "'")}",\n    backstory="Specialist ${n.role.toLowerCase()} in a multi-agent crew.",\n    temperature=${n.temperature},\n    verbose=True,\n)`).join("\n\n");
  return `# AgentForge export — CrewAI\n# Goal: ${goal}\nfrom crewai import Agent, Task, Crew, Process\n\n${agents}\n\ntask = Task(description="${goal.replace(/"/g, "'")}", expected_output="A complete, reviewed result.", agent=${slug(on[0]?.name || "agent")})\ncrew = Crew(agents=[${on.map(n => slug(n.name)).join(", ")}], tasks=[task], process=Process.sequential)\nprint(crew.kickoff())\n`;
}
export function exportMermaid(nodes: AgentNode[]): string {
  const on = nodes.filter(n => n.enabled);
  const lines = ["flowchart LR", `    START([Goal]) --> ${slug(on[0]?.name || "agent")}`];
  on.forEach((n, i) => { lines.push(`    ${slug(n.name)}["${ROLE_ICON[n.role]} ${n.name}<br/>${n.role} · ${n.model}"]`); if (i < on.length - 1) lines.push(`    ${slug(n.name)} --> ${slug(on[i + 1].name)}`); });
  lines.push(`    ${slug(on[on.length - 1]?.name || "agent")} --> DONE([Final answer])`);
  return lines.join("\n");
}
