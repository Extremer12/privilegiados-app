import { motion } from "framer-motion";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useAuth } from "@/hooks/useAuth";
import { useGroup } from "@/hooks/useGroupContext";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const WelcomeCard = () => {
  const { user } = useAuth();
  const { activeGroup } = useGroup();
  const today = new Date();

  const { data: profile } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!user
  });

  const getFirstName = (fullName?: string | null) => {
    if (!fullName) return "Miembro";
    return fullName.split(" ")[0];
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="relative p-5 rounded-2xl surface-glass overflow-hidden"
    >
      <div className="relative z-10 flex items-center justify-between gap-4">
        {/* Left Side: Group Logo and Personal Greeting */}
        <div className="flex items-center gap-4 min-w-0">
          <motion.div
            className="flex-shrink-0 relative"
            whileHover={{ scale: 1.04 }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
          >
            <img
              src={activeGroup?.logo_url || "/logo.jpg"}
              alt={activeGroup?.name || "Logo"}
              className="w-12 h-12 sm:w-14 sm:h-14 object-cover rounded-2xl border border-secondary/25 shadow-sm"
              loading="lazy"
            />
          </motion.div>

          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-foreground truncate">
              ¡Hola, {getFirstName(profile?.full_name)}!
            </h1>
            <p className="mt-0.5 text-xs text-muted-foreground font-semibold tracking-wide truncate">
              {activeGroup?.name || "Grupo Musical"}
            </p>
          </div>
        </div>

        {/* Right Side: Clean Date Pill */}
        <div className="hidden sm:flex flex-col items-end shrink-0 px-3.5 py-2 rounded-xl bg-muted/60 border border-border/70">
          <span className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">
            Hoy
          </span>
          <span className="text-xs sm:text-sm font-bold text-secondary capitalize">
            {format(today, "EEE d 'de' MMM", { locale: es })}
          </span>
        </div>
      </div>
    </motion.div>
  );
};
