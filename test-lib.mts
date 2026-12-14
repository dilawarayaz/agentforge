import { TEMPLATES, simulateStep, stepStats, workflowHealth, exportLangGraph, exportCrewAI, exportJSON, exportMermaid, keywords } from "./lib/agent.ts";
let pass=0, fail=0; const ok=(c:boolean,m:string)=>{ c?pass++:(fail++,console.log("FAIL",m)); };
for (const t of TEMPLATES) {
  const ns=t.nodes(); ok(ns.length>=3, t.id+" nodes");
  ns.forEach((n,i)=>{ const out=simulateStep(n,t.goal,[],i,ns.length); ok(out.length>40, t.id+" step "+i);
    const s=stepStats(n,out); ok(s.tokens>0&&s.costUsd>0&&s.confidence>=62&&s.confidence<=98, t.id+" stats"); });
  ok(workflowHealth(ns).score>=85, t.id+" health "+workflowHealth(ns).score);
  ok(exportLangGraph(ns,t.goal).includes("StateGraph"), t.id+" langgraph");
  ok(exportCrewAI(ns,t.goal).includes("Crew("), t.id+" crewai");
  ok(JSON.parse(exportJSON(ns,t.goal)).agents.length===ns.length, t.id+" json");
  ok(exportMermaid(ns).startsWith("flowchart LR"), t.id+" mermaid");
}
const noReviewer=TEMPLATES[0].nodes().filter(n=>n.role!=="Reviewer");
ok(workflowHealth(noReviewer).score<workflowHealth(TEMPLATES[0].nodes()).score, "health drops without reviewer");
ok(keywords("Build a rate limiter for Express").includes("rate"), "keywords");
console.log(`tests: ${pass} passed, ${fail} failed`); if(fail) process.exit(1);
