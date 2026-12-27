export interface VendorOffer {
  id: string;
  vendor: "Amazon" | "Flipkart" | "Ajio" | "BigBasket" | string;
  title: string;
  priceInr: number;
  mrpInr?: number;
  unitNote?: string;
  rating?: number;
  deliveryNote: string;
  url: string;
  isLowest?: boolean;
}

interface VendorMeta {
  name: string;
  aliases: string[];
  domain: string;
  buildSearchUrl: (query: string) => string;
}

const VENDOR_REGISTRY: VendorMeta[] = [
  {
    name: "Amazon",
    aliases: ["amazon"],
    domain: "amazon.in",
    buildSearchUrl: (q) => `https://www.amazon.in/s?k=${encodeURIComponent(q)}`,
  },
  {
    name: "Flipkart",
    aliases: ["flipkart"],
    domain: "flipkart.com",
    buildSearchUrl: (q) => `https://www.flipkart.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    name: "Ajio",
    aliases: ["ajio"],
    domain: "ajio.com",
    buildSearchUrl: (q) => `https://www.ajio.com/search/?text=${encodeURIComponent(q)}`,
  },
  {
    name: "BigBasket",
    aliases: ["bigbasket", "big basket"],
    domain: "bigbasket.com",
    buildSearchUrl: (q) => `https://www.bigbasket.com/ps/?q=${encodeURIComponent(q)}`,
  },
  {
    name: "Myntra",
    aliases: ["myntra"],
    domain: "myntra.com",
    buildSearchUrl: (q) => {
      const slug =
          q
              .trim()
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-|-$/g, "") || "shop";
      return `https://www.myntra.com/${encodeURIComponent(slug)}?rawQuery=${encodeURIComponent(q)}`;
    },
  },
  {
    name: "JioMart",
    aliases: ["jiomart", "jio mart"],
    domain: "jiomart.com",
    buildSearchUrl: (q) => `https://www.jiomart.com/search/${encodeURIComponent(q)}`,
  },
  {
    name: "Meesho",
    aliases: ["meesho"],
    domain: "meesho.com",
    buildSearchUrl: (q) => `https://www.meesho.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    name: "Croma",
    aliases: ["croma"],
    domain: "croma.com",
    buildSearchUrl: (q) => `https://www.croma.com/searchB?q=${encodeURIComponent(q)}%3Arelevance`,
  },
  {
    name: "Reliance Digital",
    aliases: ["reliance digital", "reliancedigital"],
    domain: "reliancedigital.in",
    buildSearchUrl: (q) => `https://www.reliancedigital.in/search?q=${encodeURIComponent(q)}`,
  },
  {
    name: "Tata CLiQ",
    aliases: ["tata cliq", "tatacliq"],
    domain: "tatacliq.com",
    buildSearchUrl: (q) =>
        `https://www.tatacliq.com/search/?searchCategory=all&text=${encodeURIComponent(q)}`,
  },
  {
    name: "Nykaa",
    aliases: ["nykaa"],
    domain: "nykaa.com",
    buildSearchUrl: (q) => `https://www.nykaa.com/search/result/?q=${encodeURIComponent(q)}`,
  },
  {
    name: "Vijay Sales",
    aliases: ["vijay sales", "vijaysales"],
    domain: "vijaysales.com",
    buildSearchUrl: (q) => `https://www.vijaysales.com/search/${encodeURIComponent(q)}`,
  },
  {
    name: "Snapdeal",
    aliases: ["snapdeal"],
    domain: "snapdeal.com",
    buildSearchUrl: (q) => `https://www.snapdeal.com/search?keyword=${encodeURIComponent(q)}`,
  },
  {
    name: "Blinkit",
    aliases: ["blinkit"],
    domain: "blinkit.com",
    buildSearchUrl: (q) => `https://blinkit.com/s/?q=${encodeURIComponent(q)}`,
  },
  {
    name: "Zepto",
    aliases: ["zepto", "zeptonow"],
    domain: "zeptonow.com",
    buildSearchUrl: (q) => `https://www.zeptonow.com/search?query=${encodeURIComponent(q)}`,
  },
  {
    name: "Tata 1mg",
    aliases: ["1mg", "tata 1mg"],
    domain: "1mg.com",
    buildSearchUrl: (q) => `https://www.1mg.com/search/all?name=${encodeURIComponent(q)}`,
  },
  {
    name: "PharmEasy",
    aliases: ["pharmeasy"],
    domain: "pharmeasy.in",
    buildSearchUrl: (q) => `https://pharmeasy.in/search/all?name=${encodeURIComponent(q)}`,
  },
  {
    name: "Decathlon",
    aliases: ["decathlon"],
    domain: "decathlon.in",
    buildSearchUrl: (q) => `https://www.decathlon.in/search?query=${encodeURIComponent(q)}`,
  },
  {
    name: "Lenskart",
    aliases: ["lenskart"],
    domain: "lenskart.com",
    buildSearchUrl: (q) => `https://www.lenskart.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    name: "Pepperfry",
    aliases: ["pepperfry"],
    domain: "pepperfry.com",
    buildSearchUrl: (q) => `https://www.pepperfry.com/site_product/search?q=${encodeURIComponent(q)}`,
  },
  {
    name: "FirstCry",
    aliases: ["firstcry"],
    domain: "firstcry.com",
    buildSearchUrl: (q) => `https://www.firstcry.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    name: "boAt",
    aliases: ["boat", "boat lifestyle", "boat-lifestyle"],
    domain: "boat-lifestyle.com",
    buildSearchUrl: (q) => `https://www.boat-lifestyle.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    name: "Poorvika",
    aliases: ["poorvika"],
    domain: "poorvika.com",
    buildSearchUrl: (q) => `https://www.poorvika.com/s?q=${encodeURIComponent(q)}`,
  },
];

