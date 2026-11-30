import { ChatPane } from "@/components/chat/ChatPane";

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ChatPane key={id} conversationId={id} />;
}
