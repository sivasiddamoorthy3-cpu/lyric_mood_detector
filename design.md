# System Design

## 1. Context
The system involves a user interacting with a React-based client mapping requests to a backend server process. The server directly integrates with an LLM. 

## 2. Component Design
### 2.1 The Dashboard Component
- Holds State: `lyrics` (string), `isLoading` (boolean), `moodResult` (object), `error` (string).
- Sub-components: 
  - `HeroSection`: Titles and descriptions.
  - `InputForm`: Multi-line textarea. Includes a "Voice/Music Input" (microphone) button with progress indicator when listening.
  - `ResultDisplay`: Mood with confidence bar and vibrant colors.
  - `MediaRecommendations`: Song list, AI lyrics, and YouTube video link buttons.
  - `ChatContext`: Multilingual chatbot with clickable in-chat video links.
  - `ModelSelector` (Internal): A logic layer in the backend that picks the best AI provider (OpenAI, Anthropic, Google, Grok) based on available API keys.

### 2.2 The Theming System
- CSS variables will be updated dynamically via React. 
- Example: If mood is 'Happy', `--primary-bg: #fff8e7; --primary-accent: #fcd34d;`.

### 2.3 API Routes
- `/api/detect-mood` (POST)
- **Input**: `{ "lyrics": "..." }`
- **Output**: `{ "mood": "Happy", "confidence": 0.95, "description": "...", "recommendations": [...], "generatedSong": "...", "videoLinks": [...] }`

- `/api/chat` (POST)
- **Input**: `{ "message": "...", "history": [...], "context": { "lyrics": "...", "mood": "..." } }`
- **Output**: `{ "reply": "..." }` — The reply text may contain YouTube URLs inline. The frontend linkifies these automatically.

## 3. Interface Definitions
```typescript
interface RecommendedSong {
    title: string;
    artist: string;
    reason: string;
}

interface VideoLink {
    title: string;
    url: string;
}

interface MoodResponse {
    mood: 'Happy' | 'Sad' | 'Angry' | 'Relaxed' | 'Energetic' | 'Romantic' | 'Unknown';
    confidence: number;
    explanation: string;
    recommendations: RecommendedSong[];
    generatedSong?: string; // Present if no similar songs found
    videoLinks: VideoLink[];
}

interface ChatMessage {
    role: 'user' | 'model';
    parts: string[];
}

interface ChatRequest {
    message: string;
    history: ChatMessage[];
    context: {
        lyrics: string;
        mood: string;
    };
}

interface ChatResponse {
    reply: string;
}
```

## 4. Data Security
No actual long-term persistence required for v1. Lyrics sent to external APIs follow standard privacy terms but are not stored in our application's database.
