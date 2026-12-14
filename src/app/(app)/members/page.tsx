import { Suspense } from "react";
import MemberList from "./MemberList";

export default function MembersPage() {
  return (
    <Suspense fallback={<p className="text-sm text-gray-500">Loading members…</p>}>
      <MemberList />
    </Suspense>
  );
}
