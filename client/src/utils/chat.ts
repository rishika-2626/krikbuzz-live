
import type {
  ChatMessage,
  ChatEvent,
} from "../types/chat";

const MAX_CHAT_MESSAGES = 50;

export function mergeChatMessages(
  existing: ChatMessage[],
  incoming: ChatMessage[]
): ChatMessage[] {
  const messages = new Map<
    string,
    ChatMessage
  >();

  for (const message of existing) {
    messages.set(message.id, message);
  }

  for (const message of incoming) {
    messages.set(message.id, message);
  }

  return Array.from(messages.values())
    .sort(
      (a, b) =>
        Date.parse(a.createdAt) -
          Date.parse(b.createdAt) ||
        a.id.localeCompare(b.id)
    )
    .slice(-MAX_CHAT_MESSAGES);
}

export function isChatEvent(
  value: unknown
): value is ChatEvent {
  if (
    typeof value !== "object" ||
    value === null
  ) {
    return false;
  }

  const event =
    value as Record<string, unknown>;

  return (
    event.type === "chat" &&
    typeof event.id === "string" &&
    typeof event.matchId === "string" &&
    typeof event.userId === "string" &&
    typeof event.userName === "string" &&
    typeof event.text === "string" &&
    typeof event.createdAt === "string" &&
    Number.isFinite(
      Date.parse(event.createdAt)
    )
  );
}

export function chatEventToMessage(
  event: ChatEvent
): ChatMessage {
  return {
    id: event.id,
    matchId: event.matchId,
    userId: event.userId,
    userName: event.userName,
    text: event.text,
    createdAt: event.createdAt,
  };
}
