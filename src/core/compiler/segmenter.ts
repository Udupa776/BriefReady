const PROTECTED_ABBREVIATIONS = [
  "e.g.",
  "i.e.",
  "etc.",
  "vs.",
  "dr.",
  "mr.",
  "mrs.",
  "ms.",
  "prof.",
  "inc.",
  "ltd.",
  "approx.",
  "min.",
  "max.",
  "no.",
  "fig.",
];

function endsWithAbbreviation(textBeforeDot: string): boolean {
  const lower = textBeforeDot.toLowerCase();
  return PROTECTED_ABBREVIATIONS.some((abbr) => {
    if (!lower.endsWith(abbr)) return false;
    const prefixIdx = lower.length - abbr.length;
    if (prefixIdx === 0) return true;
    const charBefore = lower[prefixIdx - 1];
    return charBefore !== undefined && /[\s(]/.test(charBefore);
  });
}

function isDecimalOrListNumber(text: string, dotIndex: number): boolean {
  const prevChar = dotIndex > 0 ? text[dotIndex - 1] : "";
  const nextChar = dotIndex + 1 < text.length ? text[dotIndex + 1] : "";

  // Decimal number like 99.9 or 1.0
  if (prevChar !== undefined && /\d/.test(prevChar) && nextChar !== undefined && /\d/.test(nextChar)) {
    return true;
  }

  // Ordered list prefix like "1. Build" at start of line/segment
  if (prevChar !== undefined && /\d/.test(prevChar)) {
    const lineStart = text.lastIndexOf("\n", dotIndex) + 1;
    const prefix = text.slice(lineStart, dotIndex + 1).trim();
    if (/^\d+\.$/.test(prefix)) {
      return true;
    }
  }

  return false;
}

function stripBulletPrefix(clause: string): string {
  return clause
    .replace(/^\s*(?:[-*•]+|\d+[.)])\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Splits raw natural language requirements text into normalized, deduplicated
 * sentence/clause segments while preserving decimals, numbered list prefixes,
 * and common abbreviations.
 */
export function segmentText(rawText: string): string[] {
  if (!rawText || rawText.trim().length === 0) {
    return [];
  }

  const normalizedLines = rawText.replace(/\r\n?/g, "\n").split(/\n+/);
  const rawClauses: string[] = [];

  for (const line of normalizedLines) {
    const trimmedLine = line.trim();
    if (!trimmedLine) continue;

    let start = 0;
    for (let i = 0; i < trimmedLine.length; i++) {
      const ch = trimmedLine[i];
      const next = i + 1 < trimmedLine.length ? trimmedLine[i + 1] : undefined;

      if (ch === "." || ch === "!" || ch === "?") {
        const atEnd = next === undefined;
        const followedBySpace = next !== undefined && /\s/.test(next);

        if (!atEnd && !followedBySpace) {
          continue;
        }

        if (ch === ".") {
          if (isDecimalOrListNumber(trimmedLine, i)) {
            continue;
          }
          const sliceUpToDot = trimmedLine.slice(start, i + 1);
          if (endsWithAbbreviation(sliceUpToDot)) {
            continue;
          }
        }

        const candidate = trimmedLine.slice(start, i + 1).trim();
        if (candidate.length > 0) {
          rawClauses.push(candidate);
        }
        start = i + 1;
      }
    }

    const tail = trimmedLine.slice(start).trim();
    if (tail.length > 0) {
      rawClauses.push(tail);
    }
  }

  // Split long semicolon-separated clauses when both sides represent substantive clauses
  const splitClauses: string[] = [];
  for (const clause of rawClauses) {
    if (clause.includes(";")) {
      const parts = clause.split(";").map((p) => p.trim()).filter(Boolean);
      const allSubstantive =
        parts.length > 1 && parts.every((part) => part.split(/\s+/).length >= 3);
      if (allSubstantive) {
        splitClauses.push(...parts);
        continue;
      }
    }
    splitClauses.push(clause);
  }

  // Normalize and deduplicate while preserving original order
  const seen = new Set<string>();
  const result: string[] = [];
  for (const clause of splitClauses) {
    const cleaned = stripBulletPrefix(clause);
    if (cleaned.length < 3) continue;
    const dedupKey = cleaned.toLowerCase();
    if (!seen.has(dedupKey)) {
      seen.add(dedupKey);
      result.push(cleaned);
    }
  }

  return result;
}
