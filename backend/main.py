from fastapi import FastAPI, HTTPException, UploadFile, File
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
from google import genai
import openai
import anthropic
import os
import json
import asyncio
import traceback
import tempfile
import shutil
import httpx
from dotenv import load_dotenv
from typing import List, Optional, Any

load_dotenv()

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ----- Provider Clients Init -----

clients = {}

def get_google_client():
    key = os.getenv("GOOGLE_API_KEY") or os.getenv("GEMINI_API_KEY")
    if key:
        return genai.Client(api_key=key)
    return None

def get_openai_client():
    key = os.getenv("OPENAI_API_KEY")
    if key:
        return openai.AsyncOpenAI(api_key=key)
    return None

def get_anthropic_client():
    key = os.getenv("ANTHROPIC_API_KEY")
    if key:
        return anthropic.AsyncAnthropic(api_key=key)
    return None

def get_grok_client():
    key = os.getenv("XAI_API_KEY")
    if key:
        # X-AI uses OpenAI-compatible base URL
        return openai.AsyncOpenAI(api_key=key, base_url="https://api.x.ai/v1")
    return None

async def call_ollama(prompt: str, system_prompt: str = None) -> str:
    """Calls local Ollama API for generation."""
    url = "http://localhost:11434/api/generate"
    model = os.getenv("OLLAMA_MODEL", "phi3:latest")
    
    payload = {
        "model": model,
        "prompt": f"{system_prompt}\n\n{prompt}" if system_prompt else prompt,
        "stream": False,
        "options": {
            "temperature": 0.7
        }
    }
    
    try:
        async with httpx.AsyncClient(timeout=300.0) as client:
            print(f"Calling Ollama ({model})...")
            response = await client.post(url, json=payload)
            response.raise_for_status()
            data = response.json()
            result = data.get("response", "")
            print(f"Ollama response received ({len(result)} chars)")
            return result
    except Exception as e:
        print(f"Ollama call failed: {e}")
        raise e

# Refresh clients
def refresh_clients():
    global clients
    print("Initializing AI provider clients...")
    try: clients["google"] = get_google_client()
    except Exception as e: print(f"Google client init failed: {e}")
    
    try: clients["openai"] = get_openai_client()
    except Exception as e: print(f"OpenAI client init failed: {e}")
    
    try: clients["anthropic"] = get_anthropic_client()
    except Exception as e: print(f"Anthropic client init failed: {e}")
    
    try: clients["grok"] = get_grok_client()
    except Exception as e: print(f"Grok client init failed: {e}")
    
    # Check if Ollama is running locally
    try:
        import httpx as _httpx
        resp = _httpx.get("http://localhost:11434/api/tags", timeout=3.0)
        if resp.status_code == 200:
            clients["ollama"] = True  # marker - actual calls go through call_ollama()
            models = [m.get("name", "?") for m in resp.json().get("models", [])]
            print(f"Ollama available. Models: {models}")
    except Exception as e:
        print(f"Ollama not available: {e}")
    
    print(f"Clients initialized: {[k for k,v in clients.items() if v]}")

refresh_clients()


# ----- Multi-LLM Routing/Failover Logic -----

async def generate_content_multi(prompt: str, system_prompt: str = None) -> str:
    """Tries available providers in priority order with failover."""
    
    # Priority order
    provider_priority = ["ollama", "openai", "anthropic", "google", "grok"]
    
    last_error = None
    for provider_name in provider_priority:
        if provider_name in _broken_providers:
            continue
            
        client = clients.get(provider_name)
        if not client:
            continue
            
        print(f"Attempting generation with provider: {provider_name}")
        
        # Internal retry for each provider on rate limit
        for attempt in range(3):
            try:
                if provider_name == "google":
                    full_prompt = (system_prompt + "\n\n" + prompt) if system_prompt else prompt
                    response = await asyncio.to_thread(
                        client.models.generate_content, 
                        model="gemini-1.5-flash", 
                        contents=full_prompt
                    )
                    return response.text
                    
                elif provider_name == "openai" or provider_name == "grok":
                    model_name = "gpt-4o-mini" if provider_name == "openai" else "grok-beta"
                    messages = []
                    if system_prompt:
                        messages.append({"role": "system", "content": system_prompt})
                    messages.append({"role": "user", "content": prompt})
                    
                    response = await client.chat.completions.create(
                        model=model_name,
                        messages=messages,
                        temperature=0.7
                    )
                    return response.choices[0].message.content
                    
                elif provider_name == "anthropic":
                    messages = [{"role": "user", "content": prompt}]
                    response = await client.messages.create(
                        model="claude-3-5-sonnet-20241022",
                        max_tokens=2048,
                        system=system_prompt or "",
                        messages=messages
                    )
                    return response.content[0].text
                
                elif provider_name == "ollama":
                    return await call_ollama(prompt, system_prompt)
                    
            except Exception as e:
                error_msg = str(e)
                # If rate limited, wait and retry
                if "429" in error_msg or "quota" in error_msg.lower() or "rate" in error_msg.lower():
                    wait_time = (attempt + 1) * 5
                    print(f"Provider {provider_name} rate limited. Retrying in {wait_time}s (Attempt {attempt+1}/3)...")
                    await asyncio.sleep(wait_time)
                    continue
                # If key is invalid or expired, don't retry, mark as broken and move to next provider
                elif "expired" in error_msg.lower() or "invalid" in error_msg.lower() or "API_KEY_INVALID" in error_msg:
                    print(f"⚠️  Provider {provider_name} API Key is INVALID or EXPIRED. Marking as broken.")
                    _broken_providers.add(provider_name)
                    last_error = e
                    break
                else:
                    print(f"Provider {provider_name} failed with non-rate-limit error: {e}")
                    last_error = e
                    break # Don't retry non-rate-limit errors
        else:
            # If we exhausted retries for this provider
            last_error = Exception(f"Provider {provider_name} exhausted all retries due to quota/rate limit")
            continue
            
    if last_error:
        raise last_error
    raise Exception("No active AI providers found. Please check your .env file for API keys.")


