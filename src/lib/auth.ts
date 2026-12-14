"use client";

// Email + password login through Supabase Auth.

import { useSyncExternalStore } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { resetStore } from "./store";

export const IDLE_LIMIT_MS = 30 * 60 * 1000; // automatic logout after 30 minutes without use
const ACTIVE_KEY = "ngda.lastActive";

// undefined = still checking, null = logged out
let session: Session | null | undefined = undefined;
const listeners = new Set<() => void>();

if (typeof window !== "undefined") {
  supabase.auth.getSession().then(({ data }) => {
    session = data.session;
    // (A password reset link logs in without a recent activity time, so it is not treated as idle.)
    if (session && isIdleExpired() && window.location.pathname !== "/reset-password") {
      void logout();
      return;
    }
    listeners.forEach((l) => l());
  });
  supabase.auth.onAuthStateChange((_event, s) => {
    session = s;
    if (!s) resetStore();
    listeners.forEach((l) => l());
  });
}

export function useSession(): Session | null | undefined {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => session,
    () => undefined,
  );
}

function friendly(message: string): string {
  if (/invalid login credentials/i.test(message)) return "Wrong email or password.";
  if (/email not confirmed/i.test(message)) return "This email is not confirmed yet. Confirm it in Supabase (Authentication → Users).";
  if (/fetch|network/i.test(message)) return "No internet connection. Please try again.";
  if (/rate limit/i.test(message)) return "Too many attempts. Please wait a few minutes and try again.";
  return message;
}

export async function login(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(friendly(error.message));
  // Only emails on the allowed list may use the app.
  const { data: allowed, error: rpcError } = await supabase.rpc("is_allowed");
  if (rpcError || !allowed) {
    await supabase.auth.signOut();
    throw new Error(
      rpcError
        ? "The database is not set up yet. Run the setup script in Supabase first."
        : "This account is not allowed to use the app. Add its email to allowed_users in Supabase.",
    );
  }
  touch();
}

export async function sendPasswordReset(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  if (error) throw new Error(friendly(error.message));
}

export async function setNewPassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw new Error(friendly(error.message));
}

export function touch() {
  localStorage.setItem(ACTIVE_KEY, String(Date.now()));
}

export function isIdleExpired(): boolean {
  const last = Number(localStorage.getItem(ACTIVE_KEY) ?? 0);
  return !last || Date.now() - last > IDLE_LIMIT_MS;
}

export async function logout() {
  localStorage.removeItem(ACTIVE_KEY);
  await supabase.auth.signOut();
}
