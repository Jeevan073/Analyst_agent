import { useState } from "react";
import { Bell, Bot, ChevronDown } from "lucide-react";

export default function Header() {
  const [showSession, setShowSession] = useState(false);
  const [session, setSession] = useState("Sales Analysis");

  return (
    <header className="h-16 bg-[#1C1917] border-b border-[#292524] flex items-center justify-between px-6 shrink-0 relative z-20">
      <div>
        <h1 className="text-lg font-bold text-[#F5E6CC]">AI Data Analyst Agent</h1>
        <p className="text-xs text-[#A8A29E]">Talk to your data, get instant insights</p>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={() => alert("AI Agent ready. Chat-la question kelu")}
          className="flex items-center gap-2 bg-[#F97316] text-black text-sm font-semibold px-4 py-2 rounded-full"
        >
          <Bot size={16} /> AI Agent
        </button>

        <div className="relative">
          <button
            onClick={() => setShowSession(!showSession)}
            className="flex items-center gap-2 bg-[#12100E] border border-[#292524] text-[#F5E6CC] text-sm px-4 py-2 rounded-full"
          >
            Session: {session} <ChevronDown size={16} />
          </button>

          {showSession && (
            <div className="absolute right-0 mt-2 w-52 bg-[#1C1917] border border-[#292524] rounded-2xl p-2 shadow-xl">
              {["Sales Analysis", "Finance Analysis", "Medical Analysis"].map((item) => (
                <button
                  key={item}
                  onClick={() => {
                    setSession(item);
                    setShowSession(false);
                  }}
                  className="w-full text-left text-sm text-[#A8A29E] hover:text-[#F5E6CC] hover:bg-[#292524] px-3 py-2 rounded-xl"
                >
                  {item}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          onClick={() => alert("Pudhu notification illa")}
          className="relative bg-[#12100E] border border-[#292524] text-[#F5E6CC] p-2 rounded-full"
        >
          <Bell size={18} />
          <span className="absolute top-1 right-1 w-2 h-2 bg-[#F97316] rounded-full"></span>
        </button>

        <div className="w-9 h-9 bg-[#F97316] text-black font-bold rounded-full flex items-center justify-center">
          S
        </div>
      </div>
    </header>
  );
}