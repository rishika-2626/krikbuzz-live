
import {
  generateText,
  isAIConfigured,
} from "../services/ai.service.js";

async function main() {
  console.log(
    "AI configured:",
    isAIConfigured()
  );

  const started = Date.now();

  const response = await generateText({
    systemPrompt:
      "You are a cricket commentator. " +
      "Use only the supplied facts. " +
      "Respond in one short sentence.",

    userPrompt:
      "Arjun Sharma hits Ravi Kumar for four runs.",

    temperature: 0.3,
    maxTokens: 512,
  });

  console.log("AI response:", response);

  console.log(
    "Latency:",
    Date.now() - started,
    "ms"
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
