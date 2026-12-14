import EditMember from "./EditMember";

export default async function EditMemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EditMember id={id} />;
}
