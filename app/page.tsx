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
  vendor: string;
  title: string;
  priceInr: number;
  mrpInr?: number;
  unitNote?: string;
  rating?: number;
  deliveryNote: string;
  url: string;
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
    const savedSarvam = window.localStorage.getItem("shreyas_sarvam_key") || "";
    const savedSerper = window.localStorage.getItem("shreyas_serper_key") || "";
    setLocalSarvamKey(savedSarvam);
    setLocalSerperKey(savedSerper);
  }, []);

  function saveLocalKeys(e: React.FormEvent) {
    e.preventDefault();
    window.localStorage.setItem("shreyas_sarvam_key", localSarvamKey.trim());
    window.localStorage.setItem("shreyas_serper_key", localSerperKey.trim());
    setShowKeyModal(false);
  }

  function buildAuthHeaders(extra?: Record<string, string>): Record<string, string> {
    const headers: Record<string, string> = { ...(extra || {}) };
    if (localSarvamKey.trim()) headers["x-sarvam-key"] = localSarvamKey.trim();
    if (localSerperKey.trim()) headers["x-serper-key"] = localSerperKey.trim();
    return headers;
  }

  function stopAudioPlayback() {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.currentTime = 0;
      audioPlayerRef.current = null;
    }
    setSpeakingIdx(null);
  }

  async function speakWithBulbul(
    text: string,
    langCode: string,
    badgeKey: number | "verdict"
  ) {
    try {
      stopAudioPlayback();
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

      const audio = new Audio(`data:${data.mimeType};base64,${data.audioBase64}`);
      audioPlayerRef.current = audio;
      audio.onended = () => setSpeakingIdx(null);
      audio.onerror = () => setSpeakingIdx(null);
      await audio.play();
    } catch (err) {
      console.warn("Bulbul playback error:", err);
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

    const userMsg: ChatMessage = {
      role: "user",
      content: text,
      languageCode: langToUse,
      viaVoice: isVoiceTurn,
    };

    const updatedMessages: ChatMessage[] = [...messages, userMsg];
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
      const nextMessages: ChatMessage[] = [
        ...updatedMessages,
        {
          role: "assistant",
          content: data.reply,
          languageCode: replyLang,
          viaVoice: isVoiceTurn,
        },
      ];
      setMessages(nextMessages);

      if (data.offers && data.offers.length > 0) {
        setOffers(data.offers);
        setVerdict(data.reply);
        setCategory(data.category);
      }

      // Strict modality match: Text -> Text ONLY, Voice -> Voice + Text
      if (isVoiceTurn) {
        speakWithBulbul(data.reply, replyLang, newAssistantIdx);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to connect to Sarvam 105B";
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
            "⚠️ Browsers block microphone access on plain HTTP over LAN (http://192.168.x.x). Start the app with `npm run dev:https` and open `https://<your-lan-ip>:3000` (or use `http://localhost:3000`) to use Voice-to-Voice.",
        },
      ]);
      return;
    }

    try {
      stopAudioPlayback();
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
        stream.getTracks().forEach((track) => track.stop());
        const ext = mimeType.includes("mp4") ? "m4a" : "webm";
        const blob = new Blob(chunksRef.current, {
          type: mimeType || "audio/webm",
        });

        if (blob.size === 0) return;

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
          const msg = err instanceof Error ? err.message : "Could not transcribe audio";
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
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Header */}
      <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <TrendingDown className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight flex items-center gap-2">
              Shreyas.AI
              <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                Save More Money
              </span>
            </h1>
            <p className="text-xs text-slate-400">
              Powered by Sarvam 105B • Saaras v4 (STT) • Bulbul v4 Flash (TTS)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {maxSaving > 0 && (
            <div className="hidden md:flex items-center gap-2 bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 px-3.5 py-1.5 rounded-lg text-sm font-semibold">
              <CheckCircle2 className="h-4 w-4" />
              Potential Savings: ₹{maxSaving.toLocaleString("en-IN")}
            </div>
          )}

          {speakingIdx !== null ? (
            <button
              type="button"
              onClick={stopAudioPlayback}
              className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border bg-amber-500/15 border-amber-500/40 text-amber-300 transition"
            >
              <Square className="h-3 w-3 fill-amber-300" />
              Stop Voice
            </button>
          ) : (
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700 text-slate-300">
              Text→Text • Voice→Voice
            </span>
          )}

          {/* Local Token Config Button */}
          <button
            type="button"
            onClick={() => setShowKeyModal(true)}
            className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border transition ${
              localSarvamKey
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                : "bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-600"
            }`}
            title="Configure API Tokens locally"
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">API Token</span>
          </button>
        </div>
      </header>

      {/* Optional API Token Modal */}
      {showKeyModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={saveLocalKeys}
            className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-emerald-400" />
                Configure API Tokens
              </h3>
              <button
                type="button"
                onClick={() => setShowKeyModal(false)}
                className="text-slate-400 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              For production on Vercel or LAN, set <code className="text-emerald-300">SARVAM_API_KEY</code> in <code className="text-emerald-300">.env</code> / <code className="text-emerald-300">.env.local</code>. You can also override keys locally in this browser.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Sarvam API Subscription Key
              </label>
              <input
                type="password"
                value={localSarvamKey}
                onChange={(e) => setLocalSarvamKey(e.target.value)}
                placeholder="Paste SARVAM_API_KEY..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Serper.dev API Key (Optional — live Google Shopping India)
              </label>
              <input
                type="password"
                value={localSerperKey}
                onChange={(e) => setLocalSerperKey(e.target.value)}
                placeholder="Leave blank to use built-in Indian vendor catalog"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowKeyModal(false)}
                className="px-4 py-2 text-xs font-medium rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-500 text-slate-950 hover:bg-emerald-400"
              >
                Save Tokens
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Main Split Grid */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 max-w-7xl w-full mx-auto">
        {/* Left Panel: Conversational Assistant */}
        <section className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl flex flex-col h-[78vh]">
          <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-400" />
              Chat or Speak with Shreyas
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-mono text-emerald-300 bg-emerald-950/60 border border-emerald-800/60 px-2 py-0.5 rounded">
                {activeLang}
              </span>
              <span className="text-[11px] font-mono text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
                105B + Saaras + Bulbul
              </span>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${
                  m.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-emerald-600 text-white rounded-br-sm"
                      : "bg-slate-800 text-slate-100 border border-slate-700/70 rounded-bl-sm"
                  }`}
                >
                  {m.role === "user" && m.viaVoice && (
                    <span className="block text-[10px] uppercase tracking-wider text-emerald-100/80 mb-1">
                      🎤 Voice Input ({m.languageCode})
                    </span>
                  )}
                  {m.role === "assistant" && m.viaVoice && (
                    <span className="block text-[10px] uppercase tracking-wider text-amber-300/90 mb-1">
                      🔊 Voice Reply ({m.languageCode})
                    </span>
                  )}
                  {m.content}
                </div>

                {/* Show Replay/Stop control only on Voice-to-Voice assistant turns */}
                {m.role === "assistant" && m.viaVoice && (
                  <button
                    type="button"
                    onClick={() =>
                      speakingIdx === idx
                        ? stopAudioPlayback()
                        : speakWithBulbul(
                            m.content,
                            m.languageCode || activeLang,
                            idx
                          )
                    }
                    className="mt-1.5 ml-1 inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-amber-300 transition"
                  >
                    {speakingIdx === idx ? (
                      <>
                        <Square className="h-3 w-3 fill-amber-400 text-amber-400" />
                        <span className="text-amber-300">Stop audio</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3 w-3" />
                        <span>Replay voice</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            ))}

            {transcribing && (
              <div className="flex justify-start">
                <div className="bg-slate-800 border border-slate-700/70 rounded-2xl px-4 py-3 text-sm text-amber-300 flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saaras v4 is transcribing your voice...
                </div>
              </div>
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-slate-800 border border-slate-700/70 rounded-2xl px-4 py-3 text-sm text-slate-300 flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                  Sarvam 105B is comparing best deals...
                </div>
              </div>
            )}
          </div>

          {/* Quick Demo Chips (Text -> Text) */}
          <div className="px-4 pb-2 flex flex-wrap gap-1.5">
            {DEMO_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() =>
                  sendMessage(prompt, { langCode: "en-IN", viaVoice: false })
                }
                className="text-xs bg-slate-800/90 hover:bg-slate-700 text-slate-300 border border-slate-700 px-2.5 py-1 rounded-full transition"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Text + Voice Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(undefined, { langCode: "en-IN", viaVoice: false });
            }}
            className="p-3 border-t border-slate-800 flex gap-2 items-center"
          >
            <button
              type="button"
              onClick={toggleMicRecording}
              disabled={loading || transcribing}
              title={
                recording
                  ? "Stop recording & get spoken reply"
                  : "Voice-to-Voice: Speak in English or Indian languages"
              }
              className={`p-2.5 rounded-xl border transition flex items-center justify-center ${
                recording
                  ? "bg-red-500/20 border-red-500 text-red-400 animate-pulse"
                  : "bg-slate-950 border-slate-800 hover:border-amber-500/60 text-slate-300 hover:text-amber-300"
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
              placeholder={
                recording
                  ? "Listening... tap red square for voice reply"
                  : "Type for text reply, or tap mic for voice reply..."
              }
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
            />

            <button
              type="submit"
              disabled={loading || transcribing || recording || !input.trim()}
              className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-semibold px-4 py-2.5 rounded-xl transition flex items-center gap-1.5"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>

        {/* Right Panel: Vendor Comparison & Sarvam 105B Verdict */}
        <section className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between h-[78vh] overflow-y-auto">
          <div>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-semibold flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-emerald-400" />
                Cross-Vendor Price Comparison
              </h2>
              {category && (
                <span className="text-xs uppercase tracking-wider px-2.5 py-1 rounded-md bg-slate-800 text-slate-300 border border-slate-700">
                  Category: {category}
                </span>
              )}
            </div>

            {offers.length === 0 ? (
              <div className="border border-dashed border-slate-800 rounded-2xl p-12 text-center my-8">
                <ShoppingBag className="h-10 w-10 text-slate-600 mx-auto mb-3" />
                <p className="text-sm text-slate-300 font-medium">
                  Text-to-Text or Voice-to-Voice Price Comparison
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  Type a product query for an instant text verdict, or tap the mic to converse by voice via Saaras v4 & Bulbul v4 Flash.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {offers.map((offer) => (
                  <div
                    key={offer.id}
                    className={`rounded-xl p-4 border transition flex flex-col justify-between ${
                      offer.isLowest
                        ? "bg-emerald-950/30 border-emerald-500/60 shadow-lg shadow-emerald-950/30"
                        : "bg-slate-950/70 border-slate-800"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-slate-800 text-slate-200">
                          {offer.vendor}
                        </span>
                        {offer.isLowest && (
                          <span className="text-[11px] font-semibold bg-emerald-500 text-slate-950 px-2 py-0.5 rounded-full">
                            Lowest Price
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-medium text-slate-100 line-clamp-2 mb-3">
                        {offer.title}
                      </h3>
                    </div>

                    <div>
                      <div className="flex items-baseline gap-2 mb-1">
                        <span className="text-2xl font-bold text-white">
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
                        <span>{offer.deliveryNote}</span>
                        {offer.rating && (
                          <span className="flex items-center gap-1 text-amber-400">
                            <Star className="h-3.5 w-3.5 fill-amber-400" />
                            {offer.rating}
                          </span>
                        )}
                      </div>

                      <a
                        href={offer.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 transition"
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

          {/* Highlighted Sarvam 105B Value Verdict Card */}
          {verdict && (
            <div className="mt-6 rounded-xl bg-amber-500/10 border border-amber-500/30 p-4">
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
