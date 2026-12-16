import { useState } from "react";
import Plot from "react-plotly.js";
import { IndianRupee,ShoppingCart,Package,Users,TrendingUp,Download,Sparkles } from "lucide-react";

const stats = [
  { title: "Total Revenue", value: "₹1.30 Cr", change: "+18.6%", icon: IndianRupee },
  { title: "Total Orders", value: "10,000", change: "+12.4%", icon: ShoppingCart },
  { title: "Products", value: "50", change: "+8.0%", icon: Package },
  { title: "Unique Customers", value: "6,842", change: "+15.1%", icon: Users },
];

const tableData = [
  ["Laptop Pro 15", "Electronics", "₹28.5L", "1,240"],
  ["Phone X Pro", "Electronics", "₹21.3L", "2,180"],
  ["Tablet Air", "Electronics", "₹15.6L", "1,540"],
  ["Headphones", "Accessories", "₹12.4L", "3,020"],
  ["Smart Watch", "Accessories", "₹9.8L", "1,860"],
];

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState("Dashboard");
  return (
    <main className="flex-1 overflow-y-auto p-5 space-y-5 min-w-0">
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          {["Results", "Dashboard", "Data Table", "Insights"].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-full text-sm ${
                activeTab === tab
                  ? "bg-[#F97316] text-black font-semibold"
                  : "bg-[#1C1917] border border-[#292524] text-[#A8A29E]"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <button
          onClick={() => alert("Backend connect panna apram report download aagum")}
          className="flex items-center gap-2 bg-[#1C1917] border border-[#292524] text-[#F5E6CC] text-sm px-4 py-2 rounded-full hover:border-[#F97316]"
        >
          <Download size={16} /> Download Report
        </button>
      </div>

      {activeTab === "Data Table" ? (
        <div className="bg-[#1C1917] border border-[#292524] rounded-2xl p-5 overflow-x-auto">
          <h3 className="text-sm font-bold text-[#F5E6CC] mb-4">Top Products Data</h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[#A8A29E] border-b border-[#292524]">
                <th className="py-3">Product</th>
                <th>Category</th>
                <th>Revenue</th>
                <th>Orders</th>
              </tr>
            </thead>
            <tbody>
              {tableData.map((row) => (
                <tr key={row[0]} className="text-[#E7DCC8] border-b border-[#292524]">
                  <td className="py-3">{row[0]}</td>
                  <td>{row[1]}</td>
                  <td className="text-[#F97316] font-semibold">{row[2]}</td>
                  <td>{row[3]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-4">
            {stats.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="bg-[#1C1917] border border-[#292524] rounded-2xl p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-[#A8A29E]">{item.title}</p>
                    <div className="bg-[#292524] text-[#F97316] p-2 rounded-lg">
                      <Icon size={16} />
                    </div>
                  </div>
                  <h2 className="text-2xl font-bold text-[#F5E6CC] mt-2">{item.value}</h2>
                  <p className="flex items-center gap-1 text-xs text-[#A3E635] mt-1">
                    <TrendingUp size={14} /> {item.change} vs last month
                  </p>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-[#1C1917] border border-[#292524] rounded-2xl p-4">
              <h3 className="text-sm font-bold text-[#F5E6CC]">Monthly Sales Trend</h3>
              <p className="text-xs text-[#A8A29E] mb-2">Revenue growth over time</p>
              <Plot
                data={[{
                  x: ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],
                  y: [6.2,6.8,7.5,7.1,8.4,9.2,8.8,9.6,10.4,11.2,12.1,13.5],
                  type: "scatter",
                  mode: "lines+markers",
                  line: { color: "#F97316", width: 3, shape: "spline" },
                  marker: { color: "#F5E6CC", size: 6 },
                  fill: "tozeroy",
                  fillcolor: "rgba(249,115,22,0.15)",
                }]}
                layout={{
                  paper_bgcolor: "transparent",
                  plot_bgcolor: "transparent",
                  font: { color: "#A8A29E", size: 11 },
                  height: 260,
                  autosize: true,
                  margin: { t: 10, r: 10, b: 35, l: 45 },
                  xaxis: { gridcolor: "#292524" },
                  yaxis: { gridcolor: "#292524" },
                }}
                config={{ displayModeBar: false, responsive: true }}
                style={{ width: "100%" }}
              />
            </div>

            <div className="bg-[#1C1917] border border-[#292524] rounded-2xl p-4">
              <h3 className="text-sm font-bold text-[#F5E6CC]">Top 5 Products by Revenue</h3>
              <p className="text-xs text-[#A8A29E] mb-2">Highest earning products</p>
              <Plot
                data={[{
                  y: ["Smart Watch","Headphones","Tablet Air","Phone X Pro","Laptop Pro 15"],
                  x: [9.8,12.4,15.6,21.3,28.5],
                  type: "bar",
                  orientation: "h",
                  marker: { color: ["#A8A29E","#D6A05A","#A3E635","#FB923C","#F97316"] },
                  text: ["₹9.8L","₹12.4L","₹15.6L","₹21.3L","₹28.5L"],
                  textposition: "outside",
                  textfont: { color: "#F5E6CC", size: 11 },
                }]}
                layout={{
                  paper_bgcolor: "transparent",
                  plot_bgcolor: "transparent",
                  font: { color: "#A8A29E", size: 11 },
                  height: 260,
                  autosize: true,
                  margin: { t: 10, r: 55, b: 35, l: 120 },
                  xaxis: { gridcolor: "#292524", range: [0, 36] },
                  yaxis: { gridcolor: "#292524", automargin: true },
                  bargap: 0.35,
                }}
                config={{ displayModeBar: false, responsive: true }}
                style={{ width: "100%" }}
              />
            </div>
          </div>

          <div className="bg-[#1C1917] border border-[#292524] rounded-2xl p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#F5E6CC]">
              <Sparkles size={16} className="text-[#F97316]" /> AI Insights Summary
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#A8A29E] leading-relaxed">
              <li>• December-la highest revenue vandhuruku, festive season sales dhaan kaaranam.</li>
              <li>• Laptop Pro 15 mattume total revenue-la periya share edukurudhu.</li>
              <li>• Unique customers 15.1% increase aagirukanga, adhu nalla growth signal.</li>
            </ul>
          </div>
        </>
      )}
    </main>
  );
}