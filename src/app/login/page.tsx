"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

function safeNext(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next;
}

function LoginForm() {
  const params = useSearchParams();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        window.location.assign(safeNext(params.get("next")));
        return;
      }
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Login failed");
    } catch {
      setError("Network error. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm items-center px-4">
      <form onSubmit={submit} className="card w-full space-y-4 p-6">
        <h1 className="text-xl font-semibold">GATE CS 2027</h1>
        <label className="block text-sm font-medium" htmlFor="pw">
          Password
        </label>
        <input
          id="pw"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-lg border px-3 py-2"
          style={{ borderColor: "var(--border)", background: "var(--bg)" }}
        />
        {error && (
          <p role="alert" className="text-sm" style={{ color: "#c0392b" }}>
            {error}
          </p>
        )}
        <button className="btn w-full" disabled={busy || !password}>
          {busy ? "Checking…" : "Log in"}
        </button>
      </form>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
