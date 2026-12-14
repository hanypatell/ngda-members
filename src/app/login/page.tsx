"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { login, sendPasswordReset, useSession } from "@/lib/auth";
import { Logo } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const session = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("idle")
      ? "You were logged out after 30 minutes without use."
      : "",
  );
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session) router.replace("/dashboard");
  }, [session, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Please enter a valid email address.");
    if (!password) return setError("Please enter your password.");
    setBusy(true);
    try {
      await login(email.trim(), password);
      router.replace("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
      setBusy(false);
    }
  }

  async function forgot() {
    setError("");
    setInfo("");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Type your email address above first, then click Forgot password.");
    setBusy(true);
    try {
      await sendPasswordReset(email.trim());
      setInfo("If this email has an account, a password reset link has been sent to it. Check your inbox (and spam).");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the reset email.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-[#f6f7f9] p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="flex justify-center">
            <Logo size={64} />
          </div>
          <h1 className="mt-3 text-xl font-bold text-brand">North Gujarat Doctors&apos; Association</h1>
          <p className="text-sm text-gray-500">Member records · Surat</p>
        </div>
        <form onSubmit={submit} className="card space-y-4 p-6">
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="password">Password</label>
            <input id="password" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error ? <p className="text-sm text-red-700">{error}</p> : null}
          {info ? <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-700">{info}</p> : null}
          <button className="btn-primary w-full" type="submit" disabled={busy}>{busy ? "Please wait…" : "Log in"}</button>
          <button type="button" className="w-full text-center text-sm text-brand hover:underline" onClick={forgot} disabled={busy}>
            Forgot password?
          </button>
        </form>
      </div>
    </div>
  );
}
