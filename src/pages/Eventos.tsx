import { useEffect, useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { useUserRole } from "@/hooks/useUserRole";
import { useGroup } from "@/hooks/useGroupContext";
import { supabase } from "@/integrations/supabase/client";
import {
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  isAfter,
  isBefore,
  startOfDay,
  endOfDay,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  addMonths,
  subMonths,
} from "date-fns";
import { es } from "date-fns/locale";
import { Plus, Calendar as CalendarIcon, MapPin, Clock, Trash2, Search, ChevronLeft, ChevronRight, X } from "lucide-react";
import { toast } from "sonner";
import { Loader } from "@/components/ui/loader";
import { notificationService } from "@/services/notificationService";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";

import type { AppEvent as Event } from "@/types";

const EVENT_TYPE_LABELS = {
  ensayo: "Ensayo",
  presentacion: "Presentación",
  reunion: "Reunión",
  servicio: "Servicio",
  otro: "Otro",
};

const EVENT_TYPE_COLORS = {
  ensayo: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  presentacion: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  reunion: "bg-green-500/20 text-green-400 border-green-500/30",
  servicio: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  otro: "bg-secondary/20 text-secondary border-secondary/30",
};

const EVENT_TYPE_DOTS: Record<string, string> = {
  ensayo: "bg-blue-400",
  presentacion: "bg-purple-400",
  reunion: "bg-emerald-400",
  servicio: "bg-amber-400",
  otro: "bg-secondary",
};

const WEEK_DAYS = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];

