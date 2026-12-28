import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "./ui/button";
import { 
  X, User, Home, Music, ListMusic, MessageCircle, 
  Users, CalendarDays, BarChart3, ChevronUp, Bell, BellOff, MoreHorizontal, HelpCircle, Crown
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { useGroup } from "@/hooks/useGroupContext";
import { NotificationBell } from "./NotificationBell";
import { GlobalSearch } from "./GlobalSearch";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { useModalBackHandler } from "@/hooks/useModalBackHandler";
import { Switch } from "./ui/switch";
import { Sun, Moon } from "lucide-react";

import { useQuery } from "@tanstack/react-query";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Popover, PopoverTrigger, PopoverContent } from "./ui/popover";

export const Navigation = () => {
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { activeGroup, isGroupAdmin } = useGroup();
  const { isSupported, isSubscribed, subscribe, unsubscribe, loading } = usePushNotifications();

  // Hide navigation (header + bottom bar) if there is no active group selected
  const isFullScreenPage = 
    location.pathname === "/grupos/crear" ||
    location.pathname.startsWith("/unirse/") ||
    /^\/grupos\/[^/]+\/config$/.test(location.pathname);



  const { data: profile } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, avatar_url")
        .eq("id", user.id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!user
  });

  const handleNotificationToggle = async () => {
    if (isSubscribed) {
      await unsubscribe();
    } else {
      await subscribe();
    }
  };

  // Core navigation tabs shown in the bottom bar
  const mainTabs = [
    { name: "Inicio", path: "/", icon: Home },
    { name: "Canciones", path: "/canciones", icon: Music },
    { name: "Repertorios", path: "/repertorios", icon: ListMusic },
    { name: "Foro", path: "/foro", icon: MessageCircle },
  ];

  // Secondary options tucked inside "Más" bottom sheet
  const moreOptions = [
    { name: "Membresía", path: "/membresia", icon: Crown, iconColor: "text-amber-500", iconBg: "bg-amber-500/15" },
    { name: "Eventos", path: "/eventos", icon: CalendarDays, iconColor: "text-emerald-500", iconBg: "bg-emerald-500/15" },
    { name: "Miembros", path: "/miembros", icon: Users, iconColor: "text-sky-500", iconBg: "bg-sky-500/15" },
    { name: "Estadísticas", path: "/estadisticas", icon: BarChart3, iconColor: "text-indigo-500", iconBg: "bg-indigo-500/15" },
    { name: "Mis Grupos", path: "/grupos", icon: Music, iconColor: "text-rose-500", iconBg: "bg-rose-500/15" },
    ...(isGroupAdmin && activeGroup ? [{ name: "Config Grupo", path: `/grupos/${activeGroup.id}/config`, icon: Users, iconColor: "text-violet-500", iconBg: "bg-violet-500/15" }] : []),
    { name: "Mi Perfil", path: "/perfil", icon: User, iconColor: "text-secondary", iconBg: "bg-secondary/15" },
  ];

  const isActive = (path: string) => {
    if (path === "/") {
      return location.pathname === "/";
    }
    return location.pathname.startsWith(path);
  };

  const handleNavigation = useCallback((path: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setIsMoreOpen(false);
    navigate(path);
  }, [navigate]);

  // Close "Más" sheet on route change
  useEffect(() => {
    setIsMoreOpen(false);
  }, [location.pathname]);

  useModalBackHandler(isMoreOpen, () => setIsMoreOpen(false));

  // Prevent background scrolling when bottom sheet is open
  useEffect(() => {
    if (isMoreOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMoreOpen]);

  if (isFullScreenPage || !activeGroup) {
    return null;
  }

  return (
    <>
      {/* HEADER BAR (Desktop & Mobile Top Slim Bar) */}
      <header className="fixed top-0 left-0 right-0 z-30 bg-background/80 backdrop-blur-2xl border-b border-border/70 safe-top">
        <nav className="container mx-auto px-4 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo, Brand and Active Group Pill */}
            <div className="flex items-center gap-2.5 min-w-0">
              <Link to="/" className="flex items-center gap-2.5 group shrink-0">
                <motion.div
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="relative"
                >
                  <img
                    src="/logo.jpg"
                    alt="Privilegiados"
                    className="h-9 w-9 object-cover rounded-xl border border-border/80 shadow-sm"
                  />
                </motion.div>
                <span className="hidden sm:block font-extrabold tracking-wide text-sm text-foreground uppercase group-hover:text-secondary transition-colors">
                  Privilegiados
                </span>
              </Link>
              {activeGroup && (
                <Link
                  to="/grupos"
                  className="hidden xs:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-muted/70 hover:bg-muted border border-border/60 text-[11px] font-semibold text-muted-foreground hover:text-foreground transition-colors truncate max-w-[140px] sm:max-w-[180px]"
                  title={activeGroup.name}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                  <span className="truncate">{activeGroup.name}</span>
                </Link>
              )}
            </div>

            {/* Desktop Navigation Links */}
            <div className="hidden md:flex items-center space-x-1">
              {mainTabs.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  className="relative px-3.5 py-2 rounded-xl group overflow-hidden"
                >
                  {isActive(link.path) && (
                    <motion.div
                      className="absolute inset-0 bg-secondary/15 rounded-xl border border-secondary/10"
                      layoutId="nav-background"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    />
                  )}
                  <span
                    className={`relative z-10 text-sm font-bold transition-colors ${
                      isActive(link.path)
                        ? "text-secondary"
                        : "text-muted-foreground group-hover:text-foreground"
                    }`}
                  >
                    {link.name}
                  </span>
                </Link>
              ))}

              {/* Desktop Popover for More Options */}
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    className="relative px-3 py-2 rounded-xl text-sm font-bold text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors flex items-center gap-1 cursor-pointer"
                    type="button"
                  >
                    <span>Más</span>
                    <ChevronUp className="w-3.5 h-3.5 rotate-180 opacity-70" />
                  </button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-56 p-2 bg-background/95 backdrop-blur-2xl border border-border shadow-2xl rounded-2xl">
                  <div className="flex flex-col gap-1">
                    {moreOptions.map((opt) => {
                      const Icon = opt.icon;
                      const active = isActive(opt.path);
                      return (
                        <Link
                          key={opt.path}
                          to={opt.path}
                          className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                            active
                              ? "bg-secondary/15 text-secondary border border-secondary/20"
                              : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                          }`}
                        >
                          <Icon className={`w-4 h-4 ${active ? "text-secondary" : opt.iconColor}`} />
                          <span>{opt.name}</span>
                        </Link>
                      );
                    })}
                  </div>
                </PopoverContent>
              </Popover>
            </div>

            {/* Actions (Search, Theme, Notification Bell, Profile) */}
            <div className="flex items-center gap-2">
              {user && <GlobalSearch />}
              {user && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={toggleTheme}
                  className="w-9 h-9 rounded-xl bg-muted/50 hover:bg-secondary/15 text-muted-foreground hover:text-secondary border border-border/70 transition-all"
                  title={theme === "dark" ? "Activar Modo Claro" : "Activar Modo Oscuro"}
                  aria-label={theme === "dark" ? "Activar Modo Claro" : "Activar Modo Oscuro"}
                >
                  {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </Button>
              )}
              {user && <NotificationBell />}
              
              {/* Avatar Header Button */}
              {user ? (
                <Link to="/perfil" className="flex items-center">
                  <motion.div 
                    whileHover={{ scale: 1.05 }} 
                    whileTap={{ scale: 0.95 }}
                    className="relative p-0.5 rounded-xl bg-gradient-to-br from-secondary/40 via-transparent to-secondary/10 border border-secondary/25"
                  >
                    <Avatar className="w-8 h-8 rounded-[10px] border border-background object-cover">
                      <AvatarImage src={profile?.avatar_url || undefined} className="object-cover" />
                      <AvatarFallback className="bg-secondary/20 text-secondary font-bold text-xs uppercase rounded-[10px]">
                        {profile?.full_name?.charAt(0) || "P"}
                      </AvatarFallback>
                    </Avatar>
                  </motion.div>
                </Link>
              ) : (
                <Link to="/auth" className="hidden md:block">
                  <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                    <Button variant="hero" size="default" className="rounded-xl h-9 px-5">
                      Iniciar Sesión
                    </Button>
                  </motion.div>
                </Link>
              )}
            </div>
          </div>
        </nav>
      </header>

      {/* FLOATING BOTTOM NAVIGATION BAR (Mobile Only) */}
      {user && (
        <nav className="fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-4 right-4 z-40 md:hidden surface-glass rounded-2xl px-1.5 py-1.5 grid grid-cols-5 items-center gap-1 shadow-xl shadow-black/15 dark:shadow-black/50">
          {mainTabs.map((tab) => {
            const Icon = tab.icon;
            const active = isActive(tab.path) && !isMoreOpen;
            return (
              <button
                key={tab.path}
                onClick={(e) => handleNavigation(tab.path, e)}
                className="relative flex flex-col items-center justify-center h-12 rounded-xl transition-all duration-200"
                type="button"
              >
                {active && (
                  <motion.div
                    className="absolute inset-0 bg-secondary/12 border border-secondary/20 rounded-xl"
                    layoutId="active-bottom-indicator"
                    transition={{ type: "spring", stiffness: 360, damping: 28 }}
                  />
                )}
                <Icon 
                  className={`w-5 h-5 relative z-10 transition-transform duration-200 ${
                    active ? "text-secondary scale-105" : "text-muted-foreground active:scale-95"
                  }`} 
                />
                <span className={`text-[10px] mt-0.5 relative z-10 font-semibold tracking-tight ${active ? "text-secondary font-bold" : "text-muted-foreground"}`}>
                  {tab.name}
                </span>
              </button>
            );
          })}

          {/* "Más" Toggle Button */}
          <button
            onClick={() => setIsMoreOpen(prev => !prev)}
            className={`relative flex flex-col items-center justify-center h-12 rounded-xl transition-all duration-200 ${
              isMoreOpen ? "bg-secondary/12 border border-secondary/20" : ""
            }`}
            type="button"
            aria-expanded={isMoreOpen}
            aria-label="Ver más opciones"
          >
            <MoreHorizontal 
              className={`w-5 h-5 transition-transform duration-300 ${
                isMoreOpen ? "text-secondary rotate-90 scale-105" : "text-muted-foreground"
              }`} 
            />
            <span className={`text-[10px] mt-0.5 font-semibold tracking-tight ${isMoreOpen ? "text-secondary font-bold" : "text-muted-foreground"}`}>
              Más
            </span>
          </button>
        </nav>
      )}

      {/* MOBILE BOTTOM SHEET FOR "MÁS" OPTIONS */}
      <AnimatePresence>
        {isMoreOpen && (
          <>
            {/* Backdrop overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMoreOpen(false)}
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm md:hidden cursor-pointer"
            />

            {/* Bottom Sheet Menu */}
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "tween", duration: 0.2, ease: "easeOut" }}
              className="fixed bottom-24 left-4 right-4 z-[51] md:hidden bg-background/95 backdrop-blur-3xl border border-border shadow-2xl rounded-3xl p-5 shadow-black/20 dark:shadow-black/80 flex flex-col max-h-[70vh] overflow-y-auto"
            >
              {/* Header inside Bottom Sheet */}
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-border/40">
                <div className="flex items-center gap-2.5">
                  <img src="/logo.jpg" alt="Logo" className="w-8 h-8 rounded-full border border-white/10" />
                  <div>
                    <span className="font-extrabold text-sm text-foreground block tracking-wider uppercase">Privilegiados</span>
                    <span className="text-[10px] text-muted-foreground/60 font-semibold">Opciones de la Plataforma</span>
                  </div>
                </div>
                <button
                  onClick={() => setIsMoreOpen(false)}
                  className="w-8 h-8 flex items-center justify-center rounded-lg bg-muted hover:bg-muted/80 text-foreground transition-colors"
                  type="button"
                >
                  <ChevronUp className="w-4 h-4 rotate-180 text-neutral-400" />
                </button>
              </div>

              {/* Grid of More Options */}
              <div className="grid grid-cols-2 gap-3 mb-6">
                {moreOptions.map((option) => {
                  const Icon = option.icon;
                  const active = isActive(option.path);
                  return (
                    <button
                      key={option.path}
                      onClick={(e) => handleNavigation(option.path, e)}
                      className={`flex items-center gap-3 p-3.5 rounded-2xl transition-all duration-200 border text-left ${
                        active
                          ? "bg-secondary/15 text-secondary border-secondary/20 shadow-md shadow-secondary/5"
                          : "bg-muted/40 text-foreground/90 border-border/50 hover:bg-muted/80"
                      }`}
                      type="button"
                    >
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${active ? "bg-secondary/20" : option.iconBg}`}>
                        <Icon className={`w-4.5 h-4.5 ${active ? "text-secondary" : option.iconColor}`} />
                      </div>
                      <span className="text-sm font-bold">{option.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Theme Toggle row */}
              <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-muted/40 border border-border/50 mb-4">
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${theme === "dark" ? "bg-muted/50" : "bg-secondary/10"}`}>
                    {theme === "dark" ? <Moon className="w-4.5 h-4.5 text-neutral-400" /> : <Sun className="w-4.5 h-4.5 text-secondary animate-pulse" />}
                  </div>
                  <div>
                    <span className="text-xs font-bold text-foreground block">Modo Claro</span>
                    <span className="text-[9px] text-muted-foreground/60 font-semibold">{theme === "light" ? "Activado" : "Desactivado"}</span>
                  </div>
                </div>
                <Switch 
                  checked={theme === "light"} 
                  onCheckedChange={toggleTheme}
                  className="scale-90"
                />
              </div>

              {/* Native Push Notification Toggle */}
              {isSupported && (
                <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-muted/40 border border-border/50 mb-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${isSubscribed ? "bg-secondary/10" : "bg-muted/50"}`}>
                      {isSubscribed ? <Bell className="w-4.5 h-4.5 text-secondary animate-pulse" /> : <BellOff className="w-4.5 h-4.5 text-neutral-500" />}
                    </div>
                    <div>
                      <span className="text-xs font-bold text-foreground block">Notificaciones Push</span>
                      <span className="text-[9px] text-muted-foreground/60 font-semibold">{isSubscribed ? "Activadas" : "Desactivadas"}</span>
                    </div>
                  </div>
                  <Switch 
                    checked={isSubscribed} 
                    onCheckedChange={handleNotificationToggle}
                    disabled={loading}
                    className="scale-90"
                  />
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};
