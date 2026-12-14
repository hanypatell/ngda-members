import MemberForm from "@/components/MemberForm";
import { PageTitle } from "@/components/ui";

export default function NewMemberPage() {
  return (
    <>
      <PageTitle title="Add member" sub="Fields marked * are required. The member ID is given automatically." />
      <MemberForm />
    </>
  );
}