const Eventos = () => {
  const { user } = useAuth();
  const { isAdmin } = useUserRole();
  const { activeGroup } = useGroup();
  const queryClient = useQueryClient();
  const [currentMonth, setCurrentMonth] = useState<Date>(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<string>("todos");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [deleteEventId, setDeleteEventId] = useState<string | null>(null);
  const [newEvent, setNewEvent] = useState({
    title: "",
    description: "",
    location: "",
    event_date: format(new Date(), "yyyy-MM-dd"),
    event_time: "19:00",
    event_type: "ensayo" as Event["event_type"],
  });

  const { data: events = [], isLoading: loading } = useQuery({
    queryKey: ['events', activeGroup?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select("*")
        .eq("group_id", activeGroup!.id)
        .order("event_date", { ascending: true });

      if (error) throw error;
      return data as Event[];
    },
    enabled: !!user && !!activeGroup,
  });

  useEffect(() => {
    if (user) {
      requestNotificationPermission();
    }
  }, [user]);

  const requestNotificationPermission = async () => {
    if ("Notification" in window && Notification.permission === "default") {
      await Notification.requestPermission();
    }
  };

  const createMutation = useMutation({
    mutationFn: async (eventData: any) => {
      const { data, error } = await supabase.from("events").insert(eventData).select('id').single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      toast.success("Evento creado", {
        description: "El evento se ha publicado para todo el grupo",
      });

      if (data) {
        const parsedDate = parseISO(newEvent.event_date);
        const eventDateStr = format(parsedDate, "d 'de' MMMM", { locale: es });
        notificationService.notifyEventReminder(newEvent.title, `${eventDateStr} a las ${newEvent.event_time}`, data.id);
      }

      setIsDialogOpen(false);
      resetNewEvent();
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
    onError: (error) => {
      console.error("Error creating event:", error);
      toast.error("Error al crear evento");
    }
  });

  const resetNewEvent = () => {
    setNewEvent({
      title: "",
      description: "",
      location: "",
      event_date: format(selectedDate || new Date(), "yyyy-MM-dd"),
      event_time: "19:00",
      event_type: "ensayo",
    });
  };

  const openCreateForDate = (date?: Date) => {
    setNewEvent((prev) => ({
      ...prev,
      event_date: format(date || selectedDate || new Date(), "yyyy-MM-dd"),
    }));
    setIsDialogOpen(true);
  };

  const handleCreateEvent = async () => {
    if (!user || !newEvent.title.trim()) {
      toast.error("El título es obligatorio");
      return;
    }

    const [hours, minutes] = newEvent.event_time.split(":");
    const finalDate = parseISO(newEvent.event_date);
    finalDate.setHours(parseInt(hours || "19", 10), parseInt(minutes || "0", 10), 0, 0);

    createMutation.mutate({
      title: newEvent.title.trim(),
      description: newEvent.description || null,
      location: newEvent.location || null,
      event_date: finalDate.toISOString(),
      event_type: newEvent.event_type,
      created_by: user.id,
      group_id: activeGroup?.id,
    });
  };

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("events").delete().eq("id", id);
      if (error) throw error;
      return id;
    },
    onSuccess: () => {
      toast.success("Evento eliminado");
      setDeleteEventId(null);
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
    onError: (error: any) => {
      toast.error(error.message || "Error al eliminar el evento");
    }
  });

  const filteredEvents = events.filter(event => {
    const matchesSearch = event.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                         event.description?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = filterType === "todos" || event.event_type === filterType;
    return matchesSearch && matchesType;
  });

  const today = startOfDay(new Date());
  const tomorrow = endOfDay(new Date());

  const todayEvents = filteredEvents.filter(e => {
    const date = parseISO(e.event_date);
    return isSameDay(date, today);
  });

  const upcomingEvents = filteredEvents.filter(e => {
    const date = parseISO(e.event_date);
    return isAfter(date, tomorrow);
  });

  const pastEvents = filteredEvents.filter(e => {
    const date = parseISO(e.event_date);
    return isBefore(date, today);
  }).reverse();

  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: gridStart, end: gridEnd });
  }, [currentMonth]);

  const selectedDayEvents = useMemo(() => {
    if (!selectedDate) return [];
    return filteredEvents.filter((e) => isSameDay(parseISO(e.event_date), selectedDate));
  }, [filteredEvents, selectedDate]);

  if (!user) return null;

  return (
    <div className="flex-1 min-h-screen pt-20 pb-24 px-3 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Compact Header + Search + New */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
              Eventos y Calendario
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Organización y ensayos del grupo
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-56">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/60" />
              <Input 
                placeholder="Buscar..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 bg-card/80 border-border/80 rounded-xl h-9 text-sm"
              />
            </div>
            
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button
                  variant="hero"
                  size="sm"
                  onClick={() => openCreateForDate(selectedDate)}
                  className="h-9 px-3.5 rounded-xl text-xs font-bold shrink-0"
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Nuevo
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[440px] rounded-2xl bg-card border-border shadow-2xl">
                <DialogHeader>
                  <DialogTitle className="text-lg font-extrabold">Nuevo Evento</DialogTitle>
                </DialogHeader>
                <div className="space-y-3.5 py-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-muted-foreground">Título</Label>
                    <Input 
                      value={newEvent.title}
                      onChange={(e) => setNewEvent({...newEvent, title: e.target.value})}
                      placeholder="Ej: Ensayo General" 
                      className="bg-muted/50 border-border rounded-xl h-10"
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-muted-foreground">Fecha</Label>
                      <Input 
                        type="date"
                        value={newEvent.event_date}
                        onChange={(e) => setNewEvent({...newEvent, event_date: e.target.value})}
                        className="bg-muted/50 border-border rounded-xl h-10"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-muted-foreground">Hora</Label>
                      <Input 
                        type="time"
                        value={newEvent.event_time}
                        onChange={(e) => setNewEvent({...newEvent, event_time: e.target.value})}
                        className="bg-muted/50 border-border rounded-xl h-10"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-muted-foreground">Tipo</Label>
                      <select
                        value={newEvent.event_type}
                        onChange={(e) => setNewEvent({ ...newEvent, event_type: e.target.value as Event["event_type"] })}
                        className="w-full h-10 px-3 rounded-xl border border-border bg-muted/50 text-sm"
                      >
                        {Object.entries(EVENT_TYPE_LABELS).map(([value, label]) => (
                          <option key={value} value={value} className="bg-card">{label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-muted-foreground">Ubicación</Label>
                      <Input 
                        value={newEvent.location}
                        onChange={(e) => setNewEvent({...newEvent, location: e.target.value})}
                        placeholder="Ej: Templo Central" 
                        className="bg-muted/50 border-border rounded-xl h-10"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-muted-foreground">Notas (opcional)</Label>
                    <Textarea
                      value={newEvent.description}
                      onChange={(e) => setNewEvent({...newEvent, description: e.target.value})}
                      placeholder="Detalles adicionales..."
                      className="bg-muted/50 border-border rounded-xl min-h-[70px]"
                    />
                  </div>
                </div>
                <DialogFooter className="gap-2">
                  <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="rounded-xl text-xs font-bold">Cancelar</Button>
                  <Button onClick={handleCreateEvent} disabled={createMutation.isPending} className="rounded-xl bg-secondary text-primary-foreground font-bold text-xs">
                    {createMutation.isPending ? "Guardando..." : "Publicar"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Single Horizontal Scrollable Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setFilterType("todos")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
              filterType === 'todos'
                ? 'bg-secondary text-primary-foreground shadow-sm'
                : 'bg-card/80 border border-border/70 text-muted-foreground hover:text-foreground'
            }`}
          >
            Todos
          </button>
          {Object.entries(EVENT_TYPE_LABELS).map(([val, label]) => (
            <button
              type="button"
              key={val}
              onClick={() => setFilterType(val)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                filterType === val
                  ? 'bg-secondary text-primary-foreground shadow-sm'
                  : 'bg-card/80 border border-border/70 text-muted-foreground hover:text-foreground'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${filterType === val ? 'bg-primary-foreground' : EVENT_TYPE_DOTS[val]}`} />
              {label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader />
            <p className="text-muted-foreground text-xs font-medium">Sincronizando calendario...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Responsive, Zero-Overflow Interactive Calendar (First on Mobile, Sticky Left on Desktop) */}
            <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
              <Card className="surface-glass p-4 rounded-2xl">
                {/* Calendar Month Navigation */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h2 className="text-sm font-extrabold capitalize text-foreground flex items-center gap-2">
                    <CalendarIcon className="w-4 h-4 text-secondary" />
                    {format(currentMonth, "MMMM yyyy", { locale: es })}
                  </h2>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        const now = new Date();
                        setCurrentMonth(now);
                        setSelectedDate(now);
                      }}
                      className="h-7 px-2 rounded-lg text-[11px] font-bold text-secondary hover:bg-secondary/10"
                    >
                      Hoy
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setCurrentMonth((m) => subMonths(m, 1))}
                      className="h-7 w-7 rounded-lg bg-muted/60 hover:bg-muted"
                      aria-label="Mes anterior"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
                      className="h-7 w-7 rounded-lg bg-muted/60 hover:bg-muted"
                      aria-label="Mes siguiente"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                {/* Weekday Headers (7 equal columns, zero overflow) */}
                <div className="grid grid-cols-7 gap-1 mb-1">
                  {WEEK_DAYS.map((day) => (
                    <div key={day} className="text-center text-[10px] font-bold uppercase text-muted-foreground py-1">
                      {day}
                    </div>
                  ))}
                </div>

                {/* Calendar Days Grid */}
                <div className="grid grid-cols-7 gap-1">
                  {calendarDays.map((day) => {
                    const inMonth = isSameMonth(day, currentMonth);
                    const isSelected = selectedDate ? isSameDay(day, selectedDate) : false;
                    const isDayToday = isSameDay(day, new Date());
                    const dayEvents = filteredEvents.filter((e) => isSameDay(parseISO(e.event_date), day));

                    return (
                      <button
                        key={day.toISOString()}
                        type="button"
                        onClick={() => setSelectedDate(isSelected ? undefined : day)}
                        className={`relative h-10 rounded-xl flex flex-col items-center justify-center transition-all text-xs font-semibold ${
                          isSelected
                            ? "bg-secondary text-primary-foreground font-extrabold shadow-sm"
                            : isDayToday
                              ? "bg-secondary/15 text-secondary border border-secondary/35 font-extrabold"
                              : inMonth
                                ? "text-foreground hover:bg-muted/70"
                                : "text-muted-foreground/35 hover:bg-muted/30"
                        }`}
                      >
                        <span className="leading-none">{format(day, "d")}</span>
                        {dayEvents.length > 0 && (
                          <div className="flex items-center gap-0.5 mt-1">
                            {dayEvents.slice(0, 3).map((ev) => (
                              <span
                                key={ev.id}
                                className={`w-1 h-1 rounded-full ${
                                  isSelected ? "bg-primary-foreground" : EVENT_TYPE_DOTS[ev.event_type] || "bg-secondary"
                                }`}
                              />
                            ))}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Selected Date Quick Bar */}
                {selectedDate && (
                  <div className="mt-3 pt-3 border-t border-border/70 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-foreground capitalize truncate">
                      {format(selectedDate, "EEE d 'de' MMM", { locale: es })} ({selectedDayEvents.length})
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openCreateForDate(selectedDate)}
                        className="h-7 px-2.5 rounded-lg bg-secondary/15 text-secondary hover:bg-secondary/25 text-[11px] font-bold"
                      >
                        + Agendar
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => setSelectedDate(undefined)}
                        className="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground"
                        title="Limpiar filtro de fecha"
                      >
                        <X className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            </div>

            {/* Events List Column */}
            <div className="lg:col-span-7 space-y-6">
              {selectedDate ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-bold uppercase tracking-widest text-secondary capitalize">
                      Eventos del {format(selectedDate, "d 'de' MMMM", { locale: es })}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSelectedDate(undefined)}
                      className="text-xs font-bold text-muted-foreground hover:text-foreground"
                    >
                      Ver todos
                    </button>
                  </div>

                  {selectedDayEvents.length === 0 ? (
                    <Card className="p-6 text-center bg-card/60 border-dashed border-border rounded-2xl space-y-3">
                      <p className="text-xs text-muted-foreground font-medium">
                        No hay actividades programadas para este día.
                      </p>
                      <Button
                        size="sm"
                        onClick={() => openCreateForDate(selectedDate)}
                        className="rounded-xl bg-secondary text-primary-foreground font-bold text-xs h-8"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1" />
                        Agendar este día
                      </Button>
                    </Card>
                  ) : (
                    <div className="grid gap-3">
                      {selectedDayEvents.map((event) => (
                        <EventCard
                          key={event.id}
                          event={event}
                          isAdmin={isAdmin}
                          currentUserId={user.id}
                          onDelete={() => setDeleteEventId(event.id)}
                          isToday={isSameDay(parseISO(event.event_date), new Date())}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* Today Section */}
                  {todayEvents.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse" />
                        <h2 className="text-xs font-bold uppercase tracking-widest text-secondary">Hoy</h2>
                      </div>
                      <div className="grid gap-3">
                        {todayEvents.map((event) => (
                          <EventCard key={event.id} event={event} isAdmin={isAdmin} currentUserId={user.id} onDelete={() => setDeleteEventId(event.id)} isToday />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Upcoming Section */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                        Próximas Actividades
                      </h2>
                      <span className="text-[11px] font-semibold text-muted-foreground">{upcomingEvents.length}</span>
                    </div>
                    
                    {upcomingEvents.length === 0 ? (
                      <Card className="p-6 text-center bg-card/60 border-dashed border-border rounded-2xl">
                        <p className="text-xs text-muted-foreground font-medium">
                          No hay eventos próximos programados. Toca un día en el calendario para agendar.
                        </p>
                      </Card>
                    ) : (
                      <div className="grid gap-3">
                        {upcomingEvents.map((event) => (
                          <EventCard key={event.id} event={event} isAdmin={isAdmin} currentUserId={user.id} onDelete={() => setDeleteEventId(event.id)} />
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Past Section */}
                  {pastEvents.length > 0 && (
                    <div className="space-y-3 pt-2">
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                        <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                          Historial Reciente
                        </h2>
                      </div>
                      <div className="grid gap-3">
                        {pastEvents.slice(0, 6).map((event) => (
                          <EventCard key={event.id} event={event} isAdmin={isAdmin} currentUserId={user.id} onDelete={() => setDeleteEventId(event.id)} isPast />
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <AlertDialog open={!!deleteEventId} onOpenChange={(open) => !open && setDeleteEventId(null)}>
        <AlertDialogContent className="rounded-3xl card-gradient border-destructive/20">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-black text-destructive">¿Eliminar evento?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground font-medium">
              Esta acción no se puede deshacer. Se notificará la cancelación a los miembros afectados si es necesario.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="pt-4">
            <AlertDialogCancel className="rounded-xl border-border font-bold">Mantener Evento</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => deleteEventId && deleteMutation.mutate(deleteEventId)}
              className="rounded-xl bg-destructive text-white font-black uppercase tracking-widest hover:bg-destructive/90"
            >
              Confirmar Eliminación
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

const EventCard = ({ event, isAdmin, currentUserId, onDelete, isToday, isPast }: { 
  event: Event, 
  isAdmin: boolean, 
  currentUserId: string, 
  onDelete: () => void,
  isToday?: boolean,
  isPast?: boolean
}) => {
  const date = parseISO(event.event_date);
  const typeColor = EVENT_TYPE_COLORS[event.event_type] || EVENT_TYPE_COLORS.otro;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`group relative overflow-hidden rounded-2xl transition-all duration-200 ${
        isToday 
          ? 'surface-glass border-secondary/40 ring-1 ring-secondary/20 p-5' 
          : isPast
            ? 'bg-muted/40 border border-border/60 p-4 opacity-55'
            : 'card-interactive p-4'
      }`}
    >
      <div className="flex items-center gap-4">
        {/* Date Box - Semantic Color */}
        <div className={`flex flex-col items-center justify-center min-w-[52px] h-[52px] rounded-xl border ${
          isToday 
            ? 'bg-secondary text-primary-foreground border-secondary' 
            : `${typeColor}`
        }`}>
          <span className="text-[9px] font-bold uppercase tracking-wider opacity-85 leading-none">{format(date, "MMM", { locale: es })}</span>
          <span className="text-lg font-extrabold tracking-tight leading-tight mt-0.5">{format(date, "d")}</span>
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-bold uppercase tracking-wider ${isToday ? 'text-secondary' : 'text-muted-foreground'}`}>
                  {EVENT_TYPE_LABELS[event.event_type]}
                </span>
                {isToday && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-secondary/15 text-secondary text-[9px] font-bold uppercase">
                    <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse" />
                    En curso
                  </span>
                )}
              </div>
              <h3 className="font-bold text-sm sm:text-base text-foreground tracking-tight truncate">
                {event.title}
              </h3>
            </div>
            {(event.created_by === currentUserId || isAdmin) && !isPast && (
              <Button
                variant="ghost"
                size="icon"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                className="text-muted-foreground/50 hover:text-destructive hover:bg-destructive/10 h-8 w-8 rounded-xl transition-all shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Clock className="w-3 h-3 text-secondary/80" />
              {format(date, "HH:mm")} hrs
            </div>
            {event.location && (
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground truncate">
                <MapPin className="w-3 h-3 text-secondary/80 shrink-0" />
                <span className="truncate">{event.location}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default Eventos;
