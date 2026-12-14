"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { setNewPassword, touch, useSession } from "@/lib/auth";

// The link in the password reset email opens this page and logs the user in for this one step.
export default function ResetPasswordPage() {
  const router = useRouter();
  const session = useSession();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (pw.length < 8) return setError("Use at least 8 characters.");
    if (pw !== pw2) return setError("The two passwords do not match.");
    setBusy(true);
    try {
      await setNewPassword(pw);
      touch();
      router.replace("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change the password.");
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-[#f6f7f9] p-4">
      <div className="w-full max-w-sm">
        <h1 className="mb-4 text-center text-xl font-bold text-brand">Set a new password</h1>
        {session === undefined ? (
          <p className="text-center text-sm text-gray-500">Checking the link…</p>
        ) : session === null ? (
          <div className="card p-6 text-center text-sm text-gray-700">
            This reset link has expired or was already used.{" "}
            <Link href="/login" className="text-brand hover:underline">Go to login</Link> and click Forgot password again.
          </div>
        ) : (
          <form onSubmit={submit} className="card space-y-4 p-6">
            <div>
              <label className="label" htmlFor="pw">New password</label>
              <input id="pw" className="input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="pw2">Type it again</label>
              <input id="pw2" className="input" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
            </div>
            {error ? <p className="text-sm text-red-700">{error}</p> : null}
            <button className="btn-primary w-full" disabled={busy}>{busy ? "Saving…" : "Save new password"}</button>
          </form>
        )}
      </div>
    </div>
  );
}
