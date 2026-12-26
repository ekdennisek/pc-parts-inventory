import React, { useState } from "react";
import { Navigate } from "react-router-dom";
import { ApiError } from "../api/request";
import { logIn } from "../auth/auth";
import { useSession } from "../auth/sessionStore";
import "./LoginPage.css";

const describeError = (error: unknown): string => {
    const code = error instanceof ApiError ? error.code : undefined;
    if (code === "INVALID_CREDENTIALS") return "Wrong username or password.";
    if (code === "TOO_MANY_ATTEMPTS") return "Too many attempts. Try again in 15 minutes.";
    return "Could not log in. Try again.";
};

export const LoginPage: React.FC = () => {
    const session = useSession();
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [isSending, setIsSending] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    if (session) return <Navigate to="/" replace />;

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (isSending) return;
        setIsSending(true);
        setErrorMessage(null);
        try {
            await logIn({ username, password });
        } catch (error) {
            console.error(error);
            setErrorMessage(describeError(error));
            setIsSending(false);
        }
    };

    return (
        <div className="login-page">
            <h1>Log in</h1>
            <form className="login-form" onSubmit={handleSubmit}>
                <label htmlFor="username">Username</label>
                <input
                    id="username"
                    name="username"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    maxLength={64}
                    required
                    autoFocus
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                />
                <label htmlFor="password">Password</label>
                <input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    maxLength={256}
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                />
                <p className="login-error" role="alert">
                    {errorMessage}
                </p>
                <button type="submit" disabled={isSending}>
                    {isSending ? "Logging in…" : "Log in"}
                </button>
            </form>
        </div>
    );
};
