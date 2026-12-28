import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useUserRole } from "@/hooks/useUserRole";
import { useGroup } from "@/hooks/useGroupContext";
import { supabase } from "@/integrations/supabase/client";
import { fetchSongById } from "@/services/songService";
import { 
  ArrowLeft, Edit, Trash2, Maximize2, ZoomIn, ZoomOut,
  Printer, Youtube, Star, Music, BadgeInfo, Share2, Sparkles,
  FileText, Languages, RotateCcw, Volume2, CheckCircle2, XCircle, Clock
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Loader } from "@/components/ui/loader";

import { toast } from "sonner";
import { PresentationMode } from "@/components/PresentationMode";
import { PrintPreviewMode } from "@/components/PrintPreviewMode";
import { SongComments } from "@/components/SongComments";
import { 
  transposeChords, 
  convertChordsNotation, 
  extractCleanLyrics, 
  isChordLine,
  CHORD_REGEX_ANGLO,
  CHORD_REGEX_LATIN,
  ChordNotation 
} from "@/utils/chordTransposer";
import { YouTubePlayer } from "@/components/YouTubePlayer";
import { vibrateLight } from "@/utils/haptics";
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

import type { Song } from "@/types";

const SongDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, loading: authLoading } = useAuth();
  const { isAdmin, isLeader, isModerator } = useUserRole();
  const { isGroupAdmin, isGroupLeader } = useGroup();
  const isAuthorized = isAdmin || isLeader || isModerator || isGroupAdmin || isGroupLeader;
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [showPresentation, setShowPresentation] = useState(false);
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  
  // Display & Notation Controls
  const [transposeSteps, setTransposeSteps] = useState(0);
  const [fontSize, setFontSize] = useState(16);
  const [viewMode, setViewMode] = useState<"chords" | "lyrics_only">("chords");
  const [chordNotation, setChordNotation] = useState<ChordNotation>("anglo");
  const [activeTab, setActiveTab] = useState<"lyrics" | "details" | "comments">("lyrics");

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/auth");
    }
  }, [user, authLoading, navigate]);

  const { data: song, isLoading: loading } = useQuery({
    queryKey: ['song', id],
    queryFn: () => fetchSongById(id!),
    enabled: !!id && !!user,
  });

  useEffect(() => {
    if (song) {
      setIsOwner(song.created_by === user?.id);
    }
  }, [song, user?.id]);

  // Favorite status query
  const { data: favoriteData, refetch: refetchFavorite } = useQuery({
    queryKey: ['favorite', id, user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("favorite_songs")
        .select("id")
        .eq("song_id", id)
        .eq("user_id", user?.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!id && !!user,
  });

  const { data: stats } = useQuery({
    queryKey: ['song_stats', id],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('setlist_songs')
        .select('*', { count: 'exact', head: true })
        .eq('song_id', id);
      if (error) throw error;
      return count || 0;
    },
    enabled: !!id && !!user,
  });

  const isFavorite = !!favoriteData;

  const toggleFavoriteMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("No autenticado");
      
      if (isFavorite) {
        const { error } = await supabase
          .from("favorite_songs")
          .delete()
          .eq("song_id", id)
          .eq("user_id", user.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("favorite_songs")
          .insert({
            song_id: id,
            user_id: user.id
          });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      vibrateLight();
      refetchFavorite();
      queryClient.invalidateQueries({ queryKey: ['favorite_songs', user?.id] });
      toast.success(isFavorite ? "Eliminada de favoritos" : "Guardada en favoritos");
    },
    onError: (error: any) => {
      toast.error("Error", {
        description: error.message,
      });
    }
  });

  const handleShare = async () => {
    vibrateLight();
    const shareData = {
      title: song?.title || "Canción",
      text: `Mira la canción "${song?.title}" en Privilegiados App`,
      url: window.location.href,
    };

    if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
      } catch (err: any) {
        if (err.name !== "AbortError") {
          navigator.clipboard.writeText(window.location.href);
          toast.success("Enlace copiado al portapapeles");
        }
      }
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Enlace copiado al portapapeles");
    }
  };

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("songs")
        .delete()
        .eq("id", id);
      if (error) throw error;
      return true;
    },
    onSuccess: () => {
      toast.success("Canción eliminada");
      queryClient.invalidateQueries({ queryKey: ['songs'] });
      navigate("/canciones");
    },
    onError: (error: any) => {
      toast.error("Error", {
        description: error.message,
      });
    }
  });

  const approveMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("songs")
        .update({ status: "approved" })
        .eq("id", id!);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Canción aprobada y publicada en el cancionero");
      queryClient.invalidateQueries({ queryKey: ["song", id] });
      queryClient.invalidateQueries({ queryKey: ["songs"] });
    },
    onError: (error: any) => {
      toast.error("No se pudo aprobar la canción", { description: error.message });
    },
  });

  // Calculate transposed and converted content
  const rawContent = song?.chords || song?.lyrics || "";
  const transposedChords = rawContent ? transposeChords(rawContent, transposeSteps) : "";

  // Safe JSX Content Renderer (prevents XSS — no dangerouslySetInnerHTML)
  const renderHighlightedChords = (line: string, notation: ChordNotation) => {
    const regex = notation === "latin" ? CHORD_REGEX_LATIN : CHORD_REGEX_ANGLO;
    const globalRegex = new RegExp(regex.source, regex.flags);
    const parts: (string | JSX.Element)[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = globalRegex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        parts.push(line.slice(lastIndex, match.index));
      }
      parts.push(
        <span key={match.index} className="text-secondary font-black font-mono tracking-wider">
          {match[1]}
        </span>
      );
      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < line.length) {
      parts.push(line.slice(lastIndex));
    }

    return parts.length > 0 ? parts : line;
  };

  const renderSongContent = (rawText: string | null) => {
    if (!rawText) return null;

    let textToRender = rawText;

    if (viewMode === "lyrics_only") {
      textToRender = extractCleanLyrics(rawText);
    } else if (chordNotation === "latin") {
      textToRender = convertChordsNotation(rawText, "latin");
    }

    const lines = textToRender.split("\n");
    return lines.map((line, index) => {
      const trimmed = line.trim();
      if (trimmed.length === 0) {
        return <div key={index} className="h-3 sm:h-4" />;
      }

      // Section tag like [Verso 1], [Coro], [Puente], etc.
      if (/^\[.*\]$/.test(trimmed)) {
        return (
          <div key={index} className="mt-4 mb-2">
            <span className="inline-block px-3 py-1 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-300 border border-purple-500/20 text-xs font-black uppercase tracking-wider font-sans select-none">
              {trimmed}
            </span>
          </div>
        );
      }

      if (viewMode === "chords" && isChordLine(line)) {
        return (
          <div
            key={index}
            className="font-mono text-secondary font-bold leading-normal whitespace-pre select-text min-h-[1.25em]"
          >
            {renderHighlightedChords(line, chordNotation)}
          </div>
        );
      }

      return (
        <div key={index} className="text-foreground font-sans leading-relaxed py-0.5 select-text break-words">
          {line}
        </div>
      );
    });
  };

  const increaseFontSize = () => setFontSize((prev) => Math.min(prev + 2, 32));
  const decreaseFontSize = () => setFontSize((prev) => Math.max(prev - 2, 12));

  if (loading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader />
      </div>
    );
  }
 
  if (!song) {
    return (
      <main className="flex-1 pt-24 pb-20 px-4 w-full bg-background transition-colors duration-300">
        <div className="max-w-4xl mx-auto text-center py-20">
          <BadgeInfo className="w-16 h-16 mx-auto mb-4 text-muted-foreground/40" />
          <h2 className="text-2xl font-bold text-foreground">Canción no encontrada</h2>
          <Button onClick={() => navigate("/canciones")} className="mt-4 bg-secondary text-primary-foreground hover:bg-secondary/90 rounded-xl h-12">
            Volver a Canciones
          </Button>
        </div>
      </main>
    );
  }

  const categoryConfig: Record<string, { label: string }> = {
    alabanza: { label: "Alabanza" },
    adoracion: { label: "Adoración" },
    especial: { label: "Especial" },
    otro: { label: "Otro" }
  };

  return (
    <>
      <main className="flex-1 pt-24 pb-28 px-4 safe-top safe-bottom w-full bg-background transition-colors duration-300">
        <div className="max-w-4xl mx-auto space-y-6">
          <Button variant="ghost" onClick={() => navigate("/canciones")} className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-4 h-4 mr-2" /> Volver
          </Button>

          {/* Minimal, Full-Width Song Header */}
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4 pb-2"
          >
            {/* Top Row: Subtle Badges + Compact Icon Actions */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Badge className="bg-secondary/15 text-secondary border-0 rounded-lg px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                  {categoryConfig[song.category]?.label || "Otro"}
                </Badge>
                {song.key && (
                  <Badge className="bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 border-0 rounded-lg px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                    Tono {song.key}
                  </Badge>
                )}
                {song.bpm && (
                  <Badge variant="outline" className="text-[10px] font-semibold text-muted-foreground border-border/70 rounded-lg px-2 py-0.5">
                    {song.bpm} BPM
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-shrink-0">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => toggleFavoriteMutation.mutate()}
                  className={`h-8 w-8 rounded-xl ${
                    isFavorite 
                      ? "bg-amber-500/15 text-amber-500" 
                      : "bg-muted/60 text-muted-foreground hover:text-foreground"
                  }`}
                  title={isFavorite ? "Quitar de favoritos" : "Agregar a favoritos"}
                >
                  <Star className={`w-4 h-4 ${isFavorite ? "fill-amber-500 text-amber-500" : ""}`} />
                </Button>

                {isAuthorized && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => navigate(`/canciones/${song.id}/editar`)}
                      className="h-8 w-8 rounded-xl bg-muted/60 hover:bg-secondary/15 text-muted-foreground hover:text-secondary"
                      title="Editar canción"
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        vibrateLight();
                        setShowDeleteDialog(true);
                      }}
                      className="h-8 w-8 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500"
                      title="Eliminar canción"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* Full-Width Title & Author (never truncated) */}
            <div className="space-y-1">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground leading-snug break-words">
                {song.title}
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground font-medium">
                {song.author || "Autor Desconocido"}
              </p>
            </div>

            {/* Clean Symmetric Action Strip */}
            <div className={`grid gap-2 ${song.lyrics ? "grid-cols-3" : "grid-cols-2"}`}>
              {song.lyrics && (
                <Button
                  onClick={() => setShowPresentation(true)}
                  size="sm"
                  className="h-9 rounded-xl bg-secondary text-primary-foreground font-bold text-xs px-2.5 shadow-sm"
                >
                  <Maximize2 className="w-3.5 h-3.5 mr-1.5 shrink-0" />
                  <span>Presentar</span>
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="h-9 rounded-xl bg-card/80 border border-border/70 hover:bg-muted font-semibold text-xs px-2.5"
                onClick={() => setShowPrintPreview(true)}
              >
                <Printer className="w-3.5 h-3.5 mr-1.5 text-muted-foreground shrink-0" />
                <span>Imprimir</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-9 rounded-xl bg-card/80 border border-border/70 hover:bg-muted font-semibold text-xs px-2.5"
                onClick={handleShare}
              >
                <Share2 className="w-3.5 h-3.5 mr-1.5 text-muted-foreground shrink-0" />
                <span>Compartir</span>
              </Button>
            </div>
          </motion.div>

          {/* Pending Suggestion Approval Banner */}
          {song.status === "pending" && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-bold text-foreground">
                    Sugerencia pendiente de aprobación
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {isAuthorized
                      ? "Revisa la letra y acordes antes de aprobarla para todo el grupo."
                      : "Esta canción fue enviada como sugerencia y está esperando revisión de un líder."}
                  </p>
                </div>
              </div>
              {isAuthorized && (
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    onClick={() => approveMutation.mutate()}
                    disabled={approveMutation.isPending || deleteMutation.isPending}
                    className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs h-10 px-4 gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {approveMutation.isPending ? "Aprobando..." : "Aprobar"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setShowDeleteDialog(true)}
                    disabled={approveMutation.isPending || deleteMutation.isPending}
                    className="rounded-xl border-red-500/30 text-red-500 hover:bg-red-500/10 font-bold text-xs h-10 px-4 gap-1.5"
                  >
                    <XCircle className="w-4 h-4" />
                    Rechazar
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Assistant Harmonize Banner if missing chords */}
          {(!song.chords || song.chords.trim() === "" || song.chords.trim() === song.lyrics?.trim()) && isAuthorized && (
            <div className="p-4 rounded-2xl bg-primary/10 border border-primary/20 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-bold text-foreground">
                    Esta canción aún no tiene acordes
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Puedes estructurar estrofas y agregar acordes alineados con el asistente musical.
                  </p>
                </div>
              </div>
              <Button
                onClick={() => navigate(`/canciones/${song.id}/editar`)}
                className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs sm:text-sm h-10 px-4 shrink-0 gap-1.5 shadow-sm"
              >
                <Sparkles className="w-4 h-4" />
                Armonizar con IA
              </Button>
            </div>
          )}

          {/* Tabs Selector */}
          <div className="flex border-b border-border">
            <button
              onClick={() => setActiveTab("lyrics")}
              className={`flex-1 py-3 text-sm font-bold border-b-2 transition-colors ${
                activeTab === "lyrics"
                  ? "border-secondary text-secondary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              Letra y Acordes
            </button>
            <button
              onClick={() => setActiveTab("details")}
              className={`flex-1 py-3 text-sm font-bold border-b-2 transition-colors ${
                activeTab === "details"
                  ? "border-secondary text-secondary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              Multimedia
            </button>
            <button
              onClick={() => setActiveTab("comments")}
              className={`flex-1 py-3 text-sm font-bold border-b-2 transition-colors ${
                activeTab === "comments"
                  ? "border-secondary text-secondary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              Comentarios
            </button>
          </div>
 
          {activeTab === "lyrics" && (
            <div className="flex flex-col gap-5 w-full">
              {/* YouTube Player — Prominent */}
              {song.youtube_url && (
                <div className="w-full rounded-2xl overflow-hidden border border-border shadow-lg">
                  <YouTubePlayer url={song.youtube_url} />
                </div>
              )}

              {/* Minimal Controls Toolbar */}
              <div className="surface-glass rounded-2xl p-2.5 sm:p-3 space-y-2">
                {/* Row 1: View Mode + Compact Notation Toggle */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center p-0.5 bg-muted/60 rounded-xl border border-border/60 flex-1 sm:flex-initial">
                    <button
                      onClick={() => setViewMode("chords")}
                      className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        viewMode === "chords"
                          ? "bg-secondary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Con Acordes
                    </button>
                    <button
                      onClick={() => setViewMode("lyrics_only")}
                      className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        viewMode === "lyrics_only"
                          ? "bg-secondary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Solo Letra
                    </button>
                  </div>

                  {viewMode === "chords" && (
                    <div className="flex items-center p-0.5 bg-muted/60 rounded-xl border border-border/60 shrink-0">
                      <button
                        onClick={() => setChordNotation("anglo")}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                          chordNotation === "anglo"
                            ? "bg-card text-secondary shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                        title="C, D, Em, G, Am..."
                      >
                        C D E
                      </button>
                      <button
                        onClick={() => setChordNotation("latin")}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                          chordNotation === "latin"
                            ? "bg-card text-secondary shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                        title="Do, Re, Mim, Sol, Lam..."
                      >
                        Do Re Mi
                      </button>
                    </div>
                  )}
                </div>

                {/* Row 2: Symmetric Transpose & Font Size */}
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/50">
                  {viewMode === "chords" ? (
                    <div className="flex items-center gap-1 bg-muted/50 border border-border/60 rounded-xl p-0.5">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setTransposeSteps(prev => prev - 1)}
                        className="h-7 w-7 rounded-lg p-0 font-bold text-xs hover:bg-card"
                        title="Bajar medio tono"
                      >
                        -1
                      </Button>
                      <span className="text-xs font-bold min-w-[2.25rem] text-center text-foreground">
                        {transposeSteps > 0 ? `+${transposeSteps}` : transposeSteps}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setTransposeSteps(prev => prev + 1)}
                        className="h-7 w-7 rounded-lg p-0 font-bold text-xs hover:bg-card"
                        title="Subir medio tono"
                      >
                        +1
                      </Button>
                      {transposeSteps !== 0 && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setTransposeSteps(0)}
                          className="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground"
                          title="Restablecer tono"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </Button>
                      )}
                    </div>
                  ) : (
                    <span className="text-[11px] font-medium text-muted-foreground pl-1">
                      Vista de lectura
                    </span>
                  )}

                  <div className="flex items-center gap-1 bg-muted/50 border border-border/60 rounded-xl p-0.5 ml-auto">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={decreaseFontSize}
                      className="h-7 w-7 rounded-lg hover:bg-card text-muted-foreground hover:text-foreground"
                      title="Reducir letra"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </Button>
                    <span className="text-xs font-bold text-foreground min-w-[2.5rem] text-center">{fontSize}px</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={increaseFontSize}
                      className="h-7 w-7 rounded-lg hover:bg-card text-muted-foreground hover:text-foreground"
                      title="Aumentar letra"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </div>

              {/* Main Lyrics / Chords Display Container (Guaranteed no overflow clipping) */}
              <div className="bg-card/70 border border-border p-5 sm:p-7 rounded-3xl w-full overflow-x-auto shadow-sm transition-all select-text scrollbar-thin">
                <div
                  className="select-text text-foreground w-full font-mono transition-all"
                  style={{ fontSize: `${fontSize}px` }}
                >
                  {renderSongContent(transposedChords || song.lyrics)}
                </div>
              </div>
            </div>
          )}

          {activeTab === "details" && (
            <div className="space-y-6">
              {song.youtube_url && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                    <Youtube className="w-4.5 h-4.5 text-red-500" /> Video Guía
                  </h3>
                  <div className="w-full rounded-2xl overflow-hidden border border-border shadow-lg">
                    <YouTubePlayer url={song.youtube_url} />
                  </div>
                </div>
              )}
              {song.audio_url && (
                <div className="p-5 bg-muted/50 border border-border rounded-2xl space-y-3">
                  <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">Audio</h3>
                  <audio controls className="w-full"><source src={song.audio_url} /></audio>
                </div>
              )}
            </div>
          )}

          {activeTab === "comments" && (
            <div><SongComments songId={song.id} /></div>
          )}
        </div>
      </main>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent className="bg-card border border-border rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-foreground">¿Estás seguro de eliminar esta canción?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">Esta acción no se puede deshacer.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-muted text-foreground border-border rounded-xl">Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteMutation.mutate()} className="bg-red-500 text-white rounded-xl">Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {showPresentation && (
        <PresentationMode 
          lyrics={viewMode === "lyrics_only" ? extractCleanLyrics(transposedChords || song.lyrics || "") : (transposedChords || song.lyrics || "")} 
          title={song.title} 
          onClose={() => setShowPresentation(false)} 
        />
      )}

      {showPrintPreview && (
        <PrintPreviewMode
          title={song.title}
          author={song.author}
          category={song.category}
          content={viewMode === "lyrics_only" ? extractCleanLyrics(transposedChords || song.lyrics || "") : (transposedChords || song.lyrics || "")}
          onClose={() => setShowPrintPreview(false)}
        />
      )}
    </>
  );
};

export default SongDetail;
