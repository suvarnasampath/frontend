"use client";
import { useEffect, useRef, useState } from "react";
import Layout from "@/app/components/Layout";

interface Session {
    id: string;
    title: string;
}

export default function VoiceAgentPage() {
    const [role, setRole] = useState<string | null>(null);
    const [listening, setListening] = useState(false);
    const [recognizedText, setRecognizedText] = useState("");
    const [answerText, setAnswerText] = useState("");
    const recognitionRef = useRef<any>(null);

    // ✅ Track speech synthesis
    const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

    // ✅ Global sessions
    const [sessions, setSessions] = useState<Session[]>([
        { id: "1", title: "Chat 1" },
    ]);
    const [currentSessionId, setCurrentSessionId] = useState<string | null>(
        sessions[0]?.id || null
    );

    // ✅ Load role
    useEffect(() => {
        if (typeof window !== "undefined") {
            setRole(localStorage.getItem("role"));
        }
    }, []);

    // ✅ Init speech recognition
    useEffect(() => {
        if (typeof window !== "undefined" && "webkitSpeechRecognition" in window) {
            const SpeechRecognition =
                (window as any).webkitSpeechRecognition ||
                (window as any).SpeechRecognition;
            const rec = new SpeechRecognition();
            rec.lang = "en-US";
            rec.interimResults = false;
            rec.maxAlternatives = 1;

            rec.onresult = (event: any) => {
                const text = event.results[0][0].transcript;
                setRecognizedText(text);
                sendToBackend(text);
            };
            rec.onspeechend = () => {
                rec.stop();
                setListening(false);
            };
            rec.onend = () => {
                setListening(false);
            };

            recognitionRef.current = rec;
        }
    }, []);

    // ✅ Start listening
    const startListening = () => {
        if (recognitionRef.current) {
            setAnswerText("");
            setRecognizedText("");
            setListening(true);
            recognitionRef.current.start();
        }
    };

    // ✅ Stop speaking manually
    const stopSpeaking = () => {
        if ("speechSynthesis" in window) {
            speechSynthesis.cancel();
            utteranceRef.current = null;
        }
    };

    // ✅ Send → backend → play answer
    const sendToBackend = async (text: string) => {
        if (!role) return;

        const endpoint = role === "lessor" ? "/chat/lessor" : "/chat/leasee";
        const resp = await fetch("http://localhost:8000" + endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ question: text }),
        });

        const reader = resp.body?.getReader();
        if (!reader) return;

        const decoder = new TextDecoder();
        let full = "";
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            full += decoder.decode(value);
            setAnswerText(full);
        }

        if ("speechSynthesis" in window && full) {
            stopSpeaking(); // cancel any ongoing speech
            const utter = new SpeechSynthesisUtterance(full);
            utteranceRef.current = utter;
            speechSynthesis.speak(utter);
        }
    };

    if (!role) {
        return <div className="p-6">Loading role...</div>;
    }

    return (
        <Layout
            role={role}
            sessions={sessions}
            currentSessionId={currentSessionId}
            onNewSession={() => {
                const newSession: Session = {
                    id: Date.now().toString(),
                    title: `Chat ${sessions.length + 1}`,
                };
                setSessions([...sessions, newSession]);
                setCurrentSessionId(newSession.id);
            }}
            onSwitchSession={(id: string) => {
                setCurrentSessionId(id);
                window.location.href = "/chat";
            }}
            onDeleteSession={(id: string) => {
                setSessions(sessions.filter((s) => s.id !== id));
                if (currentSessionId === id) {
                    setCurrentSessionId(sessions[0]?.id || null);
                }
            }}
            onExportSession={(id: string) => {
                const session = sessions.find((s) => s.id === id);
                if (session) {
                    const blob = new Blob([JSON.stringify(session, null, 2)], {
                        type: "application/json",
                    });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `${session.title}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                }
            }}
        >
            <div className="flex flex-col items-center justify-center h-full text-center space-y-6">
                {/* 🎤 Mic Button */}
                <button
                    onClick={startListening}
                    disabled={listening}
                    className={`p-12 rounded-full text-white text-5xl shadow-lg transition transform ${listening
                            ? "bg-red-500 scale-110"
                            : "bg-blue-500 hover:bg-blue-600"
                        }`}
                >
                    🎤
                </button>

                <p className="text-gray-700 dark:text-gray-300 text-lg">
                    {listening ? "Listening..." : "Tap mic to ask a question"}
                </p>

                {/* 🛑 Stop Speaking */}
                {answerText && (
                    <button
                        onClick={stopSpeaking}
                        className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg"
                    >
                        Stop Speaking
                    </button>
                )}

                {recognizedText && (
                    <div className="mt-4 p-3 bg-gray-200 dark:bg-gray-700 rounded-lg w-3/4">
                        <p className="font-semibold">You said:</p>
                        <p>{recognizedText}</p>
                    </div>
                )}

                {answerText && (
                    <div className="mt-4 p-3 bg-white dark:bg-gray-800 rounded-lg shadow w-3/4">
                        <p className="font-semibold">Assistant:</p>
                        <p>{answerText}</p>
                    </div>
                )}
            </div>
        </Layout>
    );
}