function findVendorMeta(rawSource: string): VendorMeta | undefined {
  const s = rawSource.trim().toLowerCase();
  return VENDOR_REGISTRY.find(
      (v) => s.includes(v.domain) || v.aliases.some((alias) => s.includes(alias))
  );
}

function normalizeVendorName(source: string): string {
  const meta = findVendorMeta(source);
  return meta ? meta.name : source.trim();
}

function buildRetailerSearchUrl(vendor: string, productTitle: string): string {
  const cleanTitle = productTitle.trim();
  const meta = findVendorMeta(vendor);
  if (meta) {
    return meta.buildSearchUrl(cleanTitle);
  }

  // If the merchant string itself looks like a domain (e.g., "puma.com" or "samsung.com/in")
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(vendor.trim())) {
    const host = vendor.trim().replace(/^https?:\/\//i, "").split("/")[0];
    return `https://${host}`;
  }

  // Unlisted D2C or niche Indian store: route to that merchant via DuckDuckGo !ducky rather than Amazon
  return `https://duckduckgo.com/?q=${encodeURIComponent(
      `!ducky ${vendor} ${cleanTitle} India`
  )}`;
}

function isGoogleUrl(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return host.includes("google.") || host.includes("gstatic.");
  } catch {
    return true;
  }
}

function unwrapDirectMerchantUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (isGoogleUrl(rawUrl)) {
      const candidate =
          parsed.searchParams.get("url") ||
          parsed.searchParams.get("q") ||
          parsed.searchParams.get("adurl");
      if (candidate && candidate.startsWith("http") && !isGoogleUrl(candidate)) {
        return candidate;
      }
      return null;
    }
    return rawUrl;
  } catch {
    return null;
  }
}

async function resolveRetailerProductUrl(params: {
  serperKey: string;
  vendor: string;
  rawSource: string;
  title: string;
  rawLink?: string;
}): Promise<string> {
  // 1. Use direct merchant link immediately if Serper Shopping provided a non-Google URL
  const direct = unwrapDirectMerchantUrl(params.rawLink);
  if (direct) return direct;

  const meta = findVendorMeta(params.vendor) || findVendorMeta(params.rawSource);

  // 2. Targeted per-vendor organic search so each card resolves to its own retailer domain
  try {
    const searchQuery = meta
        ? `site:${meta.domain} ${params.title}`
        : `"${params.rawSource}" ${params.title}`;

    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": params.serperKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        q: searchQuery,
        gl: "in",
        hl: "en",
        num: 4,
      }),
      signal: AbortSignal.timeout(2500),
    });

    if (res.ok) {
      const data = await res.json();
      const organic: Array<Record<string, unknown>> = data.organic || [];

      for (const item of organic) {
        const link = String(item.link || "");
        if (!link || isGoogleUrl(link)) continue;

        const host = new URL(link).hostname.toLowerCase();
        if (meta) {
          if (host.includes(meta.domain)) return link;
        } else {
          // For unlisted brand/D2C stores, skip unrelated marketplaces so we land on the brand's own site
          const isOtherMarketplace = VENDOR_REGISTRY.some((v) =>
              host.includes(v.domain)
          );
          if (!isOtherMarketplace) return link;
        }
      }
    }
  } catch {
    // Fall back to native store search URL on timeout or network blip
  }

  // 3. Fallback to that specific retailer's native search URL
  return buildRetailerSearchUrl(params.vendor, params.title);
}

