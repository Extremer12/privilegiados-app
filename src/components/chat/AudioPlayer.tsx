import { useState, useRef, useEffect } from "react";
import { Play, Pause } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AudioPlayerProps {
  src: string;
  isOwnMessage?: boolean;
}

const SPEED_STEPS = [1, 1.5, 2, 4] as const;

// Deterministic waveform bar heights for WhatsApp-style voice note UI
const WAVEFORM_BARS = [
  32, 54, 78, 46, 90, 65, 40, 84, 96, 58, 36, 72, 88, 50,
  42, 76, 94, 62, 38, 82, 68, 48, 86, 56, 34, 70, 52, 36,
];

export const AudioPlayer = ({ src, isOwnMessage }: AudioPlayerProps) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);

  const playbackRate = SPEED_STEPS[speedIndex];

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleLoadedMetadata = () => {
      if (audio.duration && audio.duration !== Infinity && !isNaN(audio.duration)) {
        setDuration(audio.duration);
      }
    };

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      if (audio.duration && audio.duration !== Infinity && !isNaN(audio.duration)) {
        setProgress((audio.currentTime / audio.duration) * 100);
      }
    };

    const handleDurationChange = () => {
      if (audio.duration && audio.duration !== Infinity && !isNaN(audio.duration)) {
        setDuration(audio.duration);
      }
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setProgress(0);
      setCurrentTime(0);
    };

    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("durationchange", handleDurationChange);
    audio.addEventListener("ended", handleEnded);

    return () => {
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("durationchange", handleDurationChange);
      audio.removeEventListener("ended", handleEnded);
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
    } else {
      audio.playbackRate = playbackRate;
      audio.play();
    }
    setIsPlaying(!isPlaying);
  };

  const cycleSpeed = () => {
    setSpeedIndex((prev) => (prev + 1) % SPEED_STEPS.length);
  };

  const formatTime = (seconds: number) => {
    if (seconds === Infinity) return "--:--";
    if (!seconds || isNaN(seconds)) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const handleWaveformClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    if (!audio || !duration || duration === Infinity) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    const percentage = x / rect.width;
    audio.currentTime = percentage * duration;
    setCurrentTime(audio.currentTime);
    setProgress(percentage * 100);
  };

  return (
    <div className="flex items-center gap-2.5 min-w-[230px] max-w-[290px] py-0.5">
      <audio ref={audioRef} src={src} preload="metadata" />

      {/* Play / Pause Button */}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={togglePlay}
        className={`h-9 w-9 rounded-full flex-shrink-0 transition-transform active:scale-95 ${
          isOwnMessage
            ? "bg-secondary text-primary-foreground hover:bg-secondary/90 shadow-sm"
            : "bg-secondary/15 text-secondary hover:bg-secondary/25"
        }`}
        aria-label={isPlaying ? "Pausar audio" : "Reproducir audio"}
      >
        {isPlaying ? (
          <Pause className="w-4 h-4 fill-current" />
        ) : (
          <Play className="w-4 h-4 fill-current ml-0.5" />
        )}
      </Button>

      {/* WhatsApp-style Waveform + Time */}
      <div className="flex-1 flex flex-col gap-1 min-w-0">
        <div
          className="flex items-center gap-[2px] h-7 cursor-pointer select-none"
          onClick={handleWaveformClick}
          role="slider"
          aria-label="Progreso del audio"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >
          {WAVEFORM_BARS.map((height, idx) => {
            const barProgress = ((idx + 0.5) / WAVEFORM_BARS.length) * 100;
            const isPlayed = barProgress <= progress;
            return (
              <div
                key={idx}
                className={`flex-1 rounded-full transition-colors duration-150 ${
                  isPlayed
                    ? "bg-secondary"
                    : "bg-muted-foreground/30"
                }`}
                style={{ height: `${height}%`, minHeight: "4px" }}
              />
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground tabular-nums leading-none">
          <span>{isPlaying || currentTime > 0 ? formatTime(currentTime) : formatTime(duration)}</span>
          {isPlaying && duration > 0 && duration !== Infinity && (
            <span className="opacity-70">{formatTime(duration)}</span>
          )}
        </div>
      </div>

      {/* Speed Pill (1x -> 1.5x -> 2x -> 4x) */}
      <button
        type="button"
        onClick={cycleSpeed}
        className={`px-2 py-1 rounded-full text-[10px] font-extrabold tabular-nums transition-all shrink-0 cursor-pointer border ${
          playbackRate > 1
            ? "bg-secondary text-primary-foreground border-secondary shadow-sm"
            : "bg-muted/80 hover:bg-muted text-foreground/80 border-border/70"
        }`}
        title="Cambiar velocidad de reproducción"
      >
        {playbackRate}x
      </button>
    </div>
  );
};
