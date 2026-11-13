import { MarkClient } from "./MarkClient";

export default async function MarkPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MarkClient paperId={id} />;
}
