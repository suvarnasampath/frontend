"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import Lottie from "lottie-react";
import Layout from "@/app/components/Layout";
import animationData from "@/../public/animations/animation.json";


interface Message {
    sender: "user" | "bot";
    text: string;
    timestamp: string;
    userQuery?: string;
}


interface ChatSession {
    id: string;
    title: string;
    messages: Message[];
}


export default function ChatPage() {
    const router = useRouter();
    const { theme, setTheme } = useTheme();


    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState("");
    const [role, setRole] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [sessions, setSessions] = useState<ChatSession[]>([]);
    const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);


    // Track which session menu is open
    const [menuOpenId, setMenuOpenId] = useState<string | null>(null);


    // Auto scroll
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);


    // Load role + sessions
    useEffect(() => {
        const storedRole = localStorage.getItem("role");
        const token = localStorage.getItem("token");
        const savedSessions = localStorage.getItem("chatSessions");


        if (!storedRole || !token) {
            router.push("/login");
        } else {
            setRole(storedRole);
            if (savedSessions) {
                const parsed: ChatSession[] = JSON.parse(savedSessions);
                setSessions(parsed);
                if (parsed.length > 0) {
                    setCurrentSessionId(parsed[0].id);
                    setMessages(parsed[0].messages);
                } else {
                    // ✅ No sessions? create one automatically
                    const newSession: ChatSession = {
                        id: Date.now().toString(),
                        title: "Chat 1",
                        messages: [],
                    };
                    setSessions([newSession]);
                    setCurrentSessionId(newSession.id);
                    setMessages([]);
                }
            } else {
                // ✅ No savedSessions in localStorage → also create one
                const newSession: ChatSession = {
                    id: Date.now().toString(),
                    title: "Chat 1",
                    messages: [],
                };
                setSessions([newSession]);
                setCurrentSessionId(newSession.id);
                setMessages([]);
            }
        }
    }, [router]);


    // Persist sessions
    useEffect(() => {
        localStorage.setItem("chatSessions", JSON.stringify(sessions));
    }, [sessions]);


    // 🔄 Sync messages when currentSessionId changes
    useEffect(() => {
        if (!currentSessionId) return;
        const session = sessions.find((s) => s.id === currentSessionId);
        if (session) {
            setMessages(session.messages);
        } else {
            setMessages([]);
        }
    }, [currentSessionId, sessions]);




    // ✅ Utility: safe session updater
    const updateSessionMessages = (updater: (prev: Message[]) => Message[]) => {
        setSessions((prev) =>
            prev.map((s) =>
                s.id === currentSessionId ? { ...s, messages: updater(s.messages) } : s
            )
        );
        setMessages((prev) => updater(prev));
    };


    // 🔄 Shared backend call
    const callBackend = async (question: string) => {
        if (!role || !currentSessionId) return;
        const token = localStorage.getItem("token");


        let botMessage: Message = {
            sender: "bot",
            text: "",
            timestamp: new Date().toLocaleTimeString(),
            userQuery: question,
        };


        // Push initial placeholder
        updateSessionMessages((prev) => [...prev, botMessage]);


        try {
            const res = await fetch(`http://localhost:8000/chat/${role}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ question }),
            });


            if (!res.body) throw new Error("No response body");


            const reader = res.body.getReader();
            const decoder = new TextDecoder();


            while (true) {
                const { done, value } = await reader.read();
                if (done) break;


                const chunk = decoder.decode(value, { stream: true });
                botMessage.text += chunk;


                // ✅ Functional update — always replaces last message
                updateSessionMessages((prev) => {
                    const updated = [...prev];
                    updated[updated.length - 1] = { ...botMessage };
                    return updated;
                });
            }
        } catch {
            updateSessionMessages((prev) => [
                ...prev,
                {
                    sender: "bot",
                    text: "❌ Error contacting backend",
                    timestamp: new Date().toLocaleTimeString(),
                },
            ]);
        }
    };


    const [toast, setToast] = useState<string | null>(null);


    // Show toast for 2 seconds
    const showToast = (msg: string) => {
        setToast(msg);
        setTimeout(() => setToast(null), 2000);
    };


    // 🚀 Send — auto-set first user message as session title
    const handleSend = async () => {
        if (!input.trim() || !role || !currentSessionId) return;


        const newUserMessage: Message = {
            sender: "user",
            text: input,
            timestamp: new Date().toLocaleTimeString(),
        };


        // ✅ Update session title if empty (first message becomes title)
        setSessions((prev) =>
            prev.map((s) =>
                s.id === currentSessionId && s.messages.length === 0
                    ? {
                        ...s,
                        title: input.slice(0, 30) + (input.length > 30 ? "..." : ""),
                    }
                    : s
            )
        );


        // ✅ Correct usage with updater function
        updateSessionMessages((prev) => [...prev, newUserMessage]);


        const question = input;
        setInput("");
        setLoading(true);


        await callBackend(question);


        setLoading(false);
    };


    // 🔄 Regenerate
    const handleRegenerate = async (msgIndex: number) => {
        const originalQuery = messages[msgIndex]?.userQuery;
        if (!originalQuery) return;
        setLoading(true);
        await callBackend(originalQuery);
        setLoading(false);
    };


    // 📋 Copy text
    const handleCopy = (text: string) => {
        navigator.clipboard.writeText(text);
        showToast("✅ Copied to clipboard!");
    };


    // 👍👎 Feedback
    const handleFeedback = (msgIndex: number, type: "up" | "down") => {
        console.log(`Feedback for message ${msgIndex}: ${type}`);
        showToast(type === "up" ? "👍 Thanks for your feedback!" : "👎 Feedback noted!");
    };


    // 🔑 Session management
    const handleNewSession = () => {
        const newSession: ChatSession = {
            id: Date.now().toString(),
            title: `Chat ${sessions.length + 1}`,
            messages: [],
        };


        setSessions((prev) => [newSession, ...prev]);  // ✅ functional update
        setCurrentSessionId(newSession.id);            // ✅ triggers sync useEffect
    };






    const handleSwitchSession = (id: string) => {
        const session = sessions.find((s) => s.id === id);
        if (session) {
            setCurrentSessionId(id);
            setMessages(session.messages);
        }
    };


    const handleLogout = () => {
        localStorage.clear();
        router.push("/login");
    };


    // 🗑️ Delete chat
    const handleDeleteSession = (id: string) => {
        setSessions((prev) => prev.filter((s) => s.id !== id));
        if (currentSessionId === id && sessions.length > 1) {
            const next = sessions.find((s) => s.id !== id);
            if (next) {
                setCurrentSessionId(next.id);
                setMessages(next.messages);
            }
        } else if (sessions.length <= 1) {
            // last session deleted → create a new one
            const newSession: ChatSession = {
                id: Date.now().toString(),
                title: "Chat 1",
                messages: [],
            };
            setSessions([newSession]);
            setCurrentSessionId(newSession.id);
            setMessages([]);
        }
        showToast("🗑️ Chat deleted");
    };


    // 📤 Export chat
    const handleExportSession = (id: string) => {
        const session = sessions.find((s) => s.id === id);
        if (!session) return;
        const blob = new Blob([JSON.stringify(session, null, 2)], {
            type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${session.title || "chat"}.json`;
        link.click();
        URL.revokeObjectURL(url);
        showToast("📤 Chat exported");
    };


    return (
        <Layout
            role={role}
        >
            <div className="flex flex-col h-screen bg-gradient-to-b from-gray-100 to-gray-200 dark:from-gray-800 dark:to-gray-900">
                {/* Background Animation */}
                <div className="fixed inset-0 flex items-center justify-center opacity-10 pointer-events-none z-0">
                    <Lottie
                        animationData={animationData}
                        loop={true}
                        style={{ width: "300px", height: "300px" }}
                    />
                </div>


                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6 z-10">
                    {messages.map((msg, idx) => (
                        <div
                            key={idx}
                            className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"
                                }`}
                        >
                            <div
                                className={`max-w-[70%] p-3 rounded-xl shadow-md relative group ${msg.sender === "user"
                                    ? "bg-blue-500 text-white"
                                    : "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-700"
                                    }`}
                            >
                                <p className="text-sm font-semibold mb-1">
                                    {msg.sender === "user" ? "You" : "Assistant"}
                                </p>
                                <p>{msg.text}</p>
                                <p className="text-xs text-gray-400 mt-1 text-right">
                                    {msg.timestamp}
                                </p>


                                {/* Reactions */}
                                {msg.sender === "bot" && (
                                    <div className="absolute -bottom-6 left-2 flex space-x-2 opacity-0 group-hover:opacity-100 transition">
                                        <button
                                            onClick={() => handleFeedback(idx, "up")}
                                            className="text-gray-500 hover:text-green-600 text-xs"
                                        >
                                            👍
                                        </button>
                                        <button
                                            onClick={() => handleFeedback(idx, "down")}
                                            className="text-gray-500 hover:text-red-600 text-xs"
                                        >
                                            👎
                                        </button>
                                        <button
                                            onClick={() => handleCopy(msg.text)}
                                            className="text-gray-500 hover:text-blue-600 text-xs"
                                        >
                                            📋
                                        </button>
                                        <button
                                            onClick={() => handleRegenerate(idx)}
                                            className="text-gray-500 hover:text-purple-600 text-xs"
                                        >
                                            🔄
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}


                    {/* Typing indicator */}
                    {loading && (
                        <div className="flex justify-start">
                            <div className="bg-white px-3 py-2 rounded-xl shadow-md text-gray-500 dark:bg-gray-700">
                                <span className="flex space-x-1">
                                    <span className="animate-bounce">.</span>
                                    <span className="animate-bounce delay-150">.</span>
                                    <span className="animate-bounce delay-300">.</span>
                                </span>
                            </div>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>


                {/* ✅ Toast UI */}
                {toast && (
                    <div className="fixed top-4 right-4 bg-gray-900 text-white px-4 py-2 rounded shadow-lg z-50">
                        {toast}
                    </div>
                )}


                {/* Input Bar - stays pinned at bottom */}
                <div className="sticky bottom-0 p-4 bg-white border-t flex items-center gap-2 z-10 dark:bg-gray-900 dark:border-gray-700">
                    <textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) =>
                            e.key === "Enter" &&
                            !e.shiftKey &&
                            (e.preventDefault(), handleSend())
                        }
                        className="flex-1 border rounded-lg px-4 py-2 resize-none focus:ring focus:ring-blue-200 dark:bg-gray-800 dark:text-white"
                        placeholder="Type your message..."
                        rows={1}
                    />
                    <button
                        onClick={handleSend}
                        disabled={loading}
                        className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-400"
                    >
                        Send
                    </button>
                </div>
            </div>
        </Layout>
    );
}
