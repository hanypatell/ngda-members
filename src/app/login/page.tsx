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
    <div className="grid min-h-screen bg-sand lg:grid-cols-[1.05fr_1fr]">
      {/* Welcome panel */}
      <section className="relative overflow-hidden bg-navy px-6 py-10 text-white lg:flex lg:flex-col lg:justify-between lg:px-14 lg:py-14">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-light/25 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-accent/15 blur-3xl" />
        <p className="relative hidden text-xs font-semibold uppercase tracking-[0.18em] text-accent lg:block">Member records</p>
        <div className="relative flex flex-col items-center text-center lg:items-start lg:text-left">
          <div className="rounded-full bg-white/5 p-2 ring-1 ring-white/10">
            <Logo size={128} />
          </div>
          <h1 className="mt-6 text-3xl font-semibold leading-tight lg:text-5xl">
            North Gujarat
            <br className="hidden lg:block" /> Doctors&apos; Association
          </h1>
          <p className="mt-3 max-w-md text-white/70 lg:text-lg">
            Surat · Serving our doctors and their families since 1985.
          </p>
        </div>
        <div className="relative mt-8 hidden gap-3 lg:flex">
          {["Member directory", "Form-style PDFs", "Documents in one place"].map((t) => (
            <span key={t} className="rounded-full bg-white/10 px-3 py-1.5 text-xs text-white/80 ring-1 ring-white/10">
              {t}
            </span>
          ))}
        </div>
      </section>

      {/* Sign in */}
      <section className="flex items-center justify-center p-6 lg:p-14">
        <div className="w-full max-w-sm">
          <h2 className="text-2xl font-semibold text-navy">Welcome back</h2>
          <p className="mt-1 text-sm text-gray-600">Log in to manage NGDA member records.</p>
          <form onSubmit={submit} className="card mt-6 space-y-4 p-6">
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input id="email" className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <input id="password" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            {error ? <p className="text-sm text-red-700">{error}</p> : null}
            {info ? <p className="rounded-lg bg-brand-soft/60 p-3 text-sm text-brand-deep">{info}</p> : null}
            <button className="btn-primary w-full py-2.5" type="submit" disabled={busy}>{busy ? "Please wait…" : "Log in"}</button>
            <button type="button" className="w-full text-center text-sm font-medium text-brand hover:underline" onClick={forgot} disabled={busy}>
              Forgot password?
            </button>
          </form>
          <p className="mt-6 text-center text-xs text-gray-500">Private system · access for authorised association members only</p>
        </div>
      </section>
    </div>
  );
}
