# ULTRON — Orb UI + AI Chat Foundation

A futuristic holographic orb interface built with Next.js, Three.js and MediaPipe hand tracking, now with an initial server-side Gemini chat integration.

## Current features

- Original Three.js holographic orb and mouse/touch controls.
- Optional webcam hand tracking through MediaPipe.
- ULTRON chat panel powered by Gemini 2.5 Flash.
- Recent chat history saved locally in the current browser (up to 30 messages).
- Server-side API key handling; the Gemini key is never sent to browser code.

## Requirements

- Node.js 20.9 or newer (recommended for the current Next.js version).
- A Gemini API key from Google AI Studio.

## Run locally

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a local environment file by copying `.env.example` to `.env.local`.

3. Add your key to `.env.local`:

   ```env
   GEMINI_API_KEY=your_key_here
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Open http://localhost:3000.

The chat panel is opened with the **OPEN COMMS** button. If no API key is configured, the orb still loads but AI chat returns a setup message.

## Deploy

Deploy this repository as a Next.js project on Vercel. Add `GEMINI_API_KEY` under the project's Environment Variables, then redeploy. Do not put secrets in `NEXT_PUBLIC_*` variables and do not commit `.env.local`.

## Current limitations / next milestones

This is a foundation, not the complete assistant described in the original project brief. The following are not implemented yet:

- ElevenLabs text-to-speech and spoken assistant replies.
- Microphone speech recognition and wake phrase.
- Persistent, editable server-side memory (chat history is browser-local only).
- Google OAuth, Calendar and YouTube account integrations.
- Meeting transcription and summaries.
- Morning news / market brief.
- PWA installation polish and production deployment verification.

Google integrations should begin with minimum read-only scopes. Any calendar event creation or YouTube posting should require a clear user confirmation. Review OAuth scopes and API costs before enabling integrations.

## Existing orb controls

- Drag to spin; scroll or pinch to zoom.
- Press `G` to toggle webcam gestures.
- Press `R` to reset.
- Press `+` / `-` to zoom.

## License

See the original project's MIT license.
