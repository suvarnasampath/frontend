"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

interface LayoutProps {
    role: string | null;
    children: React.ReactNode;
}

export default function Layout({ role, children }: LayoutProps) {
    const router = useRouter();
    const [sidebarOpen, setSidebarOpen] = useState(false);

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

                    {/* Nav Items */}
                    <nav className="mt-4 space-y-2">
                        {/* Chat always visible */}
                        <button
                            onClick={() => router.push("/chat")}
                            className="flex items-center gap-2 w-full px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-800"
                        >
                            💬 {sidebarOpen && <span>Chat</span>}
                        </button>

                        {/* Analytics only for lessor */}
                        {role === "lessor" && (
                            <button
                                onClick={() => router.push("/analytics")}
                                className="flex items-center gap-2 w-full px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-800"
                            >
                                📊 {sidebarOpen && <span>Analytics</span>}
                            </button>
                        )}
                    </nav>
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
