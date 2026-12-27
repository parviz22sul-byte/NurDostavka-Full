import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AdminProvider, useAdmin } from "@/lib/AdminStore";
import { AdminLayout } from "@/components/admin/AdminLayout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Orders from "./pages/Orders";
import OrderDetail from "./pages/OrderDetail";
import Couriers from "./pages/Couriers";
import Applications from "./pages/Applications";
import CourierDetail from "./pages/CourierDetail";
import Senders from "./pages/Senders";
import Money from "./pages/Money";
import Support from "./pages/Support";
import Notifications from "./pages/Notifications";
import Settings from "./pages/Settings";

const queryClient = new QueryClient();

function Gate() {
  const { session, loaded } = useAdmin();
  if (!session) return <Login />;
  if (!loaded) {
    return (
      <div className="navy-grain flex min-h-screen flex-col items-center justify-center gap-3 text-white/70">
        <Loader2 className="h-7 w-7 animate-spin text-gold" />
        <p className="text-sm">Загружаем данные…</p>
      </div>
    );
  }
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/orders/:id" element={<OrderDetail />} />
        <Route path="/couriers" element={<Couriers />} />
        <Route path="/applications" element={<Applications />} />
        <Route path="/couriers/:id" element={<CourierDetail />} />
        <Route path="/senders" element={<Senders />} />
        <Route path="/senders/:id" element={<CourierDetail />} />
        <Route path="/money" element={<Money />} />
        <Route path="/support" element={<Support />} />
        <Route path="/support/:threadId" element={<Support />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster position="top-center" richColors />
      <AdminProvider>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Gate />
        </BrowserRouter>
      </AdminProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
