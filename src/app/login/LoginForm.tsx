"use client";
import { useState } from "react";

export default function LoginForm() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) }).catch(() => null);
    if (r?.ok) {
      window.location.href = "/";
      return;
    }
    const body = await r?.json().catch(() => null);
    setError(body?.error ?? "That didn't work. Try again in a moment.");
    setBusy(false);
  }

  return (
    <form onSubmit={submit}>
      <label className="field">
        Password
        <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn lg" disabled={busy || !password}>{busy ? "Opening…" : "Open our planner"}</button>
    </form>
  );
}
