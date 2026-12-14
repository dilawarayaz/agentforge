import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "AgentForge — Visual AI Agent Workflow Builder & Simulator",
  description: "Design a multi-agent AI workflow visually, watch it run step by step with token and cost estimates, check its health score, and export LangGraph or CrewAI code. Free, no API keys, runs in your browser.",
  keywords: ["ai agents","multi-agent workflow","langgraph builder","crewai","agent simulator","ai workflow designer"],
  openGraph: { title: "AgentForge — Visual AI Agent Workflow Builder", description: "Build, simulate and export multi-agent AI workflows. No API keys needed.", type: "website" },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body className="bg-slate-950 text-slate-100 antialiased">{children}</body></html>);
}
