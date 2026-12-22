
import type { Request, Response } from "express";

import { chatSchema } from "../validators/chat.validator.js";

import {
  sendChatMessage,
  getRecentChatMessages,
  ChatError,
} from "../services/chat.service.js";

import {
  broadcastChatMessage,
} from "../realtime/broadcast.js";

export async function createChatMessage(
  req: Request,
  res: Response
): Promise<void> {
  const matchId = req.params.id;

  if (typeof matchId !== "string" || !matchId.trim()) {
    res.status(400).json({
      error: "Invalid match ID",
    });
    return;
  }

  if (!req.user) {
    res.status(401).json({
      error: "Authentication required",
    });
    return;
  }

  const parsed = chatSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid chat message",
      details: parsed.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  try {
    const message = await sendChatMessage(
      req.user.id,
      matchId,
      parsed.data.text
    );

    broadcastChatMessage({
      type: "chat",
      ...message,
    });

    res.status(201).json({ message });
  } catch (error) {
    if (error instanceof ChatError) {
      res.status(error.statusCode).json({
        error: error.message,
      });
      return;
    }

    console.error("[Chat] Failed to send message:", error);

    res.status(500).json({
      error: "Failed to send chat message",
    });
  }
}

export async function getChatHistory(
  req: Request,
  res: Response
): Promise<void> {
  const matchId = req.params.id;

  if (typeof matchId !== "string" || !matchId.trim()) {
    res.status(400).json({
      error: "Invalid match ID",
    });
    return;
  }

  try {
    const messages = await getRecentChatMessages(matchId);

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json({ messages });
  } catch (error) {
    if (error instanceof ChatError) {
      res.status(error.statusCode).json({
        error: error.message,
      });
      return;
    }

    console.error("[Chat] Failed to retrieve history:", error);

    res.status(500).json({
      error: "Failed to retrieve chat history",
    });
  }
}
