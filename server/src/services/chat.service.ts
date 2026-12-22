
import { prisma } from "../lib/prisma.js";

import {
  moderateMessage,
  ModerationError,
} from "./moderation.service.js";

import type {
  ChatMessageData,
} from "../types/chat.types.js";

export class ChatError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = "ChatError";
  }
}

const chatMessageSelect = {
  id: true,
  matchId: true,
  userId: true,
  text: true,
  createdAt: true,
  user: {
    select: {
      name: true,
    },
  },
} as const;

interface StoredChatMessage {
  id: string;
  matchId: string;
  userId: string;
  text: string;
  createdAt: Date;
  user: {
    name: string;
  };
}

function serializeChatMessage(
  message: StoredChatMessage
): ChatMessageData {
  return {
    id: message.id,
    matchId: message.matchId,
    userId: message.userId,
    userName: message.user.name,
    text: message.text,
    createdAt: message.createdAt.toISOString(),
  };
}

export async function sendChatMessage(
  userId: string,
  matchId: string,
  text: string
): Promise<ChatMessageData> {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true },
  });

  if (!match) {
    throw new ChatError("Match not found", 404);
  }

  try {
    const moderation = await moderateMessage(text);

    if (!moderation.allowed) {
      throw new ChatError(
        "Message rejected due to abusive content",
        422
      );
    }
  } catch (error) {
    if (error instanceof ChatError) {
      throw error;
    }

    if (error instanceof ModerationError) {
      throw new ChatError(
        "Chat moderation is temporarily unavailable",
        503
      );
    }

    throw error;
  }

  const message = await prisma.chatMessage.create({
    data: {
      matchId,
      userId,
      text,
    },
    select: chatMessageSelect,
  });

  return serializeChatMessage(message);
}

export async function getRecentChatMessages(
  matchId: string
): Promise<ChatMessageData[]> {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: { id: true },
  });

  if (!match) {
    throw new ChatError("Match not found", 404);
  }

  const messages = await prisma.chatMessage.findMany({
    where: { matchId },
    orderBy: [
      { createdAt: "desc" },
      { id: "desc" },
    ],
    take: 50,
    select: chatMessageSelect,
  });

  return messages.reverse().map(serializeChatMessage);
}
