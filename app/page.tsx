"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Send,
  Sparkles,
  ShoppingBag,
  TrendingDown,
  ExternalLink,
  Star,
  CheckCircle2,
  Loader2,
  Mic,
  Square,
  Volume2,
  KeyRound,
  X,
} from "lucide-react";

interface VendorOffer {
  id: string;
  vendor: "Amazon" | "Flipkart" | "Ajio" | "BigBasket" | string;
  title: string;
  priceInr: number;
  mrpInr?: number;
  unitNote?: string;
  rating?: number;
  deliveryNote: string;
  url: string;
  imageUrl?: string;
  isLowest?: boolean;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  languageCode?: string;
  viaVoice?: boolean;
}

const DEMO_PROMPTS = [
  "I want to buy running shoes",
  "Compare 5kg India Gate Basmati Rice prices",
  "Looking for ANC wireless earbuds under ₹3,000",
];

function getFallbackProductIcon(category: string | null, vendor: string): string {
  const key = `${category ?? ""} ${vendor}`.toLowerCase();
  let glyph = "🛍️";
  if (key.includes("fashion") || key.includes("ajio") || key.includes("myntra")) {
    glyph = "👟";
  } else if (
      key.includes("grocer") ||
      key.includes("bigbasket") ||
      key.includes("jiomart")
  ) {
    glyph = "🌾";
  } else if (
      key.includes("electron") ||
      key.includes("croma") ||
      key.includes("boat")
  ) {
    glyph = "🎧";
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="16" fill="#0f172a"/><text x="50%" y="56%" dominant-baseline="middle" text-anchor="middle" font-size="40">${glyph}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function ProductIcon({
                       offer,
                       category,
                     }: {
  offer: VendorOffer;
  category: string | null;
}) {
  const fallback = getFallbackProductIcon(category, offer.vendor);
  const [src, setSrc] = useState<string>(offer.imageUrl || fallback);

  useEffect(() => {
    setSrc(offer.imageUrl || fallback);
  }, [offer.imageUrl, fallback]);

  return (
      <img
          src={src}
          alt={offer.title}
          loading="lazy"
          onError={() => {
            if (src !== fallback) {
              setSrc(fallback);
            }
          }}
          className="h-14 w-14 sm:h-16 sm:w-16 shrink-0 rounded-xl object-contain bg-white p-1.5 border border-slate-700/60"
      />
  );
}

export default function ShreyasHome() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
          "Namaste! I'm Shreyas.AI—powered by Sarvam 105B, Saaras, and Bulbul. Type for a text reply, or tap the mic for a spoken voice reply while I compare Amazon, Flipkart, Ajio, and BigBasket prices.",
      languageCode: "en-IN",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [recording, setRecording] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState<number | "verdict" | null>(null);
  const [pendingAudio, setPendingAudio] = useState<{
    src: string;
    idx: number | "verdict";
  } | null>(null);
  const [activeLang, setActiveLang] = useState<string>("en-IN");

  const [offers, setOffers] = useState<VendorOffer[]>([]);
  const [verdict, setVerdict] = useState<string>("");
  const [category, setCategory] = useState<string | null>(null);

  const [showKeyModal, setShowKeyModal] = useState(false);
  const [localSarvamKey, setLocalSarvamKey] = useState("");
  const [localSerperKey, setLocalSerperKey] = useState("");

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setLocalSarvamKey(window.localStorage.getItem("shreyas_sarvam_key") || "");
    setLocalSerperKey(window.localStorage.getItem("shreyas_serper_key") || "");
  }, []);

  function saveLocalKeys(e: React.FormEvent) {
    e.preventDefault();
    window.localStorage.setItem("shreyas_sarvam_key", localSarvamKey.trim());
    window.localStorage.setItem("shreyas_serper_key", localSerperKey.trim());
    setShowKeyModal(false);
  }

  function buildAuthHeaders(
      extra?: Record<string, string>
  ): Record<string, string> {
    const headers: Record<string, string> = { ...(extra || {}) };
    if (localSarvamKey.trim()) {
      headers["x-sarvam-key"] = localSarvamKey.trim();
    }
    if (localSerperKey.trim()) {
      headers["x-serper-key"] = localSerperKey.trim();
    }
    return headers;
  }

  function primeAudioElement() {
    if (typeof window === "undefined") return;
    if (!audioPlayerRef.current) {
      audioPlayerRef.current = new Audio();
    }
    const el = audioPlayerRef.current;
    el.setAttribute("playsinline", "");
    const silentWav =
        "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
    el.src = silentWav;
    el.play().catch(() => {});
  }

  function stopAudioPlayback() {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.currentTime = 0;
    }
    setSpeakingIdx(null);
    setPendingAudio(null);
  }

  async function playAudioSrc(src: string, badgeKey: number | "verdict") {
    const el = audioPlayerRef.current ?? new Audio();
    audioPlayerRef.current = el;
    el.setAttribute("playsinline", "");
    el.src = src;
    el.onended = () => {
      setSpeakingIdx(null);
      setPendingAudio(null);
    };
    el.onerror = () => {
      setSpeakingIdx(null);
    };

    try {
      await el.play();
      setPendingAudio(null);
    } catch {
      setSpeakingIdx(null);
      setPendingAudio({ src, idx: badgeKey });
    }
  }

  async function speakWithBulbul(
      text: string,
      langCode: string,
      badgeKey: number | "verdict"
  ) {
    try {
      setSpeakingIdx(badgeKey);
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: buildAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ text, languageCode: langCode }),
      });

      const data = await res.json();
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || "TTS failed");
      }

      const src = `data:${data.mimeType};base64,${data.audioBase64}`;
      await playAudioSrc(src, badgeKey);
    } catch {
      setSpeakingIdx(null);
    }
  }

  async function sendMessage(
      promptText?: string,
      options?: { langCode?: string; viaVoice?: boolean }
  ) {
    const text = (promptText ?? input).trim();
    if (!text || loading) return;

    const isVoiceTurn = Boolean(options?.viaVoice);
    const langToUse = options?.langCode || (isVoiceTurn ? activeLang : "en-IN");

    const updatedMessages: ChatMessage[] = [
      ...messages,
      {
        role: "user",
        content: text,
        languageCode: langToUse,
        viaVoice: isVoiceTurn,
      },
    ];
    setMessages(updatedMessages);
    setInput("");
    setLoading(true);
    stopAudioPlayback();

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: buildAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          languageCode: langToUse,
          messages: updatedMessages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Request failed");
      }

      const replyLang = data.languageCode || langToUse;
      const newAssistantIdx = updatedMessages.length;
      setMessages([
        ...updatedMessages,
        {
          role: "assistant",
          content: data.reply,
          languageCode: replyLang,
          viaVoice: isVoiceTurn,
        },
      ]);

      if (data.offers?.length) {
        setOffers(data.offers);
        setVerdict(data.reply);
        setCategory(data.category ?? null);
      }

      if (isVoiceTurn) {
        await speakWithBulbul(data.reply, replyLang, newAssistantIdx);
      }
    } catch (err: unknown) {
      const msg =
          err instanceof Error ? err.message : "Failed to connect to Sarvam 105B";
      setMessages([
        ...updatedMessages,
        { role: "assistant", content: `⚠️ Connection error: ${msg}` },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function toggleMicRecording() {
    if (recording && mediaRecorderRef.current) {
      if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
      primeAudioElement();
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    if (
        typeof window !== "undefined" &&
        (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)
    ) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
              "⚠️ Microphone access requires HTTPS on LAN (run `npm run dev:https` and open `https://192.168.x.x:3000`) or `localhost`.",
        },
      ]);
      return;
    }

    try {
      stopAudioPlayback();
      primeAudioElement();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : MediaRecorder.isTypeSupported("audio/mp4")
              ? "audio/mp4"
              : "";

      const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const ext = mimeType.includes("mp4") ? "m4a" : "webm";
        const blob = new Blob(chunksRef.current, {
          type: mimeType || "audio/webm",
        });
        if (!blob.size) return;

        setTranscribing(true);
        try {
          const formData = new FormData();
          formData.append("file", blob, `voice-query.${ext}`);
          const res = await fetch("/api/stt", {
            method: "POST",
            headers: buildAuthHeaders(),
            body: formData,
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || "Transcription failed");
          }

          const transcript = (data.transcript || "").trim();
          const detectedLang = data.languageCode || "en-IN";
          setActiveLang(detectedLang);
          if (transcript) {
            await sendMessage(transcript, {
              langCode: detectedLang,
              viaVoice: true,
            });
          }
        } catch (err: unknown) {
          const msg =
              err instanceof Error ? err.message : "Could not transcribe audio";
          setMessages((prev) => [
            ...prev,
            { role: "assistant", content: `⚠️ Voice error: ${msg}` },
          ]);
        } finally {
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);

      stopTimerRef.current = setTimeout(() => {
        if (recorder.state === "recording") {
          recorder.stop();
          setRecording(false);
        }
      }, 25000);
    } catch {
      alert("Microphone permission is required for voice search.");
    }
  }

  const maxSaving =
      offers.length >= 2
          ? Math.max(...offers.map((o) => o.priceInr)) -
          Math.min(...offers.map((o) => o.priceInr))
          : 0;

  return (
      <div className="min-h-[100dvh] bg-slate-950 text-slate-100 flex flex-col">
        <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-900/90 backdrop-blur px-3.5 sm:px-6 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <TrendingDown className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold tracking-tight flex items-center gap-2 truncate">
                <span>Shreyas.AI</span>
                <span className="hidden sm:inline-block text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                Save More Money
              </span>
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                105B • Saaras v4 • Bulbul v4 Flash
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {maxSaving > 0 && (
                <div className="hidden md:flex items-center gap-1.5 bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold">
                  <CheckCircle2 className="h-4 w-4" />
                  Save ₹{maxSaving.toLocaleString("en-IN")}
                </div>
            )}

            {pendingAudio && (
                <button
                    type="button"
                    onClick={() => {
                      setSpeakingIdx(pendingAudio.idx);
                      playAudioSrc(pendingAudio.src, pendingAudio.idx);
                    }}
                    className="min-h-[38px] flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border bg-emerald-500/20 border-emerald-400 text-emerald-200"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Tap to Play Voice
                </button>
            )}

            {speakingIdx !== null && (
                <button
                    type="button"
                    onClick={stopAudioPlayback}
                    className="min-h-[38px] flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border bg-amber-500/15 border-amber-500/40 text-amber-300"
                >
                  <Square className="h-3 w-3 fill-amber-300" />
                  Stop
                </button>
            )}

            <button
                type="button"
                onClick={() => setShowKeyModal(true)}
                className={`min-h-[38px] flex items-center gap-1.5 text-xs font-medium px-2.5 sm:px-3 py-1.5 rounded-lg border transition ${
                    localSarvamKey
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                        : "bg-slate-800 border-slate-700 text-slate-300"
                }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">API Token</span>
            </button>
          </div>
        </header>

        {showKeyModal && (
            <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
              <form
                  onSubmit={saveLocalKeys}
                  className="bg-slate-900 border border-slate-800 rounded-t-2xl sm:rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-emerald-400" />
                    Configure API Tokens
                  </h3>
                  <button
                      type="button"
                      onClick={() => setShowKeyModal(false)}
                      className="p-1 text-slate-400"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <input
                    type="password"
                    value={localSarvamKey}
                    onChange={(e) => setLocalSarvamKey(e.target.value)}
                    placeholder="SARVAM_API_KEY"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm"
                />
                <input
                    type="password"
                    value={localSerperKey}
                    onChange={(e) => setLocalSerperKey(e.target.value)}
                    placeholder="SERPER_API_KEY (optional)"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm"
                />
                <div className="flex justify-end gap-2">
                  <button
                      type="button"
                      onClick={() => setShowKeyModal(false)}
                      className="min-h-[42px] px-4 rounded-xl bg-slate-800 text-xs font-medium"
                  >
                    Cancel
                  </button>
                  <button
                      type="submit"
                      className="min-h-[42px] px-4 rounded-xl bg-emerald-500 text-slate-950 text-xs font-semibold"
                  >
                    Save Tokens
                  </button>
                </div>
              </form>
            </div>
        )}

        <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 p-3.5 sm:p-6 max-w-7xl w-full mx-auto">
          <section className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl flex flex-col min-h-[62dvh] lg:h-[78vh]">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-200 flex items-center gap-2 truncate">
              <Sparkles className="h-4 w-4 text-amber-400 shrink-0" />
              Chat or Speak
            </span>
              <span className="text-[11px] font-mono text-emerald-300 bg-emerald-950/60 border border-emerald-800/60 px-2 py-0.5 rounded shrink-0">
              {activeLang}
            </span>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5">
              {messages.map((m, idx) => (
                  <div
                      key={idx}
                      className={`flex flex-col ${
                          m.role === "user" ? "items-end" : "items-start"
                      }`}
                  >
                    <div
                        className={`max-w-[90%] sm:max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                            m.role === "user"
                                ? "bg-emerald-600 text-white rounded-br-sm"
                                : "bg-slate-800 text-slate-100 border border-slate-700/70 rounded-bl-sm"
                        }`}
                    >
                      {m.viaVoice && (
                          <span className="block text-[10px] uppercase tracking-wider opacity-80 mb-1">
                      {m.role === "user" ? "🎤 Voice Input" : "🔊 Voice Reply"}
                    </span>
                      )}
                      {m.content}
                    </div>

                    {m.role === "assistant" && m.viaVoice && (
                        <button
                            type="button"
                            onClick={() => {
                              if (speakingIdx === idx) {
                                stopAudioPlayback();
                              } else {
                                primeAudioElement();
                                speakWithBulbul(
                                    m.content,
                                    m.languageCode || activeLang,
                                    idx
                                );
                              }
                            }}
                            className="mt-1 ml-1 inline-flex items-center gap-1 text-xs text-slate-400 hover:text-amber-300"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          {speakingIdx === idx ? "Stop audio" : "Replay voice"}
                        </button>
                    )}
                  </div>
              ))}

              {(transcribing || loading) && (
                  <div className="flex justify-start">
                    <div className="bg-slate-800 border border-slate-700/70 rounded-2xl px-4 py-2.5 text-sm text-slate-300 flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                      {transcribing
                          ? "Saaras v4 transcribing..."
                          : "Sarvam 105B comparing..."}
                    </div>
                  </div>
              )}
            </div>

            <div className="px-3.5 pb-2 flex gap-1.5 overflow-x-auto sm:flex-wrap no-scrollbar">
              {DEMO_PROMPTS.map((prompt) => (
                  <button
                      key={prompt}
                      type="button"
                      onClick={() =>
                          sendMessage(prompt, { langCode: "en-IN", viaVoice: false })
                      }
                      className="shrink-0 text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 px-2.5 py-1.5 rounded-full"
                  >
                    {prompt}
                  </button>
              ))}
            </div>

            <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage(undefined, { langCode: "en-IN", viaVoice: false });
                }}
                className="p-2.5 sm:p-3 border-t border-slate-800 flex gap-2 items-center"
            >
              <button
                  type="button"
                  onClick={toggleMicRecording}
                  disabled={loading || transcribing}
                  className={`min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center ${
                      recording
                          ? "bg-red-500/20 border-red-500 text-red-400 animate-pulse"
                          : "bg-slate-950 border-slate-800 text-slate-300"
                  }`}
              >
                {recording ? (
                    <Square className="h-4 w-4 fill-red-400" />
                ) : (
                    <Mic className="h-4 w-4" />
                )}
              </button>

              <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={recording ? "Listening..." : "Type or tap mic..."}
                  className="min-h-[44px] flex-1 min-w-0 bg-slate-950 border border-slate-800 rounded-xl px-3.5 text-sm focus:outline-none focus:border-emerald-500"
              />

              <button
                  type="submit"
                  disabled={loading || transcribing || recording || !input.trim()}
                  className="min-h-[44px] min-w-[44px] bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-semibold px-3.5 rounded-xl flex items-center justify-center"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 flex flex-col justify-between lg:h-[78vh] lg:overflow-y-auto">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="text-sm sm:text-base font-semibold flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 text-emerald-400" />
                  Cross-Vendor Price Comparison
                </h2>
                <div className="flex items-center gap-2">
                  {maxSaving > 0 && (
                      <span className="md:hidden text-xs font-semibold px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    Save ₹{maxSaving.toLocaleString("en-IN")}
                  </span>
                  )}
                  {category && (
                      <span className="text-[11px] uppercase tracking-wider px-2.5 py-1 rounded-md bg-slate-800 text-slate-300 border border-slate-700">
                    {category}
                  </span>
                  )}
                </div>
              </div>

              {offers.length === 0 ? (
                  <div className="border border-dashed border-slate-800 rounded-2xl p-8 sm:p-12 text-center my-4">
                    <ShoppingBag className="h-9 w-9 text-slate-600 mx-auto mb-2.5" />
                    <p className="text-sm text-slate-300 font-medium">
                      Text-to-Text or Voice-to-Voice Price Comparison
                    </p>
                  </div>
              ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                    {offers.map((offer) => (
                        <div
                            key={offer.id}
                            className={`rounded-xl p-4 border flex flex-col justify-between ${
                                offer.isLowest
                                    ? "bg-emerald-950/30 border-emerald-500/60"
                                    : "bg-slate-950/70 border-slate-800"
                            }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-2.5">
                        <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-slate-800 text-slate-200">
                          {offer.vendor}
                        </span>
                              {offer.isLowest && (
                                  <span className="text-[11px] font-semibold bg-emerald-500 text-slate-950 px-2 py-0.5 rounded-full">
                            Lowest Price
                          </span>
                              )}
                            </div>

                            <div className="flex items-start gap-3 mb-3">
                              <ProductIcon offer={offer} category={category} />
                              <h3 className="text-sm font-medium text-slate-100 line-clamp-3">
                                {offer.title}
                              </h3>
                            </div>
                          </div>

                          <div>
                            <div className="flex items-baseline gap-2 mb-1">
                        <span className="text-xl sm:text-2xl font-bold text-white">
                          ₹{offer.priceInr.toLocaleString("en-IN")}
                        </span>
                              {offer.mrpInr && (
                                  <span className="text-xs text-slate-500 line-through">
                            ₹{offer.mrpInr.toLocaleString("en-IN")}
                          </span>
                              )}
                            </div>

                            {offer.unitNote && (
                                <p className="text-xs text-emerald-400 mb-1.5">
                                  {offer.unitNote}
                                </p>
                            )}

                            <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-800/80">
                              <span className="truncate pr-2">{offer.deliveryNote}</span>
                              {offer.rating && (
                                  <span className="flex items-center gap-1 text-amber-400 shrink-0">
                            <Star className="h-3.5 w-3.5 fill-amber-400" />
                                    {offer.rating}
                          </span>
                              )}
                            </div>

                            <a
                                href={offer.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-3 min-h-[42px] w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100"
                            >
                              Buy on {offer.vendor}
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        </div>
                    ))}
                  </div>
              )}
            </div>

            {verdict && (
                <div className="mt-5 rounded-xl bg-amber-500/10 border border-amber-500/30 p-4">
                  <div className="flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-wider mb-1.5">
                    <Sparkles className="h-4 w-4" />
                    Sarvam 105B Smart Value Verdict
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
                    {verdict}
                  </p>
                </div>
            )}
          </section>
        </main>
      </div>
  );
}