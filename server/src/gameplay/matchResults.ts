import type { MatchResult } from "@island-cases/shared";

const MAX_STORED_RESULTS = 100;
const results = new Map<string, MatchResult>();

export function storeMatchResult(result: MatchResult): void {
  results.delete(result.matchId);
  results.set(result.matchId, result);

  while (results.size > MAX_STORED_RESULTS) {
    const oldest = results.keys().next().value;

    if (oldest === undefined) {
      break;
    }

    results.delete(oldest);
  }
}

export function getMatchResult(matchId: string): MatchResult | undefined {
  return results.get(matchId);
}
