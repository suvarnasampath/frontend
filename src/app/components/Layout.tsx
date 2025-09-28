"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";


interface Session {
    id: string;
    title: string;
}


interface LayoutProps {
    role: string | null;
    children: React.ReactNode;
}


export default function Layout({ role, children }: LayoutProps) {
    const router = useRouter();
    const { theme, setTheme } = useTheme();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [menuOpenId, setMenuOpenId] = useState<string | null>(null);


    // ✅ Global session state (no props needed anymore)
    const [sessions, setSessions] = useState<Session[]>([
        { id: "1", title: "Chat 1" },
    ]);
    const [currentSessionId, setCurrentSessionId] = useState<string | null>(
        sessions[0]?.id || null
    );


    const handleNewSession = () => {
        const newSession: Session = {
            id: Date.now().toString(),
            title: `Chat ${sessions.length + 1}`,
        };
        setSessions([...sessions, newSession]);
        setCurrentSessionId(newSession.id);
    };


    const handleSwitchSession = (id: string) => {
        setCurrentSessionId(id);
        router.push("/chat"); // ✅ Redirect to Chat page when switching
    };


    const handleDeleteSession = (id: string) => {
        setSessions(sessions.filter((s) => s.id !== id));
        if (currentSessionId === id) {
            setCurrentSessionId(sessions[0]?.id || null);
        }
    };


    const handleExportSession = (id: string) => {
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
    };


    const handleLogout = () => {
        localStorage.clear();
        router.push("/login");
    };


    return (
        <div className="flex h-screen">
            {/* Sidebar */}
            <aside
                className={`${sidebarOpen ? "w-64" : "w-16"
                    } bg-white dark:bg-gray-900 border-r dark:border-gray-700 flex flex-col transition-all duration-300`}
            >
                <div>
                    {/* Toggle */}
                    <button
                        onClick={() => setSidebarOpen(!sidebarOpen)}
                        className="p-4 hover:bg-gray-100 dark:hover:bg-gray-800 focus:outline-none"
                    >
                        ☰
                    </button>


                    {/* Sessions Section */}
                    <div className="px-2">
                        <button
                            onClick={handleNewSession}
                            className="w-full mb-3 px-3 py-2 text-sm rounded bg-blue-600 text-white hover:bg-blue-700"
                        >
                            {sidebarOpen ? "＋ New Chat" : "＋"}
                        </button>


                        {/* Session List */}
                        <div className="space-y-1">
                            {sessions.map((s) => (
                                <div
                                    key={s.id}
                                    className={`flex items-center justify-between px-3 py-2 rounded cursor-pointer ${currentSessionId === s.id
                                        ? "bg-gray-200 dark:bg-gray-700"
                                        : "hover:bg-gray-100 dark:hover:bg-gray-800"
                                        }`}
                                    onClick={() => handleSwitchSession(s.id)}
                                >
                                    <span className="truncate text-sm flex-1">
                                        {sidebarOpen ? s.title : "💬"}
                                    </span>
                                    {sidebarOpen && (
                                        <div className="relative">
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setMenuOpenId(
                                                        menuOpenId === s.id ? null : s.id
                                                    );
                                                }}
                                                className="text-gray-500 hover:text-gray-700"
                                            >
                                                ⋮
                                            </button>
                                            {menuOpenId === s.id && (
                                                <div className="absolute right-0 mt-1 w-28 bg-white dark:bg-gray-800 shadow-lg rounded border dark:border-gray-700 z-20">
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleExportSession(s.id);
                                                            setMenuOpenId(null);
                                                        }}
                                                        className="block w-full px-3 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-gray-700"
                                                    >
                                                        📤 Export
                                                    </button>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleDeleteSession(s.id);
                                                            setMenuOpenId(null);
                                                        }}
                                                        className="block w-full px-3 py-2 text-left text-sm text-red-600 hover:bg-red-100 dark:hover:bg-red-800"
                                                    >
                                                        🗑️ Delete
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>


                    {/* Nav Items */}
                    <nav className="mt-4 space-y-2">
                        {role === "lessor" && (
                            <button
                                onClick={() => router.push("/analytics")}
                                className="flex items-center gap-2 w-full px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-800"
                            >
                                📊 {sidebarOpen && <span>Analytics</span>}
                            </button>
                        )}


                        <button className="flex items-center gap-2 w-full px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-800">
                            🎤 {sidebarOpen && <span>Voice Agent</span>}
                        </button>
                    </nav>
                </div>


                {/* Bottom Section */}
                <div className="p-4 space-y-2">
                    <button
                        onClick={() =>
                            setTheme(theme === "dark" ? "light" : "dark")
                        }
                        className="flex items-center gap-2 w-full px-4 py-2 bg-gray-200 dark:bg-gray-700 rounded text-sm"
                    >
                        🌗 {sidebarOpen && <span>Toggle Theme</span>}
                    </button>
                </div>
            </aside>


            {/* Main Area */}
            <div className="flex flex-col flex-1">
                {/* Header */}
                <header className="sticky top-0 p-4 bg-blue-600 text-white flex justify-between items-center shadow-md z-10">
                    <span className="text-xl font-bold">
                        {role === "leasee"
                            ? "🏠 Leasee Assistant"
                            : "📊 Lessor Assistant"}
                    </span>
                    <button
                        onClick={handleLogout}
                        className="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded-md text-sm"
                    >
                        Logout
                    </button>
                </header>


                {/* Page Content */}
                <main className="flex-1 overflow-y-auto bg-gray-100 dark:bg-gray-900">
                    {children}
                </main>
            </div>
        </div>
    );
}
