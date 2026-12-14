import { Suspense } from "react";
import AppShell from "@/components/AppShell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="p-10 text-sm text-gray-500">Loading…</div>}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
