
import { z } from "zod";
import { generateText } from "./ai.service.js";

export interface CommentaryInput {
  id: number;
  striker: string;
  bowler: string;
  batRuns: number;
  extraRuns: number;
  extraType: string | null;
  wicketType: string | null;
  playerOut: string | null;
  isFreeHit: boolean;
}

const commentaryResponseSchema = z.strictObject({
  commentaries: z.array(
    z.strictObject({
      id: z.number().int().positive(),
      commentary: z.string().trim().min(5).max(300),
    })
  ),
});

export type GeneratedCommentary = z.infer<
  typeof commentaryResponseSchema
>["commentaries"][number];

const SYSTEM_PROMPT = `
You are a professional cricket commentator.

Generate one short, natural, engaging commentary
for each supplied cricket delivery.

STRICT FACTUAL RULES:
- Each delivery is an independent event.
- Use only the facts in that delivery's JSON object.
- Preserve player names and run counts accurately.
- Never infer cumulative scores or player statistics.
- Never refer to previous or future deliveries.
- Avoid words such as "again", "another", "still",
  "remains", "continues" or "unbeaten".
- Never invent batting technique, shot direction,
  fielders, bowling speed or crowd reactions.
- Do not imply a dismissal unless wicketType is present.
- If batRuns and extraRuns are both zero and there
  is no wicket, describe it as a dot ball.
- Mention all extras and wickets when present.
- For a wicket, use playerOut as the dismissed player.
- A free hit may be mentioned only if isFreeHit is true.
- Keep commentary under 30 words.

GOOD EXAMPLES:
- "Dot ball! Ravi Kumar keeps Arjun Sharma scoreless
  on this delivery."
- "Arjun Sharma scores a single off Ravi Kumar."
- "SIX! Arjun Sharma scores six off Ravi Kumar."
- "Wide from Ravi Kumar. One extra run."
- "WICKET! Arjun Sharma is bowled by Ravi Kumar."

BAD EXAMPLES:
- "Arjun Sharma remains unbeaten on zero."
- "Another dot ball."
- "Arjun Sharma drives through cover."
- "The crowd erupts."
- "Arjun Sharma misses the swing."

OUTPUT RULES:
- Return exactly one commentary per delivery.
- Preserve every delivery ID.
- Return valid JSON only.

Required JSON format:
{
  "commentaries": [
    {
      "id": 1,
      "commentary": "Commentary text"
    }
  ]
}
`;

export function validateCommentaryResponse(
  raw: string,
  expectedIds: number[]
): GeneratedCommentary[] {
  const parsed = commentaryResponseSchema.parse(
    JSON.parse(raw)
  );

  const expected = new Set(expectedIds);
  const received = new Set<number>();

  for (const item of parsed.commentaries) {
    if (!expected.has(item.id)) {
      throw new Error(
        `Unexpected delivery ID: ${item.id}`
      );
    }

    if (received.has(item.id)) {
      throw new Error(
        `Duplicate delivery ID: ${item.id}`
      );
    }

    received.add(item.id);
  }

  if (received.size !== expected.size) {
    throw new Error(
      "AI response is missing deliveries"
    );
  }

  return parsed.commentaries;
}

export async function generateBatchCommentary(
  deliveries: CommentaryInput[]
): Promise<GeneratedCommentary[]> {
  if (deliveries.length === 0) {
    return [];
  }

  if (deliveries.length > 10) {
    throw new Error(
      "Commentary batch cannot exceed 10 deliveries"
    );
  }

  const raw = await generateText({
    systemPrompt: SYSTEM_PROMPT,
    userPrompt: JSON.stringify({ deliveries }),
    temperature: 0.2,
    maxTokens: 2048,
    jsonMode: true,
  });

  return validateCommentaryResponse(
    raw,
    deliveries.map((delivery) => delivery.id)
  );
}
