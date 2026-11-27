import { supabase } from "@/integrations/supabase/client";
import {
  RealSongMatch,
  searchRealSongs
} from "./lyricsApiService";

export type { RealSongMatch };
export { searchRealSongs };

export interface GeminiSongResult {
  found: boolean;
  message?: string;
  title: string;
  author: string;
  version?: string;
  album?: string;
  year?: string;
  category: 'alabanza' | 'adoracion' | 'especial' | 'otro';
  originalKey: string;
  requestedKey?: string;
  bpm?: string;
  lyrics: string;
  chords: string;
  chordsAvailable?: boolean;
  source?: string;
  sourceUrl?: string;
  youtubeUrl?: string;
  youtubeVideoId?: string;
  youtubeQuery?: string;
  notes?: string;
  confidence?: number;
}

export interface SearchSongParams {
  title: string;
  author?: string;
  youtubeUrl?: string;
  referenceUrl?: string;
  lyricsSnippet?: string;
  targetKey?: string;
  signal?: AbortSignal;
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

async function callAiAssistantEdgeFunction<T>(
  payload: Record<string, unknown>,
  signal?: AbortSignal
): Promise<T> {
  if (signal?.aborted) {
    throw new DOMException("Operación cancelada por el usuario.", "AbortError");
  }

  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error("Debes iniciar sesión para usar el asistente musical.");
  }

  const timeoutController = new AbortController();
  const timeoutId = setTimeout(() => timeoutController.abort(), 30000);

  const handleUserAbort = () => timeoutController.abort();
  if (signal) {
    signal.addEventListener("abort", handleUserAbort, { once: true });
  }

  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/ai-song-assistant`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${session.access_token}`,
      },
      signal: timeoutController.signal,
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const errorMsg = data?.error || `Error ${response.status} en el asistente musical.`;
      const err = new Error(errorMsg) as Error & { status?: number; quota?: unknown };
      err.status = response.status;
      err.quota = data?.quota;
      throw err;
    }

    return data as T;
  } catch (err: unknown) {
    if (signal?.aborted || (err instanceof DOMException && err.name === "AbortError")) {
      throw new DOMException("Operación cancelada.", "AbortError");
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
    if (signal) {
      signal.removeEventListener("abort", handleUserAbort);
    }
  }
}

/**
 * Estructura la letra real descargada de la API musical y le agrega acordes y etiquetas sin modificar el texto
 */
export async function structureRealSongWithChords({
  songMatch,
  targetKey,
  chordNotation = "anglo",
  youtubeUrlOverride,
  groupId,
  signal,
}: {
  songMatch: RealSongMatch;
  targetKey?: string;
  chordNotation?: "anglo" | "latin";
  youtubeUrlOverride?: string;
  groupId?: string;
  signal?: AbortSignal;
}): Promise<GeminiSongResult> {
  return callAiAssistantEdgeFunction<GeminiSongResult>(
    {
      action: "structure",
      songMatch,
      targetKey,
      chordNotation,
      youtubeUrlOverride,
      groupId,
    },
    signal
  );
}

/**
 * Limpia y formatea un texto/letra crudo desordenado con acordes pegado por el usuario
 */
export async function formatRawSongWithGemini(
  rawContent: string,
  targetKey?: string,
  signal?: AbortSignal,
  groupId?: string
): Promise<GeminiSongResult> {
  return callAiAssistantEdgeFunction<GeminiSongResult>(
    {
      action: "formatRaw",
      rawContent,
      targetKey,
      groupId,
    },
    signal
  );
}

/**
 * Agrega acordes oficiales y estructura en estrofas una canción existente
 */
export async function enhanceExistingSong({
  title,
  author,
  lyrics,
  targetKey,
  groupId,
  signal,
}: {
  title: string;
  author?: string;
  lyrics: string;
  targetKey?: string;
  groupId?: string;
  signal?: AbortSignal;
}): Promise<GeminiSongResult> {
  return callAiAssistantEdgeFunction<GeminiSongResult>(
    {
      action: "enhance",
      title,
      author,
      lyrics,
      targetKey,
      groupId,
    },
    signal
  );
}
