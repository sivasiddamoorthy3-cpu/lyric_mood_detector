import React, { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Loader2, Sparkles, Music, MessageCircle, Send, X, Bot, User, Mic } from 'lucide-react'

// ---- Type Definitions ----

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
    mood: string;
    confidence: number;
    explanation: string;
    recommendations: RecommendedSong[];
    generatedSong?: string;
    videoLinks: VideoLink[];
}

interface ChatMessage {
    role: 'user' | 'model';
    text: string;
}

// ---- Utility: Linkify text (markdown links + raw URLs) ----

function linkifyText(text: string): (string | React.ReactNode)[] {
    const parts: (string | React.ReactNode)[] = []
    let keyCounter = 0

    const mdLinkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g
    let lastIndex = 0
    let match: RegExpExecArray | null

    const mdSegments: { start: number; end: number; label: string; url: string }[] = []
    while ((match = mdLinkRegex.exec(text)) !== null) {
        mdSegments.push({
            start: match.index,
            end: match.index + match[0].length,
            label: match[1],
            url: match[2],
        })
    }

    lastIndex = 0
    for (const seg of mdSegments) {
        if (seg.start > lastIndex) {
            const before = text.slice(lastIndex, seg.start)
            parts.push(...linkifyRawUrls(before, keyCounter))
            keyCounter += 100
        }
        parts.push(
            <a key={`md-${keyCounter++}`} href={seg.url} target="_blank" rel="noopener noreferrer" className="chat-link">
                {seg.label}
            </a>
        )
        lastIndex = seg.end
    }

    if (lastIndex < text.length) {
        const remaining = text.slice(lastIndex)
        parts.push(...linkifyRawUrls(remaining, keyCounter))
    }

    return parts
}

