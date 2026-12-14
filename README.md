# AgentForge — Visual AI Agent Workflow Builder & Simulator

Design a multi-agent AI workflow visually, watch it run step by step, check its health score, then export real LangGraph or CrewAI code.

**Live demo:** https://agentforge-dilawars-projects-825d5766.vercel.app/

## Features
- **Visual workflow graph** — Planner → Researcher → Coder → Reviewer style pipelines; click any agent to edit it
- **4 crew templates** — Research, Coding, Support and Content crews with sensible goals
- **Live simulation** — streaming step-by-step run with per-agent token, cost, latency and confidence estimates
- **Workflow health score** — catches missing Reviewers, creative-temperature fact-checkers, empty prompts and more
- **Full agent editor** — role, model tier, temperature, tools (Web Search, Code Runner, Database…), system prompt, reorder/disable/delete
- **Export production code** — LangGraph (Python), CrewAI (Python), JSON config and Mermaid diagram, with copy/download
- Saved automatically in localStorage; no sign-up, no API keys for the simulation

## Tech stack
Next.js 14 (App Router) · React 18 · TypeScript · Tailwind CSS. Fully client-side.

## Run locally
```bash
npm install
npm run dev
# open http://localhost:3000
```

Built by [Dilawar Ayaz](https://github.com/dilawarayaz) as part of a daily build-in-public portfolio series.
