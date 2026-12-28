import { Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Navigation } from "./Navigation";
import { LiveSessionInviteModal } from "./live/LiveSessionInviteModal";
import { GlobalOfflineBanner } from "./GlobalOfflineBanner";
import { Loader } from "@/components/ui/loader";

const ContentLoader = () => (
  <div className="flex-1 flex items-center justify-center min-h-[60vh]">
    <Loader />
  </div>
);

export const Layout = () => {
  const location = useLocation();
  const isLivePage = location.pathname.startsWith("/en-vivo");

  return (
    <div className="min-h-screen flex flex-col worship-gradient custom-scrollbar overflow-x-hidden relative">
      {/* Subtle ambient background glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-28 -left-28 w-80 h-80 rounded-full bg-secondary/10 blur-[110px]" />
        <div className="absolute top-1/4 -right-28 w-80 h-80 rounded-full bg-indigo-500/10 blur-[110px]" />
      </div>

      <GlobalOfflineBanner />
      <LiveSessionInviteModal />
      {/* Main Content Rendered Here with local Suspense & subtle page transition */}
      <Suspense fallback={<ContentLoader />}>
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          className="flex-1 flex flex-col relative z-10"
        >
          <Outlet />
        </motion.div>
      </Suspense>

      {/* Hide navigation on the live page for distraction-free experience */}
      {!isLivePage && <Navigation />}
    </div>
  );
};

