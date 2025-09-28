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

export default function ChatPage() {
    const router = useRouter();
    const { theme } = useTheme();

    // ✅ Hydrate messages from localStorage at initialization
    const [messages, setMessages] = useState<Message[]>(() => {
        if (typeof window !== "undefined") {
            const saved = localStorage.getItem("chatMessages");
            if (saved) {
                try {
                    return JSON.parse(saved);
                } catch {
                    return [];
                }
            }
        }
        return [];
    });

    const [input, setInput] = useState("");
    const [role, setRole] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [toast, setToast] = useState<string | null>(null);

    const messagesEndRef = useRef<HTMLDivElement>(null);

    // Auto scroll
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    // Load role on mount
    useEffect(() => {
        const storedRole = localStorage.getItem("role");
        const token = localStorage.getItem("token");

        if (!storedRole || !token) {
            router.push("/login");
        } else {
            setRole(storedRole);
        }
    }, [router]);

    // Persist messages to localStorage
    useEffect(() => {
        localStorage.setItem("chatMessages", JSON.stringify(messages));
    }, [messages]);

    // ✅ Utility: safe message updater
    const updateMessages = (updater: (prev: Message[]) => Message[]) => {
        setMessages((prev) => updater(prev));
    };

    // 🔄 Backend call
    const callBackend = async (question: string) => {
        if (!role) return;
        const token = localStorage.getItem("token");

        let botMessage: Message = {
            sender: "bot",
            text: "",
            timestamp: new Date().toLocaleTimeString(),
            userQuery: question,
        };

        // Push placeholder
        updateMessages((prev) => [...prev, botMessage]);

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

                // Always replace last message
                updateMessages((prev) => {
                    const updated = [...prev];
                    updated[updated.length - 1] = { ...botMessage };
                    return updated;
                });
            }
        } catch {
            updateMessages((prev) => [
                ...prev,
                {
                    sender: "bot",
                    text: "❌ Error contacting backend",
                    timestamp: new Date().toLocaleTimeString(),
                },
            ]);
        }
    };

    // Show toast for 2s
    const showToast = (msg: string) => {
        setToast(msg);
        setTimeout(() => setToast(null), 2000);
    };

    // 🚀 Send
    const handleSend = async () => {
        if (!input.trim() || !role) return;

        const newUserMessage: Message = {
            sender: "user",
            text: input,
            timestamp: new Date().toLocaleTimeString(),
        };

        updateMessages((prev) => [...prev, newUserMessage]);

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

    return (
        <Layout role={role}>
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
                            className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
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
                                <p className="text-xs text-gray-400 mt-1 text-right">{msg.timestamp}</p>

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

                {/* ✅ Toast */}
                {toast && (
                    <div className="fixed top-4 right-4 bg-gray-900 text-white px-4 py-2 rounded shadow-lg z-50">
                        {toast}
                    </div>
                )}

                {/* Input Bar */}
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
