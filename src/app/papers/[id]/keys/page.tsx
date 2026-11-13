import { KeysClient } from "./KeysClient";

export default async function KeysPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <KeysClient paperId={id} />;
}
