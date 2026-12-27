import { NextRequest, NextResponse } from "next/server";

const SARVAM_STT_ENDPOINT = "https://api.sarvam.ai/speech-to-text";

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
                "Missing SARVAM_API_KEY. Configure `.env` / `.env.local` or click the API Token button in the header.",
          },
          { status: 500 }
      );
    }

    const incomingForm = await req.formData();
    const audioFile = incomingForm.get("file") as File | null;

    if (!audioFile || audioFile.size === 0) {
      return NextResponse.json(
          { error: "No audio clip received." },
          { status: 400 }
      );
    }

    const sarvamForm = new FormData();
    sarvamForm.append("file", audioFile, audioFile.name || "query.webm");
    sarvamForm.append("model", "saaras:v4");
    sarvamForm.append("mode", "codemix");
    sarvamForm.append(
        "keyterms",
        JSON.stringify(["Amazon", "Flipkart", "Ajio", "BigBasket", "rupees"])
    );

    const res = await fetch(SARVAM_STT_ENDPOINT, {
      method: "POST",
      headers: {
        "api-subscription-key": apiKey,
      },
      body: sarvamForm,
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Saaras v4 STT error (${res.status}): ${errText}`);
    }

    const data = await res.json();
    return NextResponse.json({
      transcript: data.transcript || "",
      languageCode: data.language_code || "en-IN",
      model: "saaras:v4",
    });
  } catch (error: unknown) {
    const message =
        error instanceof Error ? error.message : "Speech recognition failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}