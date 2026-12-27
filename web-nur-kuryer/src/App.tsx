import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { InviteScreen } from "@/components/app/InviteScreen";
import { cloud } from "@/lib/cloud";
import { SENDER_SITE_URL } from "@/lib/sites";

import NotFound from "./pages/NotFound";
import CourierLogin from "./pages/courier/CourierLogin";
import CourierRecovery from "./pages/courier/CourierRecovery";
import CourierLayout from "./pages/courier/CourierLayout";
import CourierHome from "./pages/courier/CourierHome";
import CourierOrders from "./pages/courier/CourierOrders";
import CourierActive from "./pages/courier/CourierActive";
import CourierOrder from "./pages/courier/CourierOrder";
import CourierMulti from "./pages/courier/CourierMulti";
import CourierWallet from "./pages/courier/CourierWallet";
import CourierProfile from "./pages/courier/CourierProfile";
import CourierSupport from "./pages/courier/CourierSupport";
import CourierStats from "./pages/courier/CourierStats";
import CourierArchive from "./pages/courier/CourierArchive";

const queryClient = new QueryClient();

/** Sender links opened on the courier site go to the sender site. */
function ToSenderSite() {
  useEffect(() => {
    window.location.replace(SENDER_SITE_URL + window.location.pathname);
  }, []);
  return null;
}

const App = () => {
  useEffect(() => {
    cloud.start();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster position="top-center" />
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            <Route path="/" element={<Navigate to="/courier" replace />} />

            <Route path="/courier/login" element={<CourierLogin />} />
            <Route path="/courier/recovery" element={<CourierRecovery />} />
            <Route path="/courier" element={<CourierLayout />}>
              <Route index element={<CourierHome />} />
              <Route path="orders" element={<CourierOrders />} />
              <Route path="active" element={<CourierActive />} />
              <Route path="order/:id" element={<CourierOrder />} />
              <Route path="multi/:id" element={<CourierMulti />} />
              <Route path="wallet" element={<CourierWallet />} />
              <Route path="profile" element={<CourierProfile />} />
              <Route path="support" element={<CourierSupport />} />
              <Route path="stats" element={<CourierStats />} />
              <Route path="archive" element={<CourierArchive />} />
              <Route path="invite" element={<InviteScreen back="/courier/profile" />} />
            </Route>

            <Route path="/sender/*" element={<ToSenderSite />} />

            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
