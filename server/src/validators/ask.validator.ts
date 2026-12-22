
import { z } from "zod";

export const askSchema = z.strictObject({
  question: z.string().trim().min(1).max(300),
});

export type AskInput = z.infer<typeof askSchema>;
