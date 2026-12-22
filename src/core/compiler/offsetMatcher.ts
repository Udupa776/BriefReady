export interface SourceQuoteLocation {
  start: number | null;
  end: number | null;
  matchedQuote: string | null;
  isExact: boolean;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findExactWithCursor(
  rawText: string,
  needle: string,
  cursorHint: number
): number {
  if (cursorHint > 0 && cursorHint < rawText.length) {
    const afterCursor = rawText.indexOf(needle, cursorHint);
    if (afterCursor !== -1) {
      return afterCursor;
    }
  }
  return rawText.indexOf(needle, 0);
}

function findRegexWithCursor(
  rawText: string,
  pattern: RegExp,
  cursorHint: number
): { start: number; end: number } | null {
  if (cursorHint > 0 && cursorHint < rawText.length) {
    const slice = rawText.slice(cursorHint);
    const matchAfter = pattern.exec(slice);
    if (matchAfter && matchAfter[0].length > 0) {
      const start = cursorHint + matchAfter.index;
      return { start, end: start + matchAfter[0].length };
    }
  }
  const matchFromStart = pattern.exec(rawText);
  if (matchFromStart && matchFromStart[0].length > 0) {
    return {
      start: matchFromStart.index,
      end: matchFromStart.index + matchFromStart[0].length,
    };
  }
  return null;
}

/**
 * Locates a source quote in rawText using UTF-16 code unit indices so that
 * whenever start !== null && end !== null, rawText.slice(start, end) === matchedQuote.
 */
export function locateSourceQuote(
  rawText: string,
  quote: string | null,
  cursorHint = 0
): SourceQuoteLocation {
  if (!rawText || !quote) {
    return { start: null, end: null, matchedQuote: null, isExact: false };
  }

  const normalizedHint = Math.max(0, Math.min(cursorHint, rawText.length));

  // 1. Exact substring match
  const exactIndex = findExactWithCursor(rawText, quote, normalizedHint);
  if (exactIndex !== -1) {
    const end = exactIndex + quote.length;
    return {
      start: exactIndex,
      end,
      matchedQuote: rawText.slice(exactIndex, end),
      isExact: true,
    };
  }

  // 2. Trimmed substring match
  const trimmed = quote.trim();
  if (trimmed.length === 0) {
    return { start: null, end: null, matchedQuote: null, isExact: false };
  }

  if (trimmed !== quote) {
    const trimmedIndex = findExactWithCursor(rawText, trimmed, normalizedHint);
    if (trimmedIndex !== -1) {
      const end = trimmedIndex + trimmed.length;
      const matchedQuote = rawText.slice(trimmedIndex, end);
      return {
        start: trimmedIndex,
        end,
        matchedQuote,
        isExact: matchedQuote === quote,
      };
    }
  }

  // 3. Whitespace-tolerant exact-case regex alignment
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  if (tokens.length > 0) {
    const wsPattern = new RegExp(tokens.map(escapeRegExp).join("\\s+"));
    const wsMatch = findRegexWithCursor(rawText, wsPattern, normalizedHint);
    if (wsMatch) {
      const matchedQuote = rawText.slice(wsMatch.start, wsMatch.end);
      return {
        start: wsMatch.start,
        end: wsMatch.end,
        matchedQuote,
        isExact: matchedQuote === quote,
      };
    }

    // 4. Case-insensitive fallback for sufficiently specific quotes (>= 12 chars)
    if (trimmed.length >= 12) {
      const ciPattern = new RegExp(tokens.map(escapeRegExp).join("\\s+"), "i");
      const ciMatch = findRegexWithCursor(rawText, ciPattern, normalizedHint);
      if (ciMatch) {
        const matchedQuote = rawText.slice(ciMatch.start, ciMatch.end);
        return {
          start: ciMatch.start,
          end: ciMatch.end,
          matchedQuote,
          isExact: matchedQuote === quote,
        };
      }
    }
  }

  return { start: null, end: null, matchedQuote: null, isExact: false };
}
