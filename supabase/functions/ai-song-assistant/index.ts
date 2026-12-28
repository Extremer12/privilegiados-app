import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const FAST_MODELS = [
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-flash-latest",
];

const PRO_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-flash-latest",
];

const SONG_RESULT_SCHEMA = {
  type: "object",
  properties: {
    found: { type: "boolean", description: "Indica si la estructuración fue exitosa" },
    message: { type: "string", description: "Mensaje explicativo o advertencias" },
    title: { type: "string", description: "Título oficial de la canción" },
    author: { type: "string", description: "Artista o ministerio" },
    category: {
      type: "string",
      enum: ["alabanza", "adoracion", "especial", "otro"],
      description: "Categoría de la canción",
    },
    originalKey: { type: "string", description: "Tonalidad original de la canción (ej: G, D, C, Em)" },
    bpm: { type: "string", description: "Tempo o BPM estimado (ej: 70 BPM)" },
    lyrics: { type: "string", description: "Letra estructurada con [Verso 1], [Coro], [Puente], etc. SIN cambiar palabras" },
    chords: { type: "string", description: "Letra con acordes reales alineados en líneas superiores sobre cada sílaba" },
    chordsAvailable: { type: "boolean", description: "Indica si se colocaron acordes reales" },
    youtubeUrl: { type: "string", description: "URL directa de YouTube" },
    youtubeVideoId: { type: "string", description: "ID de 11 caracteres del video de YouTube" },
    notes: { type: "string", description: "Consejos de interpretación musical" },
  },
  required: ["found", "title", "author", "category", "lyrics", "chords"],
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function callGemini(
  prompt: string,
  systemInstruction: string,
  apiKey: string,
  models: string[] = FAST_MODELS,
) {
  let lastError = "No se pudo conectar con Gemini.";

  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 25000);

      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            response_mime_type: "application/json",
            response_schema: SONG_RESULT_SCHEMA,
            temperature: 0.0,
          },
        }),
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        lastError = errData?.error?.message || `HTTP ${response.status}`;
        console.warn(`Gemini model ${model} failed:`, lastError);
        continue;
      }

      const result = await response.json();
      const textOutput = result?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!textOutput) {
        lastError = "Gemini no devolvió contenido.";
        continue;
      }

      return JSON.parse(textOutput);
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Error inesperado en Gemini";
      console.warn(`Gemini fetch failed for ${model}:`, lastError);
    }
  }

  throw new Error(lastError);
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "No autorizado" }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const geminiApiKey = Deno.env.get("GEMINI_API_KEY");

    if (!geminiApiKey) {
      return jsonResponse({ error: "GEMINI_API_KEY no configurada en el servidor" }, 500);
    }

    const token = authHeader.replace("Bearer ", "").trim();
    const userClient = createClient(supabaseUrl, supabaseAnonKey);
    const { data: { user }, error: authError } = await userClient.auth.getUser(token);

    if (authError || !user) {
      return jsonResponse({ error: "Sesión inválida o expirada" }, 401);
    }

    const body = await req.json();
    const { action, groupId } = body;

    if (!groupId || typeof groupId !== "string") {
      return jsonResponse({ error: "Se requiere un grupo activo para usar el asistente de IA" }, 400);
    }

    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    // Enforce group membership & AI quota on the server
    const { data: membership } = await adminClient
      .from("group_members")
      .select("id")
      .eq("group_id", groupId)
      .eq("user_id", user.id)
      .eq("status", "approved")
      .maybeSingle();

    if (!membership) {
      return jsonResponse({ error: "No perteneces a este grupo" }, 403);
    }

    const { data: quotaResult, error: quotaError } = await adminClient.rpc(
      "check_and_increment_group_ai_usage",
      { p_group_id: groupId },
    );

    if (quotaError) {
      console.error("Quota RPC error:", quotaError);
      return jsonResponse({ error: "No se pudo verificar el cupo de IA" }, 500);
    }

    if (quotaResult && quotaResult.allowed === false) {
      return jsonResponse(
        {
          error: quotaResult.message || "Límite diario de IA alcanzado",
          quota: quotaResult,
        },
        429,
      );
    }

    if (action === "structure") {
      const { songMatch, targetKey, chordNotation = "anglo", youtubeUrlOverride } = body;
      if (!songMatch?.lyrics || !songMatch?.title) {
        return jsonResponse({ error: "Faltan datos de la canción" }, 400);
      }

      const finalYoutube = youtubeUrlOverride?.trim() || songMatch.sourceUrl?.trim() || "";
      const prompt = `Tienes la letra OFICIAL Y REAL obtenida de la base musical para la canción:
- Título: "${songMatch.title}"
- Artista: "${songMatch.author || ""}"
${songMatch.album ? `- Álbum: "${songMatch.album}"` : ""}

LETRA REAL PROPORCIONADA:
---
${songMatch.lyrics}
---

${targetKey && targetKey !== "Original" ? `- Tonalidad solicitada: Transportar todos los acordes a la tonalidad de ${targetKey}.` : "- Tonalidad: Usar la tonalidad original oficial."}
${chordNotation === "latin" ? "- Sistema de acordes: Escribir los acordes en NOTACIÓN EN ESPAÑOL (ej: Do, Rem, Mim, Fa#m, Sol, Lam, Si7, Sol/Si, Do/Mi)." : "- Sistema de acordes: Escribir los acordes en notación cifrada estándar (C, Dm, Em, F#m, G, Am, B7, G/B, C/E)."}

REGLAS DE ORO:
1. CONSERVA LA LETRA EXACTA: NO inventes estrofas, no sustituyas palabras ni modifiques el texto de la letra proporcionada.
2. ESTRUCTURA: Agrega etiquetas limpias [Intro], [Verso 1], [Verso 2], [Pre-Coro], [Coro], [Puente], [Final].
3. ACORDES: En el campo 'chords', coloca los acordes reales en la línea superior alineados exactamente sobre las sílabas donde se tocan.
4. Identifica la tonalidad original y tempo (BPM) aproximado.`;

      const systemInstruction =
        "Eres un formateador y transcriptor musical experto para cancioneros de alabanza cristiana. Tu trabajo es estructurar la letra dada y agregar los acordes reales sin alterar ninguna palabra del texto original. Puedes usar tanto cifrado inglés (C, D, Em) como cifrado en español (Do, Re, Mim, Lam) según se solicite.";

      const result = await callGemini(prompt, systemInstruction, geminiApiKey, FAST_MODELS);
      return jsonResponse({
        ...result,
        title: result.title || songMatch.title,
        author: result.author || songMatch.author,
        album: songMatch.album,
        source: songMatch.source,
        youtubeUrl: finalYoutube || result.youtubeUrl,
      });
    }

    if (action === "formatRaw") {
      const { rawContent, targetKey } = body;
      if (!rawContent || typeof rawContent !== "string" || !rawContent.trim()) {
        return jsonResponse({ error: "Texto de canción vacío" }, 400);
      }

      const prompt = `Analiza, formatea y organiza el siguiente texto de canción con acordes:

---
${rawContent.slice(0, 6000)}
---

${targetKey && targetKey !== "Original" ? `Transporta todos los acordes a la tonalidad de ${targetKey}.` : "Mantén la tonalidad original del texto."}

Estructura las secciones con etiquetas estándar [Intro], [Verso 1], [Coro], [Puente], etc. Corrige la alineación de acordes sobre las palabras y extrae título, autor y categoría apropiada. Si no es una canción válida, indica found: false.`;

      const result = await callGemini(
        prompt,
        "Eres un formateador y estructurador de acordes y partituras de canciones cristianas. No inventes versos que no estén en el texto proporcionado.",
        geminiApiKey,
        FAST_MODELS,
      );
      return jsonResponse(result);
    }

    if (action === "enhance") {
      const { title, author, lyrics, targetKey } = body;
      if (!lyrics || typeof lyrics !== "string" || !lyrics.trim()) {
        return jsonResponse({ error: "La letra es requerida" }, 400);
      }

      const prompt = `Tienes la siguiente canción cristiana que fue subida sin acordes o sin separación clara de estrofas:
- Título: "${title || "Canción"}"
${author ? `- Autor / Intérprete: "${author}"` : ""}
- Letra actual existente:
---
${lyrics.slice(0, 6000)}
---

${targetKey && targetKey !== "Original" ? `- Tonalidad solicitada: ${targetKey}.` : "- Usar la tonalidad original oficial."}

INSTRUCCIONES CLAVE:
1. MANTÉN EL TEXTO Y MENSAJE DE LA LETRA: No inventes letras nuevas ni cambies palabras. Conserva la letra existente.
2. ORGANIZA LA ESTRUCTURA: Separa y etiqueta con [Intro], [Verso 1], [Verso 2], [Pre-Coro], [Coro], [Puente], [Final].
3. AGREGA LOS ACORDES REALES: En el campo 'chords', coloca los acordes oficiales de cifraclub.com / lacuerda.net exactamente alineados sobre las sílabas donde se tocan.
4. Extrae la tonalidad original y tempo (BPM) estimado.`;

      const result = await callGemini(
        prompt,
        "Eres un transcriptor musical experto para cancioneros cristianos.",
        geminiApiKey,
        PRO_MODELS,
      );
      return jsonResponse(result);
    }

    return jsonResponse({ error: "Acción no soportada" }, 400);
  } catch (error) {
    console.error("ai-song-assistant error:", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Error interno del asistente" },
      500,
    );
  }
});
