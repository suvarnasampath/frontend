"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Lottie from "lottie-react";
import loginAnimation from "@/../public/animations/login.json"; // place animation file in /public/animations/

export default function LoginPage() {
    const router = useRouter();
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [darkMode, setDarkMode] = useState(false);

    // Apply dark mode class to body
    useEffect(() => {
        if (darkMode) {
            document.documentElement.classList.add("dark");
        } else {
            document.documentElement.classList.remove("dark");
        }
    }, [darkMode]);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");

        try {
            const res = await fetch("http://localhost:8000/api/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username, password }),
            });

            if (!res.ok) {
                setError("Invalid credentials");
                return;
            }

            const data = await res.json();
            localStorage.setItem("token", data.access_token);
            localStorage.setItem("role", data.role);

            router.push("/chat"); // always go to /chat
        } catch {
            setError("Login failed. Try again.");
        }
    };

    return (
        <div className="flex min-h-screen bg-gray-100 dark:bg-gray-900 transition-colors duration-300">
            {/* Left side with animation */}
            <div className="hidden md:flex w-1/2 bg-blue-50 dark:bg-gray-800 items-center justify-center p-8">
                <Lottie animationData={loginAnimation} loop={true} className="w-3/4 h-3/4" />
            </div>

            {/* Right side with login form */}
            <div className="flex w-full md:w-1/2 items-center justify-center bg-white dark:bg-gray-950 p-8 relative">
                {/* Dark mode toggle button */}
                <button
                    onClick={() => setDarkMode(!darkMode)}
                    className="absolute top-4 right-4 text-2xl p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700"
                >
                    {darkMode ? "☀️" : "🌙"}
                </button>

                <div className="w-full max-w-md">
                    <h1 className="text-3xl font-bold mb-4 text-center text-blue-600 dark:text-blue-400">
                        AI Lease Assistant
                    </h1>
                    <p className="text-center text-gray-500 dark:text-gray-400 mb-6">
                        Welcome! Please log in to continue.
                    </p>
                    <form onSubmit={handleLogin} className="space-y-4">
                        <input
                            type="text"
                            placeholder="Username"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            className="w-full px-4 py-2 border rounded-md focus:ring focus:ring-blue-200 dark:bg-gray-800 dark:text-white dark:border-gray-700"
                        />
                        <input
                            type="password"
                            placeholder="Password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full px-4 py-2 border rounded-md focus:ring focus:ring-blue-200 dark:bg-gray-800 dark:text-white dark:border-gray-700"
                        />
                        {error && <p className="text-red-500 text-sm">{error}</p>}
                        <button
                            type="submit"
                            className="w-full bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700 transition dark:bg-blue-500 dark:hover:bg-blue-600"
                        >
                            Login
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}
