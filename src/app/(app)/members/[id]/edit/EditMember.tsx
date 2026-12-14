"use client";

import Link from "next/link";
import MemberForm from "@/components/MemberForm";
import { PageTitle } from "@/components/ui";
import { useAllMembers } from "@/lib/store";
import { memberCode } from "@/lib/options";

export default function EditMember({ id }: { id: string }) {
  const m = useAllMembers().find((x) => x.id === id);
  if (!m) {
    return (
      <div className="card p-8 text-center text-sm text-gray-600">
        Member not found. <Link href="/members" className="text-brand hover:underline">Back to members</Link>
      </div>
    );
  }
  return (
    <>
      <PageTitle title={`Edit ${m.name}`} sub={memberCode(m)} />
      <MemberForm key={m.id} existing={m} />
    </>
  );
}
