import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, Music, FileText, Guitar, MonitorPlay, ZoomIn, ZoomOut, RotateCcw, Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useState, useEffect, memo } from "react";
import {
  transposeChords,
  convertChordsNotation,
  extractCleanLyrics,
  isChordLine,
  ChordNotation,
} from "@/utils/chordTransposer";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import type { SetlistSong } from "@/types";

interface LyricsDisplayProps {
  currentSong: SetlistSong | null;
  currentPosition: number;
  totalSongs: number;
  isCreator?: boolean;
  canControl?: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onPresentationMode?: () => void;
  nextSong?: SetlistSong;
}

export const LyricsDisplay = memo(({
  currentSong,
  currentPosition,
  totalSongs,
  isCreator,
  canControl = true,
  onPrevious,
  onNext,
  onPresentationMode,
  nextSong,
}: LyricsDisplayProps) => {
  const [viewMode, setViewMode] = useState<"lyrics" | "chords">("lyrics");
  const [transposeSteps, setTransposeSteps] = useState(0);
  const [chordNotation, setChordNotation] = useState<ChordNotation>("anglo");
  const [fontSize, setFontSize] = useState(20);
  const hasControl = canControl || isCreator;

  useEffect(() => {
    setTransposeSteps(0);
  }, [currentSong?.songs?.id]);

  if (!currentSong) {
    return (
      <div className="flex items-center justify-center h-[70vh]">
        <div className="text-center text-muted-foreground">
          <Music className="w-16 h-16 mx-auto mb-4 opacity-50" />
          <p>No hay canciones en este repertorio</p>
        </div>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <motion.div
        layout
        className="relative h-full flex flex-col rounded-3xl overflow-hidden"
        style={{
          background: "linear-gradient(145deg, hsl(217 33% 12%) 0%, hsl(222 47% 6%) 100%)",
          border: "1px solid hsl(217 33% 20% / 0.5)",
          boxShadow: "0 25px 50px -12px hsl(222 47% 5% / 0.6), inset 0 1px 0 hsl(217 33% 30% / 0.2)",
        }}
      >
        {/* Song header */}
        <div className="relative p-6 pb-4 border-b border-border/30">
          {/* Background glow */}
          <div 
            className="absolute inset-0 opacity-30 pointer-events-none"
            style={{
              background: "radial-gradient(ellipse at top, hsl(48 100% 50% / 0.1) 0%, transparent 70%)",
            }}
          />

          <div className="relative z-10">
            {/* Progress indicator */}
            <div className="flex items-center justify-between mb-4">
              <motion.div
                key={currentPosition}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full"
                style={{
                  background: "linear-gradient(135deg, hsl(48 100% 50% / 0.2) 0%, hsl(48 100% 50% / 0.1) 100%)",
                  border: "1px solid hsl(48 100% 50% / 0.3)",
                }}
              >
                <span className="text-2xl font-bold text-secondary">
                  {currentPosition + 1}
                </span>
                <span className="text-sm text-muted-foreground">/</span>
                <span className="text-sm text-muted-foreground">{totalSongs}</span>
              </motion.div>

              {/* View mode toggle */}
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-background/30 justify-end">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setViewMode("lyrics")}
                      className={`h-8 px-3 ${
                        viewMode === "lyrics" 
                          ? "bg-secondary/20 text-secondary" 
                          : "text-muted-foreground"
                      }`}
                    >
                      <FileText className="w-4 h-4 mr-1" />
                      Letra
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Ver letra</TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setViewMode("chords")}
                      className={`h-8 px-3 ${
                        viewMode === "chords" 
                          ? "bg-secondary/20 text-secondary" 
                          : "text-muted-foreground"
                      }`}
                    >
                      <Guitar className="w-4 h-4 mr-1" />
                      Acordes
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Ver acordes</TooltipContent>
                </Tooltip>

                {onPresentationMode && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={onPresentationMode}
                        className="h-8 px-3 text-muted-foreground hover:text-foreground hover:bg-white/10"
                      >
                        <MonitorPlay className="w-4 h-4 mr-1" />
                        Presentación
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Modo presentación (letras gigantes)</TooltipContent>
                  </Tooltip>
                )}
              </div>
            </div>

            {/* Song title */}
            <AnimatePresence mode="wait">
              <motion.div
                key={currentSong.songs.id}
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -20, opacity: 0 }}
                transition={{ duration: 0.3 }}
              >
                <h1 className="text-3xl md:text-5xl font-bold text-foreground mb-3">
                  {currentSong.songs.title}
                </h1>

                {/* Section badge and notes */}
                <div className="flex flex-wrap items-center gap-3">
                  {currentSong.section && (
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-secondary/20 text-secondary">
                      {currentSong.section}
                    </span>
                  )}
                  {currentSong.notes && (
                    <span className="text-sm text-muted-foreground italic">
                      "{currentSong.notes}"
                    </span>
                  )}
                  {currentSong.special_instructions && (
                    <span className="px-3 py-1 rounded-full text-xs bg-purple-500/20 text-purple-400">
                      🎵 {currentSong.special_instructions}
                    </span>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Local Musician Controls: Transpose, Notation & Font Size */}
            <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
              {viewMode === "chords" ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setTransposeSteps((p) => p - 1)}
                    className="h-7 px-2 text-xs font-bold rounded-lg bg-white/5 border-white/10"
                    aria-label="Bajar medio tono"
                  >
                    -1
                  </Button>
                  <span className="text-xs font-mono font-bold px-2 text-secondary min-w-[2.2rem] text-center">
                    {transposeSteps > 0 ? `+${transposeSteps}` : transposeSteps}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setTransposeSteps((p) => p + 1)}
                    className="h-7 px-2 text-xs font-bold rounded-lg bg-white/5 border-white/10"
                    aria-label="Subir medio tono"
                  >
                    +1
                  </Button>
                  {transposeSteps !== 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setTransposeSteps(0)}
                      className="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground"
                      title="Restablecer tono"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setChordNotation((p) => (p === "anglo" ? "latin" : "anglo"))}
                    className="h-7 px-2.5 text-[11px] font-bold rounded-lg bg-white/5 border-white/10 gap-1 ml-1"
                    title="Cambiar cifrado Inglés/Español"
                  >
                    <Languages className="w-3.5 h-3.5 text-secondary" />
                    {chordNotation === "anglo" ? "C, D, Em" : "Do, Re, Mim"}
                  </Button>
                </div>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-lg p-0.5 ml-auto">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setFontSize((p) => Math.max(14, p - 2))}
                  className="h-7 w-7 rounded-md text-muted-foreground hover:text-foreground"
                  aria-label="Reducir tamaño"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </Button>
                <span className="text-[11px] font-mono font-bold px-1.5 text-foreground">
                  {fontSize}px
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setFontSize((p) => Math.min(36, p + 2))}
                  className="h-7 w-7 rounded-md text-muted-foreground hover:text-foreground"
                  aria-label="Aumentar tamaño"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Lyrics/Chords content */}
        <ScrollArea className="flex-1 p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${currentSong.songs.id}-${viewMode}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="min-h-full"
            >
              {viewMode === "lyrics" ? (
                <div
                  className="text-foreground leading-relaxed whitespace-pre-wrap font-medium"
                  style={{ fontSize: `${fontSize}px` }}
                >
                  {currentSong.songs.lyrics ? (
                    extractCleanLyrics(currentSong.songs.lyrics)
                  ) : (
                    <span className="text-muted-foreground italic">
                      No hay letra disponible para esta canción
                    </span>
                  )}
                </div>
              ) : (
                <div
                  className="text-foreground leading-relaxed font-mono overflow-x-auto"
                  style={{ fontSize: `${Math.max(12, fontSize - 2)}px` }}
                >
                  {currentSong.songs.chords ? (
                    (() => {
                      const transposed = transposeChords(currentSong.songs.chords, transposeSteps);
                      const converted =
                        chordNotation === "latin"
                          ? convertChordsNotation(transposed, "latin")
                          : transposed;
                      return converted.split("\n").map((line, idx) => {
                        const trimmed = line.trim();
                        if (!trimmed) return <div key={idx} className="h-3" />;
                        if (/^\[.*\]$/.test(trimmed)) {
                          return (
                            <div key={idx} className="mt-3 mb-1">
                              <span className="inline-block px-2.5 py-0.5 rounded-lg bg-purple-500/20 text-purple-300 text-xs font-sans font-black uppercase tracking-wider">
                                {trimmed}
                              </span>
                            </div>
                          );
                        }
                        if (isChordLine(line)) {
                          return (
                            <div key={idx} className="text-secondary font-black whitespace-pre">
                              {line}
                            </div>
                          );
                        }
                        return (
                          <div key={idx} className="text-foreground font-sans whitespace-pre-wrap">
                            {line}
                          </div>
                        );
                      });
                    })()
                  ) : (
                    <span className="text-muted-foreground italic">
                      No hay acordes disponibles para esta canción
                    </span>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </ScrollArea>

        {/* Navigation controls */}
        {hasControl && (
          <div className="p-6 border-t border-border/30">
            <div className="flex items-center justify-center gap-4">
              <Tooltip>
                <TooltipTrigger asChild>
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Button
                      variant="outline"
                      size="lg"
                      onClick={onPrevious}
                      disabled={currentPosition === 0}
                      className="h-14 px-6 text-lg rounded-xl border-2"
                    >
                      <ChevronLeft className="w-6 h-6 mr-2" />
                      Anterior
                    </Button>
                  </motion.div>
                </TooltipTrigger>
                <TooltipContent>Ir a la canción anterior</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Button
                      size="lg"
                      onClick={onNext}
                      disabled={currentPosition >= totalSongs - 1}
                      className="h-14 px-8 text-lg rounded-xl font-bold flex flex-col justify-center items-center py-2"
                      style={{
                        background: currentPosition >= totalSongs - 1
                          ? undefined
                          : "linear-gradient(135deg, hsl(48 100% 50%) 0%, hsl(45 100% 55%) 100%)",
                        color: currentPosition >= totalSongs - 1 ? undefined : "hsl(222 47% 7%)",
                      }}
                    >
                      <div className="flex items-center">
                        Siguiente
                        <ChevronRight className="w-6 h-6 ml-2" />
                      </div>
                      {nextSong && (
                        <span className="text-[10px] font-medium opacity-80 mt-0.5 truncate max-w-[200px]">
                          {nextSong.songs.title}
                        </span>
                      )}
                    </Button>
                  </motion.div>
                </TooltipTrigger>
                <TooltipContent>Ir a la siguiente canción</TooltipContent>
              </Tooltip>
            </div>
          </div>
        )}
      </motion.div>
    </TooltipProvider>
  );
});

