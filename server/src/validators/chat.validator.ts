
import { z } from "zod";

export const chatSchema = z.strictObject({
  text: z.string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(500, "Message cannot exceed 500 characters"),
});

export type ChatInput = z.infer<typeof chatSchema>;
