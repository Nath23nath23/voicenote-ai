# VoiceNote AI

A starter MVP for a voice-to-notes web application.

## Requirements
- Node.js 18 or newer
- A modern browser (Chrome is recommended for the Web Speech API)
- Groq API key for AI note generation

## Setup
1. Extract the ZIP file.
2. Open the extracted `voicenote-ai` folder in VS Code.
3. Open a terminal in that folder and run:

   ```bash
   npm install
   ```

4. Copy `.env.example` to `.env`.
5. Add your Groq API key to `.env`:

   ```env
   GROQ_API_KEY=your_actual_key
   PORT=3000
   ```

6. Start the app:

   ```bash
   npm run dev
   ```

7. Open http://localhost:3000

## Features in this starter
- Browser speech-to-text using the Web Speech API (browser support varies).
- Manual transcript entry.
- AI summarization through the Groq API.
- Copy and download generated notes.
- Save notes in browser localStorage.

## Important
- Never share or commit your `.env` file.
- Speech recognition support and availability can vary by browser and operating system.
- Saved notes currently stay in the browser that created them; MongoDB is not configured in this starter yet.