function linkifyRawUrls(text: string, keyStart: number): (string | React.ReactNode)[] {
    const urlRegex = /(https?:\/\/[^\s<>"']+)/g
    const parts: (string | React.ReactNode)[] = []
    let lastIdx = 0
    let m: RegExpExecArray | null
    let k = keyStart

    while ((m = urlRegex.exec(text)) !== null) {
        if (m.index > lastIdx) {
            parts.push(text.slice(lastIdx, m.index))
        }
        const url = m[1]
        let label = url
        try {
            const u = new URL(url)
            if (u.hostname.includes('youtube.com') && u.searchParams.has('search_query')) {
                label = '▶ ' + decodeURIComponent(u.searchParams.get('search_query') || '').replace(/\+/g, ' ')
            } else if (u.hostname.includes('youtube.com') && u.pathname.startsWith('/watch')) {
                label = '▶ Watch on YouTube'
            } else if (u.hostname.includes('youtu.be')) {
                label = '▶ Watch on YouTube'
            }
        } catch { /* keep original label */ }

        parts.push(
            <a key={`url-${k++}`} href={url} target="_blank" rel="noopener noreferrer" className="chat-link">
                {label}
            </a>
        )
        lastIdx = m.index + m[0].length
    }

    if (lastIdx < text.length) {
        parts.push(text.slice(lastIdx))
    }

    return parts
}

// ---- App Component ----

function App() {
    const [lyrics, setLyrics] = useState('')
    const [isLoading, setIsLoading] = useState(false)
    const [result, setResult] = useState<MoodResponse | null>(null)
    const [error, setError] = useState<string | null>(null)

    // Chat state
    const [chatOpen, setChatOpen] = useState(false)
    const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
    const [chatInput, setChatInput] = useState('')
    const [chatLoading, setChatLoading] = useState(false)
    const chatEndRef = useRef<HTMLDivElement>(null)

    // Audio recording state
    const [isRecording, setIsRecording] = useState(false)
    const [recordingTime, setRecordingTime] = useState(0)
    const [isTranscribing, setIsTranscribing] = useState(false)
    const [liveTranscript, setLiveTranscript] = useState('') // Shows real-time words
    const mediaRecorderRef = useRef<MediaRecorder | null>(null)
    const audioChunksRef = useRef<Blob[]>([])
    const recordingTimerRef = useRef<any>(null)
    const speechRecognitionRef = useRef<any>(null)
    const streamRef = useRef<MediaStream | null>(null)

    const MAX_RECORDING_SECONDS = 30

    // Update root data attribute to trigger CSS variable changes globally
    useEffect(() => {
        if (result && result.mood) {
            document.documentElement.setAttribute('data-mood', result.mood)
        } else {
            document.documentElement.removeAttribute('data-mood')
        }
    }, [result])

    // Auto-scroll chat to bottom
    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [chatMessages])

    const handleDetectMood = async () => {
        if (!lyrics.trim()) {
            setError('Please enter some lyrics first.')
            return
        }

        setIsLoading(true)
        setError(null)

        // Show an explicit message that local AI takes longer
        const timeoutIndicator = setTimeout(() => {
            setError('Analyzing locally with Ollama gpt-oss:20b (can take up to 5 minutes)... please wait.')
        }, 5000)

        try {
            const response = await fetch('http://localhost:8000/api/detect-mood', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ lyrics }),
            })

            if (!response.ok) {
                throw new Error('Failed to analyze mood. Please try again later.')
            }

            const data = await response.json()
            setResult(data)
            setChatMessages([])
        } catch (err: any) {
            setError(err.message || 'An unexpected error occurred.')
        } finally {
            clearTimeout(timeoutIndicator)
            setIsLoading(false)
            if (error === 'Analyzing locally with Ollama gpt-oss:20b (can take up to 5 minutes)... please wait.') {
                setError(null)
            }
        }
    }

    const handleSendChat = async () => {
        if (!chatInput.trim() || chatLoading) return

        const userMessage = chatInput.trim()
        setChatInput('')
        const newMessages: ChatMessage[] = [...chatMessages, { role: 'user', text: userMessage }]
        setChatMessages(newMessages)
        setChatLoading(true)

        const historyPayload = chatMessages.map(m => ({
            role: m.role,
            parts: [m.text]
        }))

        try {
            const response = await fetch('http://localhost:8000/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: userMessage,
                    history: historyPayload,
                    context: {
                        lyrics: lyrics,
                        mood: result?.mood || ''
                    }
                }),
            })

            if (!response.ok) throw new Error('Chat failed')

            const data = await response.json()
            setChatMessages([...newMessages, { role: 'model', text: data.reply }])
        } catch {
            setChatMessages([...newMessages, { role: 'model', text: "Sorry, I couldn't respond right now. Please try again!" }])
        } finally {
            setChatLoading(false)
        }
    }

    const handleChatKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            handleSendChat()
        }
    }

    // ---- DUAL APPROACH: Real-time Speech API + Background MediaRecorder ----

    const tryBackendTranscribe = async (blob: Blob) => {
        // Attempt backend transcription silently in the background
        // If it succeeds, it will REPLACE the browser transcript with a better one
        try {
            const formData = new FormData()
            formData.append('file', blob, 'audio.webm')

            const response = await fetch('http://localhost:8000/api/transcribe', {
                method: 'POST',
                body: formData,
            })

            if (response.ok) {
                const data = await response.json()
                if (data.text && data.text.trim().length > 0) {
                    console.log('Backend transcription succeeded, using AI result.')
                    // Replace lyrics with the (usually better) backend result
                    setLyrics(data.text.trim())
                    return
                }
            }
            console.log('Backend transcription failed or empty, keeping browser transcript.')
        } catch (err) {
            console.log('Backend transcription error, keeping browser transcript:', err)
        }
    }

    const stopRecording = () => {
        // Stop speech recognition
        if (speechRecognitionRef.current) {
            try { speechRecognitionRef.current.stop() } catch { }
            speechRecognitionRef.current = null
        }
        // Stop media recorder
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            try { mediaRecorderRef.current.stop() } catch { }
        }
        // Stop microphone stream
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop())
            streamRef.current = null
        }
        setIsRecording(false)
        setLiveTranscript('')
    }

    const startRecording = async () => {
        try {
            setError(null)
            setLiveTranscript('')

            // 1. Request microphone access
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
            streamRef.current = stream

            // 2. Start MediaRecorder (for background recording → backend AI transcription)
            const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
                ? 'audio/webm;codecs=opus'
                : 'audio/webm'

            const recorder = new MediaRecorder(stream, {
                mimeType,
                audioBitsPerSecond: 128000
            })
            mediaRecorderRef.current = recorder
            audioChunksRef.current = []

            recorder.ondataavailable = (e) => {
                if (e.data.size > 0) audioChunksRef.current.push(e.data)
            }

            recorder.onstop = async () => {
                // When recording stops, try to send audio to backend for better transcription
                const audioBlob = new Blob(audioChunksRef.current, { type: mimeType })
                if (audioBlob.size > 0) {
                    setIsTranscribing(true)
                    await tryBackendTranscribe(audioBlob)
                    setIsTranscribing(false)
                }
            }

            recorder.start(1000) // Collect in 1s chunks

            // 3. Start Web Speech API for REAL-TIME live transcription
            const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
            if (SpeechRecognition) {
                const recognition = new SpeechRecognition()
                recognition.lang = 'en-US'
                recognition.continuous = true       // Keep listening
                recognition.interimResults = true    // Show words as they're spoken
                recognition.maxAlternatives = 1

                let finalTranscript = ''

                recognition.onresult = (event: any) => {
                    let interim = ''
                    for (let i = event.resultIndex; i < event.results.length; i++) {
                        const transcript = event.results[i][0].transcript
                        if (event.results[i].isFinal) {
                            finalTranscript += transcript + ' '
                            // Append finalized text to lyrics immediately
                            setLyrics(prev => prev ? `${prev} ${transcript}` : transcript)
                        } else {
                            interim += transcript
                        }
                    }
                    setLiveTranscript(interim) // Show interim preview
                }

                recognition.onerror = (event: any) => {
                    // Only log to console, don't show errors to user since backend will handle it
                    console.log('Speech recognition event:', event.error)
                    // "no-speech" is expected if user is playing music (not speaking)
                    // We just ignore it since the backend will transcribe the audio
                }

                recognition.onend = () => {
                    // Speech API may auto-stop; don't show errors
                    console.log('Speech recognition ended')
                }

                try {
                    recognition.start()
                    speechRecognitionRef.current = recognition
                } catch (err) {
                    console.log('Speech recognition start failed:', err)
                }
            }

            setIsRecording(true)
        } catch (err) {
            console.error('Mic access error:', err)
            setError('Could not access microphone. Please check permissions.')
        }
    }

    // Handle recording timer with countdown
    useEffect(() => {
        let interval: any
        if (isRecording) {
            setRecordingTime(0)
            interval = setInterval(() => {
                setRecordingTime(prev => {
                    if (prev >= MAX_RECORDING_SECONDS - 1) {
                        stopRecording()
                        return MAX_RECORDING_SECONDS
                    }
                    return prev + 1
                })
            }, 1000)
            recordingTimerRef.current = interval
        } else {
            clearInterval(recordingTimerRef.current)
        }
        return () => clearInterval(interval)
    }, [isRecording])

    return (
        <div className="app-container">
            {/* ---- Hero ---- */}
            <header className="hero">
                <motion.h1
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8 }}
                >
                    Lyric Mood <br /> Detector
                </motion.h1>
                <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.3, duration: 0.8 }}
                >
                    Unveil the emotional resonance of your favorite songs. Paste the lyrics below or sing/play a song.
                </motion.p>
            </header>

            {/* ---- Main Content ---- */}
            <main className={`main-content ${result ? 'has-result' : ''}`}>
                {/* Input Card */}
                <motion.div
                    className="card"
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: "spring", stiffness: 100 }}
                >
                    <div className="input-group">
                        <textarea
                            placeholder={`Paste song lyrics here...\n\ne.g.\nI'm walking on sunshine, whoa...`}
                            value={isRecording && liveTranscript ? (lyrics ? lyrics + ' ' + liveTranscript : liveTranscript) : lyrics}
                            onChange={(e) => setLyrics(e.target.value)}
                            disabled={isLoading || isRecording || isTranscribing}
                        />
                        <div className="button-group">
                            <button
                                className="submit-btn"
                                onClick={handleDetectMood}
                                disabled={isLoading || isTranscribing || !lyrics.trim()}
                                style={{ flex: 1 }}
                            >
                                {isLoading ? (
                                    <>
                                        <Loader2 className="spinner" size={24} />
                                        Analyzing...
                                    </>
                                ) : (
                                    <>
                                        <Sparkles size={24} />
                                        Detect Mood
                                    </>
                                )}
                            </button>

                            <button
                                className={`mic-btn ${isRecording ? 'recording' : ''} ${isTranscribing ? 'transcribing' : ''}`}
                                onClick={isRecording ? stopRecording : startRecording}
                                disabled={isLoading || isTranscribing}
                                title={isRecording ? "Stop Listening" : "Sing or Play Song"}
                            >
                                {isTranscribing ? (
                                    <Loader2 className="spinner" size={24} />
                                ) : isRecording ? (
                                    <span className="timer-display">{MAX_RECORDING_SECONDS - recordingTime}s</span>
                                ) : (
                                    <Mic size={24} />
                                )}
                                <span className="mic-label">
                                    {isTranscribing ? 'Recognizing...' : isRecording ? 'Listening...' : 'Listen'}
                                </span>
                            </button>
                        </div>

                        {/* Live transcript preview */}
                        {(isRecording || liveTranscript) && (
                            <motion.div
                                className="live-transcript"
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                            >
                                🎤 {liveTranscript || 'Listening... start singing or speaking!'}
                            </motion.div>
                        )}

                        {error && (
                            <motion.div
                                className="error-message"
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                            >
                                {error}
                            </motion.div>
                        )}
                    </div>
                </motion.div>

                {/* Result Card */}
                <AnimatePresence>
                    {result && (
                        <motion.div
                            className="card result-card"
                            initial={{ opacity: 0, x: 50 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            transition={{ type: "spring", stiffness: 100, damping: 20 }}
                        >
                            <div className="result-content">
                                <Music size={48} color="var(--accent-color)" style={{ marginBottom: '1.5rem', opacity: 0.8 }} />

                                <h3 className="mood-title">Detected Mood</h3>
                                <div className="mood-value">{result.mood}</div>

                                <div className="confidence-text">Confidence Level</div>
                                <div className="confidence-bar-container">
                                    <motion.div
                                        className="confidence-bar"
                                        initial={{ width: 0 }}
                                        animate={{ width: `${result.confidence * 100}%` }}
                                        transition={{ duration: 1.5, delay: 0.2, ease: "easeOut" }}
                                    />
                                </div>
                                <p className="confidence-text" style={{ marginTop: '0.5rem', marginBottom: '1.5rem' }}>
                                    {Math.round(result.confidence * 100)}%
                                </p>

                                <motion.div
                                    className="mood-explanation"
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 1 }}
                                >
                                    "{result.explanation}"
                                </motion.div>

                                <div className="recommendations-section">
                                    {result.recommendations && result.recommendations.length > 0 ? (
                                        <motion.div
                                            initial={{ opacity: 0, y: 20 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: 1.2 }}
                                            className="similar-songs"
                                        >
                                            <h4 className="section-title">🎵 Similar Songs</h4>
                                            <ul className="song-list">
                                                {result.recommendations.map((song, i) => (
                                                    <li key={i} className="song-item">
                                                        <span className="song-title">{song.title}</span> by <span className="song-artist">{song.artist}</span>
                                                        <p className="song-reason">{song.reason}</p>
                                                    </li>
                                                ))}
                                            </ul>
                                        </motion.div>
                                    ) : result.generatedSong ? (
                                        <motion.div
                                            initial={{ opacity: 0, y: 20 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: 1.2 }}
                                            className="generated-song"
                                        >
                                            <h4 className="section-title">✨ AI-Generated Lyrics</h4>
                                            <p className="generated-lyrics">{result.generatedSong}</p>
                                        </motion.div>
                                    ) : null}

                                    {result.videoLinks && result.videoLinks.length > 0 && (
                                        <motion.div
                                            initial={{ opacity: 0, y: 20 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: 1.4 }}
                                            className="video-links"
                                        >
                                            <h4 className="section-title">🎬 Similar Videos & Playlists</h4>
                                            <div className="link-container">
                                                {result.videoLinks.map((link, i) => (
                                                    <a key={i} href={link.url} target="_blank" rel="noopener noreferrer" className="video-btn">
                                                        {link.title}
                                                    </a>
                                                ))}
                                            </div>
                                        </motion.div>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </main>

            {/* ---- Floating Chat Button ---- */}
            {result && (
                <motion.button
                    className="chat-fab"
                    onClick={() => setChatOpen(!chatOpen)}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 200, damping: 15, delay: 1.5 }}
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                >
                    {chatOpen ? <X size={28} /> : <MessageCircle size={28} />}
                </motion.button>
            )}

            {/* ---- Chat Panel ---- */}
            <AnimatePresence>
                {chatOpen && (
                    <motion.div
                        className="chat-panel"
                        initial={{ opacity: 0, y: 60, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 60, scale: 0.9 }}
                        transition={{ type: "spring", stiffness: 200, damping: 25 }}
                    >
                        <div className="chat-header">
                            <Bot size={22} />
                            <span>Mood Chat</span>
                            <button className="chat-close-btn" onClick={() => setChatOpen(false)}><X size={18} /></button>
                        </div>

                        <div className="chat-messages">
                            {chatMessages.length === 0 && (
                                <div className="chat-welcome">
                                    <Bot size={40} style={{ opacity: 0.5 }} />
                                    <p>Hi! 👋 I'm your multilingual music assistant. Ask me about songs in any language! I'll share YouTube links you can open directly. 🎵</p>
                                </div>
                            )}
                            {chatMessages.map((msg, i) => (
                                <motion.div
                                    key={i}
                                    className={`chat-bubble ${msg.role}`}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.3 }}
                                >
                                    <div className="chat-avatar">
                                        {msg.role === 'user' ? <User size={16} /> : <Bot size={16} />}
                                    </div>
                                    <div className="chat-text">{msg.role === 'model' ? linkifyText(msg.text) : msg.text}</div>
                                </motion.div>
                            ))}
                            {chatLoading && (
                                <div className="chat-bubble model">
                                    <div className="chat-avatar"><Bot size={16} /></div>
                                    <div className="chat-text typing-indicator">
                                        <span></span><span></span><span></span>
                                    </div>
                                </div>
                            )}
                            <div ref={chatEndRef} />
                        </div>

                        <div className="chat-input-row">
                            <input
                                type="text"
                                className="chat-input"
                                placeholder="Ask about any song..."
                                value={chatInput}
                                onChange={(e) => setChatInput(e.target.value)}
                                onKeyDown={handleChatKeyDown}
                                disabled={chatLoading}
                            />
                            <button
                                className="chat-send-btn"
                                onClick={handleSendChat}
                                disabled={chatLoading || !chatInput.trim()}
                            >
                                <Send size={20} />
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}

export default App
