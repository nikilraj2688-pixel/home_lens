# HomeLens — AI Property Condition Assessment

HomeLens is a single-page web app that turns property photos and an address into an editable, evidence-backed inspection report **draft**.

> **Disclaimer:** AI-assisted drafts only. Never a substitute for a licensed property inspection.

## Setup & Running Locally

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure `.env`:**
   Open `.env` in the project root, choose `AI_PROVIDER` (`groq` or `openrouter`), and paste your key(s):
   ```env
   AI_PROVIDER=groq
   GROQ_API_KEY=gsk_your_key_here
   GROQ_MODEL=qwen/qwen3.8-27b
   OPENROUTER_API_KEY=sk-or-your_key_here
   OPENROUTER_MODEL=meta-llama/llama-3.2-11b-vision-instruct:free
   ```
   If both keys are set and the active provider hits a rate/daily limit (`429`), HomeLens automatically falls back to the other provider.

3. **Build and start HomeLens on a single port:**
   ```bash
   npm start
   ```
   Then open `http://localhost:3001` in your browser.

## Security Warning
- **Never commit `.env`** to version control (it is listed in `.gitignore`).
- **Never deploy with your API key in frontend code.** All AI requests are handled by the Express server (`server.js`) at `POST /api/analyze`, so your keys stay on the server.
