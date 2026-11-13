import { TagClient } from "./TagClient";

export default async function TagPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TagClient paperId={id} />;
}
