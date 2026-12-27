import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { InviteScreen } from "@/components/app/InviteScreen";
import { cloud } from "@/lib/cloud";
import { COURIER_SITE_URL } from "@/lib/sites";

import NotFound from "./pages/NotFound";
import SenderLogin from "./pages/sender/SenderLogin";
import SenderLayout from "./pages/sender/SenderLayout";
import SenderHome from "./pages/sender/SenderHome";
import NewOrder from "./pages/sender/NewOrder";
import NewMultiOrder from "./pages/sender/NewMultiOrder";
import SenderOrder from "./pages/sender/SenderOrder";
import SenderMulti from "./pages/sender/SenderMulti";
import SenderHistory from "./pages/sender/SenderHistory";
import SenderSupport from "./pages/sender/SenderSupport";
import SenderProfile from "./pages/sender/SenderProfile";

const queryClient = new QueryClient();

/** Old shared-site courier links now live on the separate courier site. */
function ToCourierSite() {
  useEffect(() => {
    window.location.replace(COURIER_SITE_URL + window.location.pathname);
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
            <Route path="/" element={<Navigate to="/sender" replace />} />

            <Route path="/sender/login" element={<SenderLogin />} />
            <Route path="/sender" element={<SenderLayout />}>
              <Route index element={<SenderHome />} />
              <Route path="new" element={<NewOrder />} />
              <Route path="new-multi" element={<NewMultiOrder />} />
              <Route path="order/:id" element={<SenderOrder />} />
              <Route path="multi/:id" element={<SenderMulti />} />
              <Route path="history" element={<SenderHistory />} />
              <Route path="support" element={<SenderSupport />} />
              <Route path="profile" element={<SenderProfile />} />
              <Route path="invite" element={<InviteScreen back="/sender/profile" />} />
            </Route>

            <Route path="/courier/*" element={<ToCourierSite />} />

            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