async def chat_multi(message: str, history: List[Any], context: dict) -> str:
    """Multi-provider chat with history."""
    
    system_prompt = (
        "You are a friendly, knowledgeable multilingual music expert chatbot embedded in a Lyric Mood Detector app. "
        "You are fluent in ALL languages including Telugu, Hindi, Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, English, Spanish, Korean, Japanese, and more. "
        "You can discuss songs from any language, any movie, any genre, and any era.\n\n"
    )

    if context.get("lyrics"):
        system_prompt += f"=== Song Lyrics ===\n{context['lyrics']}\n\n"
    if context.get("mood"):
        system_prompt += f"=== Detected Mood ===\n{context['mood']}\n\n"

    system_prompt += (
        "IMPORTANT RULES:\n"
        "1. When you recommend or mention any song, ALWAYS include a direct YouTube search link so the user can find it. "
        "Format: [Song Title - Artist](https://www.youtube.com/results?search_query=Song+Title+Artist+official+video)\n"
        "2. When the user asks for songs in a specific language (e.g., Telugu, Hindi, Tamil), provide songs from that language's film industry or independent music scene.\n"
        "3. Always provide at least 2-3 YouTube links when recommending songs.\n"
        "4. Use emojis sparingly to keep it fun. 🎵\n"
        "5. If the user writes in a non-English language, respond in that same language but keep YouTube links in English URL format.\n"
        "6. If the user asks about unrelated topics, gently steer the conversation back to music.\n"
    )

    # Simplified history formatting for routing
    history_str = ""
    for h in history[-6:]: # last 3 turns
        role = "Assistant" if h["role"] == "model" else "User"
        history_str += f"{role}: {h['parts'][0]}\n"
    
    full_prompt = f"Conversation History:\n{history_str}\nUser: {message}"
    
    return await generate_content_multi(full_prompt, system_prompt)


# ----- Mood Detection Models & Endpoint -----

class LyricsRequest(BaseModel):
    lyrics: str

class RecommendedSong(BaseModel):
    title: str
    artist: str
    reason: str

class VideoLink(BaseModel):
    title: str
    url: str

class MoodResponse(BaseModel):
    mood: str
    confidence: float
    explanation: str
    recommendations: List[RecommendedSong] = []
    generatedSong: Optional[str] = None
    videoLinks: List[VideoLink] = []

@app.post("/api/detect-mood", response_model=MoodResponse)
async def detect_mood(req: LyricsRequest):
    if not req.lyrics or len(req.lyrics.strip()) == 0:
        raise HTTPException(status_code=400, detail="Lyrics cannot be empty")
        
    system_prompt = "You are an expert music emotion analyst. You always return raw JSON matching the requested schema."
    prompt = f"""
    Analyze the following song lyrics and determine the primary mood.
    The mood must be ONE of the following: Happy, Sad, Angry, Relaxed, Energetic, Romantic, Unknown.
    
    In addition to the mood:
    1. Identify up to 3 real, existing songs that share similar lyrics, thematic elements, AND the detected mood. 
    2. If you CANNOT find any similar existing songs, write a completely new, short verse of song lyrics that matches the detected mood and themes perfectly.
    3. Generate a list of 2 YouTube search URL links that could provide a suitable background music or similar music video based on the mood. Make up reasonable YouTube search queries, like `https://www.youtube.com/results?search_query=sad+piano+background+music`.
    
    Return ONLY a raw JSON object with no markdown formatting or code blocks.
    The JSON object must have exactly these keys:
    - "mood": The detected mood (string).
    - "confidence": Your confidence level between 0.0 and 1.0 (float).
    - "explanation": A brief 1-2 sentence explanation of why this mood was chosen (string).
    - "recommendations": Array of objects, each with "title", "artist", and "reason" (all strings). Empty if none found.
    - "generatedSong": A string containing new lyrics. Null or omitted if recommendations were found.
    - "videoLinks": Array of objects, each with "title" (string) and "url" (string, a valid URL).

    Lyrics:
    \"\"\"{req.lyrics}\"\"\"
    """
    
    try:
        text = await generate_content_multi(prompt, system_prompt)
        text = text.strip()
        
        # Remove markdown code block syntax if present
        if text.startswith("```json"):
            text = text[7:]
        elif text.startswith("```"):
            text = text[3:]
        if text.endswith("```"):
            text = text[:-3]
            
        result = json.loads(text.strip())
        
        return MoodResponse(
            mood=result.get("mood", "Unknown"),
            confidence=result.get("confidence", 0.0),
            explanation=result.get("explanation", "Could not parse explanation."),
            recommendations=result.get("recommendations", []),
            generatedSong=result.get("generatedSong", None),
            videoLinks=result.get("videoLinks", [])
        )
    except Exception as e:
        print(f"Error: {e}")
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"AI failure: {str(e)}")


