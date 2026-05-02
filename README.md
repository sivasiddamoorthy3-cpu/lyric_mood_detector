<p align="center">
  <h1 align="center">🎵 Lyric Mood Detector</h1>
  <p align="center">
    <strong>AI-Powered Song Mood Analysis & Music Discovery Platform</strong>
  </p>
  <p align="center">
    Detect the emotional mood of any song from its lyrics using multi-provider AI models.<br/>
    Get song recommendations, AI-generated lyrics, YouTube video links, and chat with an intelligent music assistant.
  </p>
  <p align="center">
    <img src="https://img.shields.io/badge/Python-3.10+-blue?logo=python&logoColor=white" alt="Python"/>
    <img src="https://img.shields.io/badge/FastAPI-0.100+-009688?logo=fastapi&logoColor=white" alt="FastAPI"/>
    <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" alt="React"/>
    <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" alt="TypeScript"/>
    <img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite"/>
  </p>
</p>

---

## 📑 Table of Contents

- [Overview](#-overview)
- [Key Features](#-key-features)
- [Architecture](#-architecture)
  - [High-Level Architecture](#high-level-architecture)
  - [Data Flow](#data-flow)
  - [Multi-LLM Provider Failover](#multi-llm-provider-failover)
  - [Frontend Component Architecture](#frontend-component-architecture)
  - [Dynamic Theming System](#dynamic-theming-system)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Prerequisites](#-prerequisites)
- [Installation & Setup](#-installation--setup)
  - [1. Clone the Repository](#1-clone-the-repository)
  - [2. Backend Setup](#2-backend-setup)
  - [3. Frontend Setup](#3-frontend-setup)
- [Running the Application](#-running-the-application)
- [API Reference](#-api-reference)
- [Environment Variables](#-environment-variables)
- [Mood Themes](#-mood-themes)
- [Screenshots & Demo](#-screenshots--demo)
- [Future Enhancements](#-future-enhancements)
- [Contributing](#-contributing)
- [License](#-license)

---

## 🌟 Overview

**Lyric Mood Detector** is a full-stack AI-powered web application that analyzes song lyrics and detects their dominant emotional mood. The system leverages multiple Large Language Models (LLMs) through a sophisticated failover engine to classify lyrics into categories such as **Happy**, **Sad**, **Angry**, **Relaxed**, **Energetic**, and **Romantic**.

Beyond mood detection, the platform provides:
- 🎤 **Real-time voice/audio lyrics capture** using browser Speech-to-Text and backend AI transcription
- 🎵 **Similar song recommendations** based on detected mood and lyrical themes
- ✨ **AI-generated original lyrics** when no similar songs are found
- 🎬 **YouTube video recommendations** for mood-matching music
- 💬 **Multilingual AI chatbot** for interactive music discussions with embedded YouTube links
- 🎨 **Dynamic UI theming** that morphs colors, gradients, and animations to match the detected mood

---

## ✨ Key Features

| Feature | Description |
|---------|-------------|
| **Mood Detection Engine** | Classifies lyrics into 7 mood categories with confidence scores |
| **Multi-LLM Failover** | Automatically switches between Ollama, OpenAI, Anthropic, Google Gemini, and X-AI Grok |
| **Voice/Music Input** | Sing or play a song — the app captures audio and transcribes lyrics in real-time |
| **Song Recommendations** | Suggests up to 3 similar songs with artist and reasoning |
| **AI Song Generation** | Generates new original lyrics matching the detected mood when no similar songs exist |
| **YouTube Video Links** | Provides direct YouTube search links for mood-matching music videos |
| **Multilingual Chatbot** | Interactive AI music assistant supporting Telugu, Hindi, Tamil, Kannada, Malayalam, English, and more |
| **Dynamic Mood Theming** | Entire UI dynamically changes colors, gradients, and animations based on detected mood |
| **Glassmorphism Design** | Premium frosted-glass UI with smooth micro-animations powered by Framer Motion |
| **Responsive Layout** | Fully responsive design that works on desktop, tablet, and mobile |

---

## 🏗 Architecture

### High-Level Architecture

```mermaid
graph TB
    subgraph Client["🖥️ Frontend (React + Vite + TypeScript)"]
        UI["App.tsx<br/>Main Dashboard"]
        InputForm["Input Form<br/>(Lyrics Textarea + Mic Button)"]
        ResultDisplay["Result Display<br/>(Mood + Confidence + Recommendations)"]
        ChatPanel["Chat Panel<br/>(Floating Chatbot UI)"]
        ThemeEngine["Dynamic Theme Engine<br/>(CSS Variables)"]
        SpeechAPI["Web Speech API<br/>(Real-time Transcription)"]
    end

    subgraph Server["⚙️ Backend (FastAPI + Python)"]
        API["FastAPI Server<br/>(Port 8000)"]
        MoodEndpoint["/api/detect-mood"]
        ChatEndpoint["/api/chat"]
        TranscribeEndpoint["/api/transcribe"]
        LLMRouter["Multi-LLM Router<br/>(Priority + Failover)"]
    end

    subgraph Providers["☁️ AI Providers"]
        Ollama["🦙 Ollama<br/>(Local - phi3/gpt-oss)"]
        OpenAI["🟢 OpenAI<br/>(GPT-4o-mini / Whisper)"]
        Anthropic["🟣 Anthropic<br/>(Claude 3.5 Sonnet)"]
        Google["🔵 Google<br/>(Gemini 1.5 Flash)"]
        Grok["⚡ X-AI<br/>(Grok Beta)"]
    end

    UI --> InputForm
    UI --> ResultDisplay
    UI --> ChatPanel
    UI --> ThemeEngine

    InputForm -->|"POST /api/detect-mood"| MoodEndpoint
    InputForm -->|"Audio Blob"| TranscribeEndpoint
    InputForm -->|"Real-time Words"| SpeechAPI
    ChatPanel -->|"POST /api/chat"| ChatEndpoint

    MoodEndpoint --> LLMRouter
    ChatEndpoint --> LLMRouter
    TranscribeEndpoint --> OpenAI
    TranscribeEndpoint --> Google

    LLMRouter -->|"Priority 1"| Ollama
    LLMRouter -->|"Priority 2"| OpenAI
    LLMRouter -->|"Priority 3"| Anthropic
    LLMRouter -->|"Priority 4"| Google
    LLMRouter -->|"Priority 5"| Grok

    MoodEndpoint -->|"JSON Response"| ResultDisplay
    ResultDisplay -->|"data-mood attribute"| ThemeEngine
    ChatEndpoint -->|"Reply with YouTube links"| ChatPanel

    style Client fill:#1e293b,stroke:#3b82f6,color:#f8fafc
    style Server fill:#064e3b,stroke:#10b981,color:#ecfdf5
    style Providers fill:#4c1d95,stroke:#8b5cf6,color:#f5f3ff
```

### Data Flow

```mermaid
sequenceDiagram
    participant User
    participant Frontend as React Frontend
    participant Backend as FastAPI Backend
    participant LLMRouter as Multi-LLM Router
    participant Provider as AI Provider

    Note over User,Provider: 🎤 Lyrics Input Flow
    User->>Frontend: Enter/Paste lyrics OR Sing/Play song
    
    alt Voice/Audio Input
        Frontend->>Frontend: Web Speech API (real-time transcript)
        Frontend->>Backend: POST /api/transcribe (audio blob)
        Backend->>Provider: OpenAI Whisper / Gemini
        Provider-->>Backend: Transcribed text
        Backend-->>Frontend: TranscriptionResponse
        Frontend->>Frontend: Populate lyrics textarea
    end

    Note over User,Provider: 🔍 Mood Detection Flow
    User->>Frontend: Click "Detect Mood"
    Frontend->>Backend: POST /api/detect-mood {lyrics}
    Backend->>LLMRouter: generate_content_multi(prompt)
    
    loop Failover Loop
        LLMRouter->>Provider: Try provider (with 3x retry on rate limit)
        alt Success
            Provider-->>LLMRouter: Raw text response
        else Rate Limited (429)
            LLMRouter->>LLMRouter: Wait & retry (5s, 10s, 15s)
        else Invalid Key
            LLMRouter->>LLMRouter: Mark provider as broken, try next
        end
    end

    LLMRouter-->>Backend: AI generated text
    Backend->>Backend: Parse JSON (strip markdown fences)
    Backend-->>Frontend: MoodResponse JSON
    Frontend->>Frontend: Update UI theme via CSS variables
    Frontend->>Frontend: Display mood, confidence, recommendations

    Note over User,Provider: 💬 Chat Flow
    User->>Frontend: Type chat message
    Frontend->>Backend: POST /api/chat {message, history, context}
    Backend->>LLMRouter: chat_multi(message, history, context)
    LLMRouter->>Provider: Send with system prompt + history
    Provider-->>LLMRouter: Chat reply (with YouTube URLs)
    LLMRouter-->>Backend: Reply text
    Backend-->>Frontend: ChatResponse {reply}
    Frontend->>Frontend: Linkify YouTube URLs in reply
    Frontend->>Frontend: Render clickable links in chat bubble
```

### Multi-LLM Provider Failover

```mermaid
flowchart TD
    Start["🚀 Generation Request"] --> CheckOllama{"Ollama<br/>Available?"}
    
    CheckOllama -->|Yes| TryOllama["Try Ollama<br/>(Local Model)"]
    CheckOllama -->|No/Broken| CheckOpenAI{"OpenAI Key<br/>Available?"}
    
    TryOllama -->|Success| Return["✅ Return Response"]
    TryOllama -->|Fail| CheckOpenAI
    
    CheckOpenAI -->|Yes| TryOpenAI["Try OpenAI<br/>(GPT-4o-mini)"]
    CheckOpenAI -->|No/Broken| CheckAnthropic{"Anthropic Key<br/>Available?"}
    
    TryOpenAI -->|Success| Return
    TryOpenAI -->|Rate Limited| RetryOpenAI{"Retry<br/>(3 attempts)"}
    TryOpenAI -->|Invalid Key| MarkBrokenOAI["Mark OpenAI Broken"] --> CheckAnthropic
    RetryOpenAI -->|Exhausted| CheckAnthropic
    RetryOpenAI -->|Success| Return
    
    CheckAnthropic -->|Yes| TryAnthropic["Try Anthropic<br/>(Claude 3.5 Sonnet)"]
    CheckAnthropic -->|No/Broken| CheckGoogle{"Google Key<br/>Available?"}
    
    TryAnthropic -->|Success| Return
    TryAnthropic -->|Fail| CheckGoogle
    
    CheckGoogle -->|Yes| TryGoogle["Try Google<br/>(Gemini 1.5 Flash)"]
    CheckGoogle -->|No/Broken| CheckGrok{"X-AI Key<br/>Available?"}
    
    TryGoogle -->|Success| Return
    TryGoogle -->|Fail| CheckGrok
    
    CheckGrok -->|Yes| TryGrok["Try Grok<br/>(Grok Beta)"]
    CheckGrok -->|No| Error["❌ No Providers Available"]
    
    TryGrok -->|Success| Return
    TryGrok -->|Fail| Error

    style Start fill:#3b82f6,color:#fff
    style Return fill:#10b981,color:#fff
    style Error fill:#ef4444,color:#fff
```

### Frontend Component Architecture

```mermaid
graph TD
    App["App.tsx<br/>(Root Component)"]
    
    App --> Hero["HeroSection<br/>Title + Description"]
    App --> MainContent["Main Content<br/>(Responsive Grid)"]
    App --> ChatFAB["Chat FAB Button<br/>(Floating Action Button)"]
    App --> ChatPanelComp["Chat Panel<br/>(Glassmorphism Overlay)"]
    
    MainContent --> InputCard["Input Card"]
    MainContent --> ResultCard["Result Card"]
    
    InputCard --> Textarea["Lyrics Textarea"]
    InputCard --> ButtonGroup["Button Group"]
    InputCard --> LiveTranscript["Live Transcript Preview"]
    InputCard --> ErrorMsg["Error Message"]
    
    ButtonGroup --> DetectBtn["Detect Mood Button"]
    ButtonGroup --> MicBtn["Microphone Button"]
    
    MicBtn --> SpeechRecog["SpeechRecognition API"]
    MicBtn --> MediaRecorder["MediaRecorder API"]
    
    ResultCard --> MoodDisplay["Mood Display<br/>(Large Text)"]
    ResultCard --> ConfidenceBar["Confidence Bar<br/>(Animated)"]
    ResultCard --> Explanation["Mood Explanation"]
    ResultCard --> Recommendations["Recommendations Section"]
    
    Recommendations --> SimilarSongs["Similar Songs List"]
    Recommendations --> GeneratedLyrics["AI-Generated Lyrics"]
    Recommendations --> VideoLinks["YouTube Video Links"]
    
    ChatPanelComp --> ChatHeader["Chat Header"]
    ChatPanelComp --> ChatMessages["Chat Messages"]
    ChatPanelComp --> ChatInputRow["Chat Input Row"]
    
    ChatMessages --> UserBubble["User Bubble"]
    ChatMessages --> ModelBubble["Model Bubble<br/>(with linkified URLs)"]
    ChatMessages --> TypingIndicator["Typing Indicator"]

    style App fill:#3b82f6,color:#fff
    style InputCard fill:#1e293b,stroke:#3b82f6,color:#f8fafc
    style ResultCard fill:#1e293b,stroke:#10b981,color:#f8fafc
    style ChatPanelComp fill:#1e293b,stroke:#8b5cf6,color:#f8fafc
```

### Dynamic Theming System

```mermaid
graph LR
    MoodResult["Detected Mood"] --> SetAttr["Set data-mood<br/>attribute on html"]
    
    SetAttr --> Happy["data-mood='Happy'<br/>🌞 Warm Yellow/Orange"]
    SetAttr --> Sad["data-mood='Sad'<br/>💙 Deep Blue"]
    SetAttr --> Angry["data-mood='Angry'<br/>🔴 Dark Red"]
    SetAttr --> Relaxed["data-mood='Relaxed'<br/>🍃 Forest Green"]
    SetAttr --> Energetic["data-mood='Energetic'<br/>💜 Vibrant Purple"]
    SetAttr --> Romantic["data-mood='Romantic'<br/>💗 Rose Pink"]
    
    Happy --> CSSVars["CSS Variables Update<br/>--bg-gradient-start<br/>--bg-gradient-end<br/>--accent-color<br/>--text-primary<br/>--card-bg"]
    Sad --> CSSVars
    Angry --> CSSVars
    Relaxed --> CSSVars
    Energetic --> CSSVars
    Romantic --> CSSVars
    
    CSSVars --> UIUpdate["Smooth 1s CSS Transition<br/>Entire UI Morphs"]

    style Happy fill:#f59e0b,color:#422006
    style Sad fill:#3b82f6,color:#e0e7ff
    style Angry fill:#ef4444,color:#fee2e2
    style Relaxed fill:#10b981,color:#ecfdf5
    style Energetic fill:#8b5cf6,color:#f5f3ff
    style Romantic fill:#ec4899,color:#fce7f3
```

---

## 🛠 Tech Stack

### Backend

| Technology | Purpose |
|-----------|---------|
| **Python 3.10+** | Core programming language |
| **FastAPI** | High-performance async web framework |
| **Uvicorn** | ASGI server |
| **google-genai** | Google Gemini AI SDK |
| **openai** | OpenAI GPT & Whisper SDK |
| **anthropic** | Anthropic Claude SDK |
| **httpx** | Async HTTP client (for Ollama) |
| **Pydantic** | Request/response data validation |
| **python-dotenv** | Environment variable management |
| **python-multipart** | File upload handling (audio) |

### Frontend

| Technology | Purpose |
|-----------|---------|
| **React 19** | UI component library |
| **TypeScript 5.9** | Type-safe JavaScript |
| **Vite 8** | Lightning-fast build tool & dev server |
| **Framer Motion** | Premium micro-animations & transitions |
| **Lucide React** | Beautiful icon library |
| **Vanilla CSS** | Custom styling with CSS variables for dynamic theming |
| **Web Speech API** | Browser-native real-time speech recognition |
| **MediaRecorder API** | Audio recording for backend transcription |

---

## 📂 Project Structure

```
lyric_mood_detector/
├── 📁 backend/                      # Python FastAPI backend
│   ├── main.py                      # Main server with all API endpoints & LLM logic
│   ├── requirements.txt             # Python dependencies
│   ├── test_api.py                  # Simple API test script
│   ├── .env                         # Environment variables (API keys)
│   └── 📁 venv/                     # Python virtual environment
│
├── 📁 frontend/                     # React + TypeScript frontend
│   ├── index.html                   # HTML entry point (with SEO meta tags)
│   ├── package.json                 # Node.js dependencies & scripts
│   ├── vite.config.ts               # Vite configuration
│   ├── tsconfig.json                # TypeScript configuration
│   ├── tsconfig.app.json            # App TypeScript config
│   ├── tsconfig.node.json           # Node TypeScript config
│   ├── eslint.config.js             # ESLint configuration
│   ├── 📁 public/                   # Static assets
│   ├── 📁 src/
│   │   ├── main.tsx                 # React entry point
│   │   ├── App.tsx                  # Main application component (681 lines)
│   │   ├── index.css                # Global styles with mood themes (832 lines)
│   │   └── vite-env.d.ts            # Vite type declarations
│   └── 📁 node_modules/            # Node.js dependencies
│
├── business_requirements.md         # Detailed business requirements
├── proposal.md                      # Project proposal document
├── spec.md                          # Technical specification
├── design.md                        # System design document
├── tasks.md                         # Project task tracker
└── README.md                        # This file
```

---

## 📋 Prerequisites

Before running the application, ensure you have the following installed:

| Requirement | Version | Purpose |
|------------|---------|---------|
| **Python** | 3.10 or higher | Backend runtime |
| **Node.js** | 18 or higher | Frontend runtime |
| **npm** | 9 or higher | Package manager |
| **Git** | Latest | Version control |

### AI Provider (At Least One Required)

You need **at least one** of the following AI providers configured:

| Provider | How to Get API Key | Model Used |
|----------|-------------------|------------|
| **Ollama** (Local) | [Install Ollama](https://ollama.ai) and pull a model | `phi3:latest` or custom |
| **Google Gemini** | [Google AI Studio](https://aistudio.google.com/app/apikey) | `gemini-1.5-flash` |
| **OpenAI** | [OpenAI Platform](https://platform.openai.com/api-keys) | `gpt-4o-mini` + `whisper-1` |
| **Anthropic** | [Anthropic Console](https://console.anthropic.com/) | `claude-3-5-sonnet-20241022` |
| **X-AI (Grok)** | [X-AI Console](https://console.x.ai/) | `grok-beta` |

---

## 🚀 Installation & Setup

### 1. Clone the Repository

```bash
git clone https://github.com/your-username/lyric_mood_detector.git
cd lyric_mood_detector
```

### 2. Backend Setup

```bash
# Navigate to backend directory
cd backend

# Create a Python virtual environment
python -m venv venv

# Activate the virtual environment
# On Windows (PowerShell):
.\venv\Scripts\Activate.ps1

# On Windows (CMD):
.\venv\Scripts\activate.bat

# On macOS/Linux:
source venv/bin/activate

# Install Python dependencies
pip install -r requirements.txt
```

#### Configure Environment Variables

Create or edit the `.env` file inside the `backend/` directory:

```env
# ===== AI Provider API Keys =====
# At least ONE provider is required. The system uses prioritized failover.

# Google Gemini (Priority 4)
GOOGLE_API_KEY="your-google-api-key-here"

# OpenAI (Priority 2) - Also enables Whisper audio transcription
OPENAI_API_KEY="your-openai-api-key-here"

# Anthropic Claude (Priority 3)
ANTHROPIC_API_KEY="your-anthropic-api-key-here"

# X-AI Grok (Priority 5)
XAI_API_KEY="your-xai-api-key-here"

# ===== Local AI (Ollama) =====
# Priority 1 - Requires Ollama installed and running locally
OLLAMA_MODEL="phi3:latest"
```

> **💡 Tip:** If using Ollama locally, install it from [ollama.ai](https://ollama.ai) and pull a model:
> ```bash
> ollama pull phi3:latest
> # OR for better quality:
> ollama pull llama3:8b
> ```

### 3. Frontend Setup

```bash
# Navigate to frontend directory (from project root)
cd frontend

# Install Node.js dependencies
npm install
```

---

## ▶️ Running the Application

You need **two terminal windows** — one for the backend server and one for the frontend dev server.

### Terminal 1: Start the Backend

```bash
cd lyric_mood_detector/backend

# Activate virtual environment
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# macOS/Linux:
source venv/bin/activate

# Start FastAPI server
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

You should see output like:

```
Initializing AI provider clients...
Ollama available. Models: ['phi3:latest']
Clients initialized: ['google', 'ollama']
INFO:     Uvicorn running on http://0.0.0.0:8000
INFO:     Started reloader process
```

### Terminal 2: Start the Frontend

```bash
cd lyric_mood_detector/frontend

# Start Vite dev server
npm run dev
```

You should see output like:

```
  VITE v8.x.x  ready in Xms

  ➜  Local:   http://localhost:5173/
  ➜  Network: http://192.168.x.x:5173/
```

### Open the App

🌐 Navigate to **http://localhost:5173** in your browser.

---

## 📡 API Reference

The backend exposes three REST API endpoints:

### `POST /api/detect-mood`

Analyzes lyrics and returns the detected mood with recommendations.

**Request:**
```json
{
  "lyrics": "I'm walking on sunshine, whoa..."
}
```

**Response:**
```json
{
  "mood": "Happy",
  "confidence": 0.95,
  "explanation": "The lyrics convey a strong sense of joy and excitement...",
  "recommendations": [
    {
      "title": "Happy",
      "artist": "Pharrell Williams",
      "reason": "Shares the same upbeat, joyful energy and celebratory tone"
    }
  ],
  "generatedSong": null,
  "videoLinks": [
    {
      "title": "Happy Upbeat Music",
      "url": "https://www.youtube.com/results?search_query=happy+upbeat+music"
    }
  ]
}
```

### `POST /api/chat`

Interactive multilingual chatbot for music discussions.

**Request:**
```json
{
  "message": "Suggest me some Telugu sad songs",
  "history": [
    {
      "role": "user",
      "parts": ["Hello"]
    },
    {
      "role": "model",
      "parts": ["Hi! How can I help you with music today?"]
    }
  ],
  "context": {
    "lyrics": "...",
    "mood": "Sad"
  }
}
```

**Response:**
```json
{
  "reply": "Here are some beautiful Telugu sad songs:\n\n1. [Nee Kannu Neeli Samudram - Uppena](https://www.youtube.com/results?search_query=Nee+Kannu+Neeli+Samudram+Uppena+official+video) 🎵\n..."
}
```

### `POST /api/transcribe`

Transcribes audio files using OpenAI Whisper or Google Gemini.

**Request:** `multipart/form-data` with an audio file field named `file`

**Response:**
```json
{
  "text": "I'm walking on sunshine and don't it feel good..."
}
```

---

## 🔐 Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `GOOGLE_API_KEY` | No* | Google Gemini API key |
| `GEMINI_API_KEY` | No* | Alias for `GOOGLE_API_KEY` |
| `OPENAI_API_KEY` | No* | OpenAI API key (enables GPT-4o-mini + Whisper) |
| `ANTHROPIC_API_KEY` | No* | Anthropic Claude API key |
| `XAI_API_KEY` | No* | X-AI Grok API key |
| `OLLAMA_MODEL` | No | Ollama model name (default: `phi3:latest`) |

> **\* At least one provider must be configured** for the application to function.

### Provider Priority Order

```
1. Ollama (Local)  →  2. OpenAI  →  3. Anthropic  →  4. Google Gemini  →  5. X-AI Grok
```

The system automatically detects available providers on startup and uses the highest-priority available provider. If a provider fails (rate limit, invalid key), it automatically falls back to the next one.

---

## 🎨 Mood Themes

The application dynamically changes its entire visual theme based on the detected mood:

| Mood | Background | Accent | Visual Feel |
|------|-----------|--------|-------------|
| 🌞 **Happy** | Warm orange → Yellow | `#f59e0b` Amber | Bright, warm, sunshine |
| 💙 **Sad** | Deep navy → Dark blue | `#3b82f6` Blue | Cool, melancholic, deep |
| 🔴 **Angry** | Dark crimson → Black-red | `#ef4444` Red | Intense, dark, fierce |
| 🍃 **Relaxed** | Forest green → Teal | `#10b981` Emerald | Calm, natural, peaceful |
| 💜 **Energetic** | Deep violet → Indigo | `#8b5cf6` Purple | Vibrant, electric, dynamic |
| 💗 **Romantic** | Deep rose → Burgundy | `#ec4899` Pink | Warm, passionate, dreamy |
| 🌙 **Default** | Slate dark → Navy | `#3b82f6` Blue | Sleek, modern, neutral |

All transitions use a smooth `1s ease-in-out` CSS transition for a premium feel.

---

## 🖼 Screenshots & Demo

### How to Use

1. **Paste Lyrics** — Type or paste song lyrics into the text area
2. **Or Use Voice** — Click the 🎤 microphone button to sing or play a song
3. **Detect Mood** — Click "Detect Mood" to analyze the lyrics
4. **View Results** — See the detected mood, confidence score, similar songs, and video links
5. **Chat with AI** — Click the floating chat button to discuss music with the AI assistant

---

## 🔮 Future Enhancements

- [ ] Refactor backend to support a multi-provider LLM strategy with full abstraction layer
- [ ] Install new SDKs for additional providers
- [ ] Create a unified LLM abstraction layer with automatic key discovery
- [ ] Implement Speech-to-Text in the frontend for "sing or play" capture improvements
- [ ] Add microphone UI component with advanced "listening" feedback
- [ ] Test failure-to-success failover from rate-limited providers
- [ ] Add history tracking for recently analyzed songs
- [ ] Support playlist-based mood analysis
- [ ] Add export/share functionality for mood results

---

## 🤝 Contributing

Contributions are welcome! Here's how to get started:

1. **Fork** the repository
2. **Create** a feature branch: `git checkout -b feature/amazing-feature`
3. **Commit** your changes: `git commit -m 'Add amazing feature'`
4. **Push** to the branch: `git push origin feature/amazing-feature`
5. **Open** a Pull Request

### Development Tips

- Backend hot-reloads with `--reload` flag in uvicorn
- Frontend hot-reloads automatically via Vite HMR
- Use `test_api.py` to quickly test the mood detection endpoint
- Check the browser console for speech recognition and transcription logs

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).

---

<p align="center">
  Made with ❤️ using AI-powered mood detection
</p>
