import Header from "./components/Header";
import Sidebar from "./components/Sidebar";
import ChatPanel from "./components/ChatPanel";
import Dashboard from "./components/Dashboard";

export default function App() {
  return (
    <div className="h-screen bg-[#12100E] text-[#F5E6CC] flex flex-col overflow-hidden">
      <Header />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <ChatPanel />
        <Dashboard />
      </div>
    </div>
  );
}