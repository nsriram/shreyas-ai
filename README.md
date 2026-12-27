# Shreyas.AI — Save More Money (Sarvam AI Hackathon)

Conversational and voice-enabled Indian price-comparison assistant across **Amazon India**, **Flipkart**, **Ajio**, and **BigBasket**, built with **Next.js (App Router)** + **Tailwind CSS** and ready for 1-click **Vercel** deployment.

## Sarvam Models Integrated
1. **`sarvam-105b`** (`/v2/chat/completions`): Multi-turn intent clarification, agentic function calling (`compare_vendor_prices`), and Smart Value Verdict reasoning.
2. **`saaras:v4`** (`/speech-to-text`): Multilingual & code-mixed Indian voice input with automatic language detection.
3. **`bulbul:v4-flash`** (`/text-to-speech`): Low-latency spoken recommendations in English and Indian languages.

---

## Quick Start (3 Commands)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Your Sarvam API Token
Run the interactive token configurator (creates `.env.local` automatically):
```bash
npm run setup
```
*(Alternatively, copy `.env.example` to `.env.local` manually, OR click the **API Token** button in the top-right corner of the web UI during local testing.)*

### 3. Start the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Deploying to Vercel
1. Push this folder to a GitHub repository.
2. Import the repository on [vercel.com/new](https://vercel.com/new).
3. Under **Environment Variables**, add:
   - `SARVAM_API_KEY` = your Sarvam AI subscription key from `dashboard.sarvam.ai`
   - `SERPER_API_KEY` = *(optional)* your key from `serper.dev` for live Google Shopping India prices
4. Click **Deploy**.