const DEMO_CATALOG: Array<{
  keywords: string[];
  offers: VendorOffer[];
}> = [
  {
    keywords: ["shoe", "running", "sneaker", "footwear", "nike", "adidas", "puma"],
    offers: [
      {
        id: "shoe-ajio",
        vendor: "Ajio",
        title: "Puma Men Aviator Pro Running Shoes (Black/Lime)",
        priceInr: 2399,
        mrpInr: 4999,
        unitNote: "52% off + Prepaid bank coupon eligible",
        rating: 4.4,
        deliveryNote: "Free delivery in 3 days",
        url: buildRetailerSearchUrl("Ajio", "Puma Men Aviator Pro Running Shoes"),
      },
      {
        id: "shoe-flipkart",
        vendor: "Flipkart",
        title: "Puma Men Aviator Pro Running Shoes",
        priceInr: 2649,
        mrpInr: 4999,
        unitNote: "47% off",
        rating: 4.3,
        deliveryNote: "Free delivery in 2 days",
        url: buildRetailerSearchUrl("Flipkart", "Puma Men Aviator Pro Running Shoes"),
      },
      {
        id: "shoe-amazon",
        vendor: "Amazon",
        title: "Puma Men Aviator Pro Mesh Running Shoes",
        priceInr: 2799,
        mrpInr: 4999,
        unitNote: "44% off • Prime eligible",
        rating: 4.5,
        deliveryNote: "Tomorrow by 9 PM",
        url: buildRetailerSearchUrl("Amazon", "Puma Men Aviator Pro Running Shoes"),
      },
    ],
  },
  {
    keywords: ["rice", "basmati", "grocery", "groceries", "daawat", "india gate", "atta"],
    offers: [
      {
        id: "rice-bb",
        vendor: "BigBasket",
        title: "India Gate Basmati Rice - Super, 5 kg Pouch",
        priceInr: 585,
        mrpInr: 790,
        unitNote: "₹117/kg • Best unit price",
        rating: 4.5,
        deliveryNote: "Same-day slot delivery",
        url: buildRetailerSearchUrl("BigBasket", "India Gate Basmati Rice Super 5 kg"),
      },
      {
        id: "rice-amazon",
        vendor: "Amazon",
        title: "India Gate Basmati Rice Super, 5 kg",
        priceInr: 619,
        mrpInr: 790,
        unitNote: "₹123.80/kg • Subscribe & Save 5%",
        rating: 4.4,
        deliveryNote: "Amazon Fresh • Tomorrow morning",
        url: buildRetailerSearchUrl("Amazon", "India Gate Basmati Rice Super 5 kg"),
      },
      {
        id: "rice-flipkart",
        vendor: "Flipkart",
        title: "India Gate Super Basmati Rice (Aged, 5 kg)",
        priceInr: 635,
        mrpInr: 790,
        unitNote: "₹127/kg",
        rating: 4.4,
        deliveryNote: "Flipkart Grocery • 2-day delivery",
        url: buildRetailerSearchUrl("Flipkart", "India Gate Super Basmati Rice 5 kg"),
      },
    ],
  },
  {
    keywords: ["earbuds", "tws", "headphones", "audio", "oneplus", "boat", "sony", "phone", "mobile"],
    offers: [
      {
        id: "tws-amazon",
        vendor: "Amazon",
        title: "OnePlus Nord Buds 3 Pro Truly Wireless ANC Earbuds",
        priceInr: 2799,
        mrpInr: 3699,
        unitNote: "49dB ANC • ₹200 instant card discount",
        rating: 4.4,
        deliveryNote: "Prime 1-day delivery",
        url: buildRetailerSearchUrl("Amazon", "OnePlus Nord Buds 3 Pro ANC Earbuds"),
      },
      {
        id: "tws-flipkart",
        vendor: "Flipkart",
        title: "OnePlus Nord Buds 3 Pro Bluetooth Headset (Starry Black)",
        priceInr: 2999,
        mrpInr: 3699,
        unitNote: "18% off",
        rating: 4.4,
        deliveryNote: "Free delivery in 2 days",
        url: buildRetailerSearchUrl("Flipkart", "OnePlus Nord Buds 3 Pro"),
      },
    ],
  },
];

function parseInrPrice(raw: string | number | undefined): number | null {
  if (typeof raw === "number") return Math.round(raw);
  if (!raw) return null;
  const cleaned = raw.replace(/[^0-9.]/g, "");
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
}

function markLowestOffer(offers: VendorOffer[]): VendorOffer[] {
  if (!offers.length) return [];
  const sorted = [...offers].sort((a, b) => a.priceInr - b.priceInr);
  const minPrice = sorted[0].priceInr;
  return sorted.map((offer, idx) => ({
    ...offer,
    isLowest: idx === 0 && offer.priceInr === minPrice,
  }));
}

