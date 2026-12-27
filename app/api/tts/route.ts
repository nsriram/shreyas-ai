import { NextRequest, NextResponse } from "next/server";

const SARVAM_TTS_ENDPOINT = "https://api.sarvam.ai/text-to-speech";

const SUPPORTED_TTS_LANGUAGES = new Set([
  "en-IN",
  "hi-IN",
  "bn-IN",
  "gu-IN",
  "kn-IN",
  "ml-IN",
  "mr-IN",
  "od-IN",
  "pa-IN",
  "ta-IN",
  "te-IN",
]);

function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/[*#_`~>]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 2400);
}

export async function POST(req: NextRequest) {
  try {
    const apiKey =
      req.headers.get("x-sarvam-key")?.trim() ||
      process.env.SARVAM_API_KEY?.trim() ||
      "";

    if (!apiKey || apiKey === "your_sarvam_api_subscription_key_here") {
      return NextResponse.json(
        {
          error:
            "Missing SARVAM_API_KEY. Configure `.env.local` via `npm run setup` or click the Key button in the header.",
        },
        { status: 500 }
      );
    }

    const { text, languageCode } = await req.json();
    const cleaned = cleanTextForSpeech(String(text || ""));

    if (!cleaned) {
      return NextResponse.json({ error: "Empty text for TTS." }, { status: 400 });
    }

    const targetLang = SUPPORTED_TTS_LANGUAGES.has(languageCode)
      ? languageCode
      : "en-IN";

    const res = await fetch(SARVAM_TTS_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": apiKey,
      },
      body: JSON.stringify({
        text: cleaned,
        language_code: targetLang,
        model: "bulbul:v4-flash",
        output_audio_codec: "mp3",
        pace: 1.05,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Bulbul v4-flash TTS error (${res.status}): ${errText}`);
    }

    const data = await res.json();
    const audioBase64 = data.audios?.[0];

    if (!audioBase64) {
      throw new Error("No audio returned from Bulbul.");
    }

    return NextResponse.json({
      audioBase64,
      mimeType: "audio/mpeg",
      languageCode: targetLang,
      model: "bulbul:v4-flash",
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Text-to-speech failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