# ----- Chatbot Model & Endpoint -----

class ChatMessagePart(BaseModel):
    role: str  # "user" or "model"
    parts: List[str]

class ChatContext(BaseModel):
    lyrics: str = ""
    mood: str = ""

class ChatRequest(BaseModel):
    message: str
    history: List[ChatMessagePart] = []
    context: ChatContext = ChatContext()

class ChatResponse(BaseModel):
    reply: str

@app.post("/api/chat", response_model=ChatResponse)
async def chat(req: ChatRequest):
    if not req.message or len(req.message.strip()) == 0:
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    try:
        history_list = [{"role": h.role, "parts": h.parts} for h in req.history]
        context_dict = {"lyrics": req.context.lyrics, "mood": req.context.mood}
        
        reply = await chat_multi(req.message, history_list, context_dict)
        return ChatResponse(reply=reply)
    except Exception as e:
        print(f"Error in chat: {e}")
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Chat failed: {str(e)}")


# ----- Audio Transcription (Listen) Endpoint -----

class TranscriptionResponse(BaseModel):
    text: str

# Track providers that have been verified as broken (invalid key, expired, etc.)
_broken_providers = set()

@app.post("/api/transcribe", response_model=TranscriptionResponse)
async def transcribe_audio(file: UploadFile = File(...)):
    """Transcribes audio file using OpenAI Whisper or Google Gemini."""
    
    openai_client = clients.get("openai")
    google_client = clients.get("google")
    
    # Skip google if it's been marked as broken
    if "google" in _broken_providers:
        google_client = None
    
    if not openai_client and not google_client:
        # No backend transcription available - return 202 to let frontend know
        # The frontend's real-time browser Speech API will handle transcription
        print("No working transcription provider available. Frontend browser speech will handle it.")
        return TranscriptionResponse(text="")

    # Save to temp file
    with tempfile.NamedTemporaryFile(delete=False, suffix=".webm") as tmp:
        shutil.copyfileobj(file.file, tmp)
        tmp_path = tmp.name

    try:
        if openai_client:
            print("Transcribing with OpenAI Whisper...")
            with open(tmp_path, "rb") as audio_file:
                transcript = await openai_client.audio.transcriptions.create(
                    model="whisper-1", 
                    file=audio_file,
                    response_format="text"
                )
            return TranscriptionResponse(text=str(transcript))
        
        elif google_client:
            print("Transcribing with Google Gemini 1.5 Flash...")
            with open(tmp_path, "rb") as audio_file:
                audio_data = audio_file.read()
            
            if not audio_data:
                print("Audio file is empty, skipping.")
                return TranscriptionResponse(text="")

            print(f"Audio size: {len(audio_data)} bytes")

            try:
                try:
                    part = genai.types.Part.from_bytes(data=audio_data, mime_type="audio/webm")
                except:
                    part = genai.types.Part(inline_data=genai.types.Blob(mime_type="audio/webm", data=audio_data))

                response = await asyncio.to_thread(
                    google_client.models.generate_content,
                    model="gemini-1.5-flash",
                    contents=[
                        part,
                        "Listen carefully to this audio. It might be a person singing or a song playing in the background. "
                        "Please identify and transcribe the primary lyrics you hear. "
                        "If it is a known song, please also include the 'Song Title - Artist' at the very top. "
                        "Return ONLY the transcription text, no conversational filler."
                    ]
                )
                
                if not response.text:
                    print("Gemini returned empty transcription.")
                    return TranscriptionResponse(text="")
                    
                print("Gemini transcription successful!")
                return TranscriptionResponse(text=response.text.strip())
            except Exception as e:
                error_msg = str(e)
                if "429" in error_msg or "quota" in error_msg.lower() or "rate" in error_msg.lower():
                    print("Gemini API rate limited (429). Skipping.")
                elif "expired" in error_msg.lower() or "invalid" in error_msg.lower() or "API_KEY_INVALID" in error_msg:
                    print(f"⚠️  Google API key is INVALID or EXPIRED. Marking Google as broken for this session.")
                    print(f"   Please generate a new key at https://aistudio.google.com/app/apikey")
                    _broken_providers.add("google")
                else:
                    print(f"Gemini transcription failed: {e}")
                # Return empty text instead of crashing - frontend browser speech handles it
                return TranscriptionResponse(text="")
            
    except Exception as e:
        print(f"Transcription error: {e}")
        return TranscriptionResponse(text="")
    finally:
        if os.path.exists(tmp_path):
            try: os.remove(tmp_path)
            except: pass