export async function fetchVendorPrices(params: {
  query: string;
  category?: string;
  maxBudgetInr?: number;
  overrideSerperKey?: string;
}): Promise<{ offers: VendorOffer[]; sourceMode: "live_serper" | "curated_demo" }> {
  const serperKey = (params.overrideSerperKey || process.env.SERPER_API_KEY || "").trim();

  if (serperKey) {
    try {
      const shoppingRes = await fetch("https://google.serper.dev/shopping", {
        method: "POST",
        headers: {
          "X-API-KEY": serperKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          q: params.query,
          gl: "in",
          hl: "en",
          num: 25,
        }),
      });

      if (shoppingRes.ok) {
        const data = await shoppingRes.json();
        const rawItems: Array<Record<string, unknown>> = data.shopping || [];

        const candidates: Array<{
          vendor: string;
          rawSource: string;
          title: string;
          price: number;
          rating?: number;
          deliveryNote: string;
          rawLink?: string;
        }> = [];
        const seenVendors = new Set<string>();

        for (const item of rawItems) {
          const price = parseInrPrice(item.price as string | number | undefined);
          if (!price) continue;
          if (params.maxBudgetInr && price > params.maxBudgetInr * 1.2) continue;

          const rawSource = String(item.source || "Online Store").trim();
          const vendor = normalizeVendorName(rawSource);
          const vendorKey = vendor.toLowerCase();

          // Enforce distinct vendors across the 4 comparison cards
          if (seenVendors.has(vendorKey)) continue;
          seenVendors.add(vendorKey);

          candidates.push({
            vendor,
            rawSource,
            title: String(item.title || params.query),
            price,
            rating: typeof item.rating === "number" ? item.rating : undefined,
            deliveryNote: String(item.delivery || "Standard delivery across India"),
            rawLink: typeof item.link === "string" ? item.link : undefined,
          });

          if (candidates.length >= 4) break;
        }

        if (candidates.length >= 2) {
          // Resolve each shortlisted vendor's own product/store URL in parallel
          const resolvedOffers: VendorOffer[] = await Promise.all(
              candidates.map(async (c, idx) => ({
                id: `${c.vendor}-${idx}`,
                vendor: c.vendor,
                title: c.title,
                priceInr: c.price,
                rating: c.rating,
                deliveryNote: c.deliveryNote,
                url: await resolveRetailerProductUrl({
                  serperKey,
                  vendor: c.vendor,
                  rawSource: c.rawSource,
                  title: c.title,
                  rawLink: c.rawLink,
                }),
              }))
          );

          return { offers: markLowestOffer(resolvedOffers), sourceMode: "live_serper" };
        }
      }
    } catch (err) {
      console.warn("Serper lookup fell back to demo catalog:", err);
    }
  }

  const haystack = `${params.query} ${params.category || ""}`.toLowerCase();
  const matched = DEMO_CATALOG.find((entry) =>
      entry.keywords.some((kw) => haystack.includes(kw))
  );

  if (matched) {
    return { offers: markLowestOffer(matched.offers), sourceMode: "curated_demo" };
  }

  const anchor =
      params.maxBudgetInr && params.maxBudgetInr > 200
          ? Math.round(params.maxBudgetInr * 0.88)
          : 1499;

  const thirdVendor =
      haystack.includes("kg") || haystack.includes("grocery") ? "BigBasket" : "Ajio";

  const genericOffers: VendorOffer[] = [
    {
      id: "gen-flipkart",
      vendor: "Flipkart",
      title: `${params.query} (Top-Rated Variant)`,
      priceInr: anchor,
      mrpInr: Math.round(anchor * 1.25),
      unitNote: "20% off • Flipkart Assured",
      rating: 4.3,
      deliveryNote: "Free delivery in 2–3 days",
      url: buildRetailerSearchUrl("Flipkart", params.query),
    },
    {
      id: "gen-amazon",
      vendor: "Amazon",
      title: `${params.query} (Bestseller Edition)`,
      priceInr: Math.round(anchor * 1.05),
      mrpInr: Math.round(anchor * 1.25),
      unitNote: "Prime Fast Delivery",
      rating: 4.4,
      deliveryNote: "Tomorrow by 10 PM",
      url: buildRetailerSearchUrl("Amazon", params.query),
    },
    {
      id: "gen-third",
      vendor: thirdVendor,
      title: `${params.query} (Value Pack / Standard)`,
      priceInr: Math.round(anchor * 1.09),
      mrpInr: Math.round(anchor * 1.25),
      unitNote: "App coupon applicable",
      rating: 4.2,
      deliveryNote: "Standard delivery",
      url: buildRetailerSearchUrl(thirdVendor, params.query),
    },
  ];

  return { offers: markLowestOffer(genericOffers), sourceMode: "curated_demo" };
}