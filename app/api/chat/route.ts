import { NextRequest, NextResponse } from "next/server";
import { fetchVendorPrices, VendorOffer } from "@/lib/vendors";

const SARVAM_ENDPOINT = "https://api.sarvam.ai/v2/chat/completions";

function resolveSarvamKey(req: NextRequest): string {
  const headerKey = req.headers.get("x-sarvam-key")?.trim();
  const envKey = process.env.SARVAM_API_KEY?.trim();
  const key = headerKey || envKey || "";
  if (!key || key === "your_sarvam_api_subscription_key_here") {
    throw new Error(
        "Missing SARVAM_API_KEY. Run `npm run setup`, set it in `.env` / `.env.local`, or click the API Token button in the header."
    );
  }
  return key;
}

function buildSystemPrompt(languageCode?: string) {
  const langInstruction =
      languageCode && languageCode !== "en-IN"
          ? `The user spoke or wrote in language code "${languageCode}". Reply in that language using its native script (keep brand names, product models, and ₹ figures natural) so text-to-speech reads it smoothly. Always pass English keywords inside the "compare_vendor_prices" tool query.`
          : `Reply in concise, warm Indian English using ₹.`;

  return `You are Shreyas.AI, an intelligent Indian price-comparison assistant built to help shoppers save money across Amazon India, Flipkart, Ajio, and BigBasket.

Follow this workflow strictly:
1. CLARIFY IF VAGUE: If the purchase request lacks basic specificity (e.g., "I want to buy shoes", "need a phone", or "buy rice" without budget, brand/type, or pack size), ask 1 or 2 short clarifying questions first. Do NOT call the tool yet.
2. COMPARE & REASON ONCE SPECIFIC: Once you know the product type and at least one helpful constraint (budget in ₹, brand, spec, or pack weight—or if the user asks to compare right away), call "compare_vendor_prices" with an English search query.
3. VALUE VERDICT: After receiving vendor prices, state which platform has the lowest price, exact ₹ savings vs the highest listing, and a practical reason WHY that deal is best (unit price per kg, rating-to-price ratio, delivery speed, or discount).
Keep responses under 95 words and avoid heavy markdown tables so voice playback sounds natural.
${langInstruction}`;
}

const TOOLS = [
  {
    type: "function",
    function: {
      name: "compare_vendor_prices",
      description:
          "Fetches product prices across Indian online vendors (Amazon, Flipkart, Ajio, BigBasket) once product category and basic user preference/budget are clear.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description:
                "Normalized English search query, e.g., 'Puma running shoes men under 3000' or 'India Gate basmati rice 5kg'",
          },
          category: {
            type: "string",
            enum: ["electronics", "fashion", "groceries", "home", "other"],
            description: "Detected shopping category",
          },
          maxBudgetInr: {
            type: "number",
            description: "Optional maximum budget in INR if stated by the user",
          },
        },
        required: ["query", "category"],
      },
    },
  },
];

async function callSarvam105B(
    apiKey: string,
    messages: Array<Record<string, unknown>>,
    useTools = true
) {
  const payload: Record<string, unknown> = {
    model: "sarvam-105b",
    messages,
    max_tokens: 4096,
    temperature: 0.5,
  };

  if (useTools) {
    payload.tools = TOOLS;
    payload.tool_choice = "auto";
    payload.parallel_tool_calls = false;
  }

  const res = await fetch(SARVAM_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "api-subscription-key": apiKey,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Sarvam 105B API error (${res.status}): ${errText}`);
  }

  return res.json();
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = resolveSarvamKey(req);
    const serperHeader = req.headers.get("x-serper-key")?.trim() || undefined;
    const { messages, languageCode } = await req.json();
    const activeLang = languageCode || "en-IN";

    const conversation: Array<Record<string, unknown>> = [
      { role: "system", content: buildSystemPrompt(activeLang) },
      ...messages,
    ];

    const firstCompletion = await callSarvam105B(apiKey, conversation, true);
    const assistantMsg = firstCompletion.choices?.[0]?.message;

    if (!assistantMsg) {
      throw new Error("Empty response from Sarvam 105B.");
    }

    let offers: VendorOffer[] = [];
    let category: string | null = null;
    let sourceMode: string | null = null;

    if (assistantMsg.tool_calls && assistantMsg.tool_calls.length > 0) {
      const toolCall = assistantMsg.tool_calls[0];
      const args = JSON.parse(toolCall.function.arguments || "{}");

      category = args.category || "general";
      const result = await fetchVendorPrices({
        query: args.query,
        category: args.category,
        maxBudgetInr: args.maxBudgetInr,
        overrideSerperKey: serperHeader,
      });

      offers = result.offers;
      sourceMode = result.sourceMode;

      const followUpMessages = [
        ...conversation,
        assistantMsg,
        {
          role: "tool",
          tool_call_id: toolCall.id,
          name: "compare_vendor_prices",
          content: JSON.stringify({
            comparedQuery: args.query,
            category: args.category,
            vendors: offers.map(({ imageUrl: _img, ...rest }) => rest),
          }),
        },
      ];

      const secondCompletion = await callSarvam105B(apiKey, followUpMessages, false);
      const finalMsg = secondCompletion.choices?.[0]?.message;

      return NextResponse.json({
        reply: finalMsg?.content || "Here are the best prices I found across vendors.",
        offers,
        category,
        sourceMode,
        languageCode: activeLang,
        model: "sarvam-105b",
      });
    }

    return NextResponse.json({
      reply: assistantMsg.content || "Could you share your approximate budget or preferred brand?",
      offers: [],
      category: null,
      sourceMode: null,
      languageCode: activeLang,
      model: "sarvam-105b",
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unexpected server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}