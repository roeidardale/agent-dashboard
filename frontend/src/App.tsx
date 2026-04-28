import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useWebSocket } from "./hooks/useWebSocket";
import { SystemOverview } from "./pages/SystemOverview";
import { AgentDetail } from "./pages/AgentDetail";
import { SessionDetail } from "./pages/SessionDetail";
import { DiagramView } from "./pages/DiagramView";

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } });

function AppInner() {
  useWebSocket();
  return (
    <Routes>
      <Route path="/" element={<SystemOverview />} />
      <Route path="/agents/:id" element={<AgentDetail />} />
      <Route path="/agents/:id/sessions/:sid" element={<SessionDetail />} />
      <Route path="/diagram" element={<DiagramView />} />
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppInner />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
