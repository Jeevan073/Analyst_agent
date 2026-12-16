import { useState } from "react";
import {
  Home, MessageSquare, Database, Sparkles, BarChart3,
  LayoutDashboard, FileDown, History, Settings, CheckCircle2
} from "lucide-react";

const menu = [
  { name: "Home", icon: Home },
  { name: "Chat with Data", icon: MessageSquare },
  { name: "Data Profiling", icon: Database },
  { name: "Data Cleaning", icon: Sparkles },
  { name: "Visualizations", icon: BarChart3 },
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Power BI Export", icon: FileDown },
  { name: "History", icon: History },
  { name: "Settings", icon: Settings },
];

const features = [
  "Natural Language to Insights",
  "Auto Data Cleaning",
  "Smart Visualizations",
  "AI Powered Explanations",
  "Export to Power BI",
];

export default function Sidebar() {
  const [active, setActive] = useState("Chat with Data");

  return (
    <aside className="w-[220px] bg-[#1C1917] border-r border-[#292524] p-4 flex flex-col shrink-0">
      <nav className="space-y-1">
        {menu.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.name}
              onClick={() => setActive(item.name)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-left transition ${
                active === item.name
                  ? "bg-[#F97316] text-black font-semibold"
                  : "text-[#A8A29E] hover:bg-[#292524] hover:text-[#F5E6CC]"
              }`}
            >
              <Icon size={18} />
              {item.name}
            </button>
          );
        })}
      </nav>

      <div className="mt-auto bg-[#12100E] border border-[#292524] rounded-2xl p-4">
        <h3 className="text-sm font-bold text-[#F5E6CC] mb-3">Project Features</h3>
        <ul className="space-y-2">
          {features.map((feature) => (
            <li key={feature} className="flex items-start gap-2 text-xs text-[#A8A29E]">
              <CheckCircle2 size={14} className="text-[#A3E635] shrink-0 mt-0.5" />
              {feature}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}