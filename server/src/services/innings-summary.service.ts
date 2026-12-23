import { createHash } from "node:crypto";
import { z } from "zod";

import {
  generateText,
  isAIConfigured,
} from "./ai.service.js";

import {
  buildHighlightCandidates,
  buildFallbackHighlights,
} from "../engine/innings-highlights.js";

import type {
  HighlightCandidate,
} from "../engine/innings-highlights.js";

import type {
  InningsSnapshot,
} from "../types/match.types.js";

import type {
  InningsHighlights,
  InningsSummary,
  InningsSummarySource,
} from "../types/innings-summary.types.js";

// --------------------------------------------------
// Configuration
// --------------------------------------------------

const MAX_CACHE_ENTRIES = 100;
const FALLBACK_TTL_MS = 60_000;

interface SelectionResult {
  source: InningsSummarySource;
  highlights: InningsHighlights;
}

interface CacheEntry {
  result: SelectionResult;
  expiresAt: number;
}

const summaryCache = new Map<string, CacheEntry>();

const pendingRequests = new Map<
  string,
  Promise<SelectionResult>
>();

// --------------------------------------------------
// AI response validation
// --------------------------------------------------

const selectionSchema = z
  .object({
    selectedIds: z.tuple([
      z.string(),
      z.string(),
      z.string(),
    ]),
  })
  .strict();

// --------------------------------------------------
// Generate a stable cache key
// --------------------------------------------------

function getCacheKey(
  candidates: HighlightCandidate[]
): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        version: 1,
        candidates,
      })
    )
    .digest("hex");
}

// --------------------------------------------------
// Cache management
// --------------------------------------------------

function getCachedResult(
  key: string
): SelectionResult | undefined {
  const entry = summaryCache.get(key);

  if (!entry) {
    return undefined;
  }

  if (entry.expiresAt <= Date.now()) {
    summaryCache.delete(key);
    return undefined;
  }

  // Move recently accessed entries to the end.
  summaryCache.delete(key);
  summaryCache.set(key, entry);

  return entry.result;
}

function cacheResult(
  key: string,
  result: SelectionResult
): void {
  summaryCache.delete(key);

  summaryCache.set(key, {
    result,
    expiresAt:
      result.source === "AI"
        ? Infinity
        : Date.now() + FALLBACK_TTL_MS,
  });

  while (summaryCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey =
      summaryCache.keys().next().value;

    if (oldestKey === undefined) {
      break;
    }

    summaryCache.delete(oldestKey);
  }
}

// --------------------------------------------------
// Select highlights using AI
// --------------------------------------------------

async function selectHighlights(
  candidates: HighlightCandidate[]
): Promise<SelectionResult> {
  const fallback: SelectionResult = {
    source: "FALLBACK",
    highlights: buildFallbackHighlights(candidates),
  };

  if (!isAIConfigured()) {
    return fallback;
  }

  try {
    const response = await generateText({
      systemPrompt: [
        "You are a cricket innings analyst.",
        "Select exactly three interesting highlights",
        "from the supplied verified candidates.",
        "Always include the overview.",
        "Prefer meaningful batting and bowling performances.",
        "Avoid repetitive highlights.",
        "Do not invent IDs or write new commentary.",
        "Return only a JSON object with selectedIds.",
      ].join(" "),

      userPrompt: JSON.stringify({
        candidates,
        expectedResponse: {
          selectedIds: [
            "overview",
            "candidate-id",
            "candidate-id",
          ],
        },
      }),

      temperature: 0.1,
      maxTokens: 512,
      jsonMode: true,
    });

    const parsed = selectionSchema.parse(
      JSON.parse(response)
    );

    const ids = parsed.selectedIds;

    if (
      new Set(ids).size !== 3 ||
      !ids.includes("overview")
    ) {
      throw new Error(
        "Invalid highlight selection"
      );
    }

    const candidateMap = new Map(
      candidates.map((candidate) => [
        candidate.id,
        candidate.text,
      ])
    );

    const first = candidateMap.get(ids[0]);
    const second = candidateMap.get(ids[1]);
    const third = candidateMap.get(ids[2]);

    if (!first || !second || !third) {
      throw new Error(
        "AI selected an unknown highlight"
      );
    }

    return {
      source: "AI",
      highlights: [first, second, third],
    };
  } catch (error) {
    console.warn(
      "[InningsSummary] Using fallback:",
      error instanceof Error
        ? error.message
        : "Unknown error"
    );

    return fallback;
  }
}

// --------------------------------------------------
// Cache and deduplicate concurrent requests
// --------------------------------------------------

async function getSelection(
  candidates: HighlightCandidate[]
): Promise<SelectionResult> {
  const key = getCacheKey(candidates);

  const cached = getCachedResult(key);

  if (cached) {
    return cached;
  }

  const pending = pendingRequests.get(key);

  if (pending) {
    return pending;
  }

  const request = selectHighlights(candidates)
    .then((result) => {
      cacheResult(key, result);
      return result;
    })
    .finally(() => {
      pendingRequests.delete(key);
    });

  pendingRequests.set(key, request);

  return request;
}

// --------------------------------------------------
// Public summary service
// --------------------------------------------------

export async function generateInningsSummary(
  matchId: string,
  cycle: number,
  innings: InningsSnapshot
): Promise<InningsSummary> {
  const candidates =
    buildHighlightCandidates(innings);

  const selection = await getSelection(candidates);

  return {
    matchId,
    cycle,
    innings: innings.innings,
    battingTeam: innings.battingTeam,
    source: selection.source,
    highlights: [...selection.highlights],
  };
}

// --------------------------------------------------
// Testing and cache management
// --------------------------------------------------

export function clearInningsSummaryCache(): void {
  summaryCache.clear();
}