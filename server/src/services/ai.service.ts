
import "dotenv/config";
import Groq from "groq-sdk";

const apiKey = process.env.GROQ_API_KEY?.trim();

const model =
  process.env.GROQ_MODEL ||
  "openai/gpt-oss-20b";

const timeoutMs = Number(
  process.env.AI_TIMEOUT_MS || 5000
);

const groq = apiKey
  ? new Groq({
      apiKey,
      timeout: timeoutMs,
      maxRetries: 0,
    })
  : null;

export class AIServiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AIServiceError";
  }
}

interface GenerateTextOptions {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}

export function isAIConfigured(): boolean {
  return groq !== null;
}

export async function generateText(
  options: GenerateTextOptions
): Promise<string> {
  if (!groq) {
    throw new AIServiceError(
      "AI service is not configured"
    );
  }

  try {
    const response =
      await groq.chat.completions.create({
        model,

        messages: [
          {
            role: "system",
            content: options.systemPrompt,
          },
          {
            role: "user",
            content: options.userPrompt,
          },
        ],

        temperature: options.temperature ?? 0.2,

        max_completion_tokens:
          options.maxTokens ?? 200,

        ...(options.jsonMode
          ? {
              response_format: {
                type: "json_object" as const,
              },
            }
          : {}),
      });

    const content =
      response.choices[0]?.message?.content?.trim();

    if (!content) {
      throw new AIServiceError(
        "AI returned an empty response"
      );
    }

    return content;
    } catch (error) {
    if (error instanceof AIServiceError) {
      throw error;
    }

    if (error instanceof Groq.APIError) {
      console.error("[AI] API request failed:", {
        status: error.status,
        message: error.message,
      });
    } else if (error instanceof Error) {
      console.error("[AI] Request failed:", {
        name: error.name,
        message: error.message,
      });
    } else {
      console.error("[AI] Unknown error");
    }

    throw new AIServiceError(
      "AI service is temporarily unavailable"
    );
  }
}
