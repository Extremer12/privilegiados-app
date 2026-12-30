import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Music, Users, CalendarDays, ListMusic } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface StatsCardsProps {
  stats: {
    totalSongs: number;
    totalMembers: number;
    totalSetlists: number;
    totalEvents: number;
  };
}

export const StatsCards = ({ stats }: StatsCardsProps) => {
  const navigate = useNavigate();

  const statsData = [
    {
      value: stats.totalSongs,
      label: "Canciones",
      subLabel: "Biblioteca",
      iconBg: "bg-muted border-border",
      iconColor: "text-foreground/80 group-hover:text-secondary transition-colors",
      subColor: "text-muted-foreground",
      icon: Music,
      path: "/canciones",
    },
    {
      value: stats.totalSetlists,
      label: "Repertorios",
      subLabel: "Servicios",
      iconBg: "bg-muted border-border",
      iconColor: "text-foreground/80 group-hover:text-secondary transition-colors",
      subColor: "text-muted-foreground",
      icon: ListMusic,
      path: "/repertorios",
    },
    {
      value: stats.totalMembers,
      label: "Miembros",
      subLabel: "Equipo",
      iconBg: "bg-muted border-border",
      iconColor: "text-foreground/80 group-hover:text-secondary transition-colors",
      subColor: "text-muted-foreground",
      icon: Users,
      path: "/miembros",
    },
    {
      value: stats.totalEvents,
      label: "Eventos",
      subLabel: "Próximos",
      iconBg: "bg-muted border-border",
      iconColor: "text-foreground/80 group-hover:text-secondary transition-colors",
      subColor: "text-muted-foreground",
      icon: CalendarDays,
      path: "/eventos",
    },
  ];

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.06,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 12, scale: 0.97 },
    visible: { opacity: 1, y: 0, scale: 1, transition: { type: "spring" as const, stiffness: 360, damping: 26 } },
  };

  return (
    <motion.div
      className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-4"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {statsData.map((stat) => (
        <motion.div
          key={stat.label}
          variants={itemVariants}
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.98 }}
        >
          <Card
            className="card-stats rounded-2xl p-4 sm:p-5 cursor-pointer group flex flex-col justify-between min-h-[108px]"
            onClick={() => navigate(stat.path)}
            role="button"
            aria-label={`Ver ${stat.label}`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center border ${stat.iconBg}`}>
                <stat.icon className={`w-4.5 h-4.5 ${stat.iconColor}`} aria-hidden="true" />
              </div>
              <span className={`text-[10px] font-bold uppercase tracking-wider ${stat.subColor}`}>
                {stat.subLabel}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                {stat.value.toLocaleString()}
              </span>
              <span className="text-xs font-semibold text-muted-foreground">
                {stat.label}
              </span>
            </div>
          </Card>
        </motion.div>
      ))}
    </motion.div>
  );
};
