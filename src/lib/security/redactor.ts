export interface RedactionResult {
  redactedText: string;
  redactionCount: number;
  categories: string[];
}

interface RedactionRule {
  category: string;
  replacement: string;
  pattern: RegExp;
}

const REDACTION_RULES: RedactionRule[] = [
  {
    category: "api_key_or_token",
    replacement: "[REDACTED_SECRET]",
    pattern:
      /\b(?:Bearer\s+[A-Za-z0-9\-._~+/]+=*|sk-[A-Za-z0-9]{16,}|gsk_[A-Za-z0-9]{16,}|AIza[0-9A-Za-z\-_]{20,}|ghp_[A-Za-z0-9]{20,}|xox[baprs]-[A-Za-z0-9-]{10,})\b/gi,
  },
  {
    category: "email",
    replacement: "[REDACTED_EMAIL]",
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
  },
  {
    category: "ssn",
    replacement: "[REDACTED_SSN]",
    pattern: /\b\d{3}-\d{2}-\d{4}\b/g,
  },
  {
    category: "payment_card",
    replacement: "[REDACTED_CARD]",
    pattern: /\b(?:\d[ -]*?){13,19}\b/g,
  },
  {
    category: "phone_number",
    replacement: "[REDACTED_PHONE]",
    pattern:
      /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}\b/g,
  },
];

function passesLuhnOrCardLike(candidate: string): boolean {
  const digits = candidate.replace(/\D/g, "");
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let alternate = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = Number.parseInt(digits.charAt(i), 10);
    if (alternate) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alternate = !alternate;
  }
  return sum % 10 === 0;
}

export function redactSensitiveText(text: string): RedactionResult {
  if (!text) {
    return { redactedText: text, redactionCount: 0, categories: [] };
  }

  let current = text;
  let totalCount = 0;
  const categories = new Set<string>();

  for (const rule of REDACTION_RULES) {
    current = current.replace(rule.pattern, (match) => {
      if (rule.category === "payment_card" && !passesLuhnOrCardLike(match)) {
        return match;
      }
      totalCount += 1;
      categories.add(rule.category);
      return rule.replacement;
    });
  }

  return {
    redactedText: current,
    redactionCount: totalCount,
    categories: Array.from(categories),
  };
}
