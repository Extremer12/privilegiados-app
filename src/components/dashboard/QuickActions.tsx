import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Plus, ListPlus, CalendarPlus, MessageSquarePlus, Radio } from "lucide-react";

export const QuickActions = () => {
  const navigate = useNavigate();

  const actions = [
    {
      label: "Nueva canción",
      icon: Plus,
      path: "/canciones/nueva",
      iconBg: "bg-muted border-border",
      iconColor: "text-foreground/80 group-hover:text-secondary transition-colors",
    },
    {
      label: "Nuevo repertorio",
      icon: ListPlus,
      path: "/repertorios",
      iconBg: "bg-muted border-border",
      iconColor: "text-foreground/80 group-hover:text-secondary transition-colors",
    },
    {
      label: "Nuevo evento",
      icon: CalendarPlus,
      path: "/eventos",
      iconBg: "bg-muted border-border",
      iconColor: "text-foreground/80 group-hover:text-secondary transition-colors",
    },
    {
      label: "Nuevo mensaje",
      icon: MessageSquarePlus,
      path: "/foro",
      iconBg: "bg-muted border-border",
      iconColor: "text-foreground/80 group-hover:text-secondary transition-colors",
    },
    {
      label: "Ir a En Vivo",
      icon: Radio,
      path: "/repertorios",
      iconBg: "bg-secondary/12 border-secondary/25",
      iconColor: "text-secondary",
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
          Accesos Rápidos
        </h3>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {actions.map((action, index) => {
          const Icon = action.icon;
          const isLastOnMobile = index === actions.length - 1;
          return (
            <motion.button
              key={action.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.04, type: "spring", stiffness: 360, damping: 26 }}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate(action.path)}
              className={`card-interactive rounded-2xl p-3.5 flex sm:flex-col items-center sm:justify-center gap-3 sm:gap-2 text-left sm:text-center group cursor-pointer ${
                isLastOnMobile ? "col-span-2 sm:col-span-1 justify-center" : ""
              }`}
              type="button"
            >
              <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${action.iconBg}`}>
                <Icon className={`w-4.5 h-4.5 ${action.iconColor}`} />
              </div>
              <span className="text-xs font-bold text-foreground/90 group-hover:text-foreground transition-colors leading-tight">
                {action.label}
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};
