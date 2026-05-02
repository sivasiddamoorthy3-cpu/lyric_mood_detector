# Technical Specification

## 1. Overview
The **Song Lyric Mood Detector** is an integrated software system that leverages Large Language Models (LLMs) to classify the dominant sentiment or mood of supplied song lyrics. It includes a responsive web interface allowing end users to interact with the model intuitively.

## 2. Architecture
- **Frontend**: Next.js App Router (React), delivering a rich, premium aesthetic with smooth micro-interactions.
- **Backend API**: Next.js Serverless Route Handlers processing the LLM calls.
- **Multi-LLM Provider Engine**: The backend abstracts LLM calls into a "provider" architecture. It checks for `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `XAI_API_KEY` (Grok), and `GOOGLE_API_KEY`, using a prioritized failover system. This ensures that even if one API hits a quota limit, the app continues to function.
- **Speech-to-Text (STT)**: The system supports real-time lyrics capturing from playing music or singing, sending audio chunks or local browser transcription back into the main detection workflow.
- **Model Architecture**: The model receives prompt-engineered text containing the song lyrics and instructions to analyze the emotional tone, returning structured JSON containing the detected mood.

## 3. Data Flow
1. User enters lyrics into the web application's text area and clicks a submission button.
2. Web UI initiates a POST request to the Next.js `/api/detect-mood` endpoint with the lyrics payload.
3. The server endpoint formulates a system prompt ensuring the LLM acts as an expert music emotion analyst.
4. The LLM (Gemini API) processes the prompt and returns a defined mood category and confidence.
5. API endpoint returns this structured JSON payload to the Frontend.
6. The payload now includes a list of similar songs or an AI-generated newly written song (if no similar match exists), plus YouTube links.
7. The frontend parsing logic dynamically changes the UI's visual theme globally using React state or CSS variables depending on the result (e.g., blue for sad, energetic red for angry, warm yellow for happy) and displays the recommended songs/videos.
8. The user can optionally interact with an embedded chatbot component which uses a separate `/api/chat` route to talk to the AI, maintaining conversation history to discuss the lyrics and meaning.
9. The chatbot supports songs from all languages (Telugu, Hindi, Tamil, Kannada, Malayalam, English, etc.) and embeds clickable YouTube video links directly within its chat responses. The frontend auto-detects URLs in the AI reply text and renders them as clickable hyperlinks.

## 4. Dependencies
- Next.js 14+ / React 18+
- `@google/genai` (or similar SDK)
- `framer-motion` for premium micro-animations
- Built-in Vanilla CSS (or Tailwind if configured, but preferring Vanilla CSS rules per instructions)
