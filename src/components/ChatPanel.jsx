import { useState } from "react";
import { FileSpreadsheet, Send, Paperclip, Bot, CheckCircle2 } from "lucide-react";

export default function ChatPanel() {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([
    { from: "user", text: "Show me monthly sales trend and top 5 products by revenue" },
    { from: "ai", text: "I analyzed your sales data. Total revenue is ₹1.30 Cr from 10,000 orders. Sales peaked in December with strong growth in Electronics." },
  ]);

  const sendQuestion = (text) => {
    const q = text.trim();
    if (!q) return;
    setMessages((prev) => [
      ...prev,
      { from: "user", text: q },
      { from: "ai", text: "Backend connect panna apram indha kelviku real data vechu answer tharen. Ipo dashboard-la dummy insights kaatiruken." },
    ]);
    setQuestion("");
  };

  return (
    <section className="w-[360px] bg-[#16130F] border-r border-[#292524] flex flex-col shrink-0">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div className="bg-[#1C1917] border border-[#292524] rounded-2xl p-4">
          <div className="flex items-center gap-3">
            <div className="bg-[#F97316] text-black p-2 rounded-xl">
              <FileSpreadsheet size={20} />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-[#F5E6CC]">sales_data_2024.csv</p>
              <p className="text-xs text-[#A8A29E]">2.4 MB • 10,000 rows • 12 columns</p>
            </div>
            <CheckCircle2 size={20} className="text-[#A3E635]" />
          </div>
          <div className="flex gap-2 mt-4">
            <span className="text-xs bg-[#12100E] border border-[#292524] text-[#A3E635] px-3 py-1 rounded-full">Domain: Sales</span>
            <span className="text-xs bg-[#12100E] border border-[#292524] text-[#F5E6CC] px-3 py-1 rounded-full">Quality: 94%</span>
          </div>
        </div>

        {messages.map((msg, index) =>
          msg.from === "user" ? (
            <div key={index} className="flex justify-end">
              <div className="bg-[#F97316] text-black text-sm font-medium px-4 py-3 rounded-2xl rounded-br-md max-w-[85%]">
                {msg.text}
              </div>
            </div>
          ) : (
            <div key={index} className="flex gap-3">
              <div className="bg-[#292524] text-[#F97316] p-2 rounded-full h-fit shrink-0">
                <Bot size={18} />
              </div>
              <div className="bg-[#1C1917] border border-[#292524] rounded-2xl rounded-tl-md p-4 text-sm text-[#E7DCC8] leading-relaxed">
                {msg.text}
              </div>
            </div>
          )
        )}

        <div className="flex flex-wrap gap-2">
          {["Top customers yaaru?", "Region wise sales kaatu", "Profit trend enna?"].map((q) => (
            <button
              key={q}
              onClick={() => sendQuestion(q)}
              className="text-xs bg-[#1C1917] border border-[#292524] text-[#A8A29E] hover:text-[#F5E6CC] hover:border-[#F97316] px-3 py-2 rounded-full"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 border-t border-[#292524]">
        <div className="flex items-center gap-2 bg-[#1C1917] border border-[#292524] rounded-full p-2 pl-4">
          <button onClick={() => alert("File upload backend connect panna apram work aagum")}>
            <Paperclip size={18} className="text-[#A8A29E]" />
          </button>
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendQuestion(question)}
            placeholder="Ask a question about your data..."
            className="flex-1 bg-transparent outline-none text-sm text-[#F5E6CC] placeholder:text-[#A8A29E] min-w-0"
          />
          <button onClick={() => sendQuestion(question)} className="bg-[#F97316] text-black p-2.5 rounded-full shrink-0">
            <Send size={16} />
          </button>
        </div>
        <p className="text-[11px] text-[#A8A29E] text-center mt-2">AI can make mistakes. Verify important results.</p>
      </div>
    </section>
  );
}