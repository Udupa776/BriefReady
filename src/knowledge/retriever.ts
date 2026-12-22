import type {
  ApplicabilityOutcome,
  KnowledgeRule,
  KnowledgeRuleCategory,
} from "../types/knowledge";
import type { ProjectDomain } from "../types/rir";
import { normalizeCapabilities } from "./capabilities";
import { DOMAIN_RULES } from "./domains";
import { QUALITY_RULES } from "./qualityRules";
import { SECURITY_RULES } from "./securityRules";

export const ALL_KNOWLEDGE_RULES: KnowledgeRule[] = [
  ...DOMAIN_RULES,
  ...SECURITY_RULES,
  ...QUALITY_RULES,
];

const AMBIGUOUS_FULFILLMENT_CAPABILITIES = new Set([
  "order_fulfillment",
  "delivery_unspecified",
  "shipping_unclear",
  "fulfillment_unclear",
  "unknown_applicability",
]);

/**
 * Evaluates tri-state applicability ("applicable" | "not_applicable" | "unknown_applicability")
 * for a KnowledgeRule against project domain, normalized capabilities, and optional context text.
 */
export function evaluateRuleApplicability(
  rule: KnowledgeRule,
  domain: ProjectDomain,
  capabilities: string[],
  contextText?: string
): { outcome: ApplicabilityOutcome; reason: string } {
  const caps = normalizeCapabilities(capabilities);
  const lowerContext = (contextText ?? "").toLowerCase();

  // Unsupported domain: never trigger domain-specific rules to avoid false positives.
  if (domain === "unsupported") {
    if (rule.category === "domain" || !rule.isGlobal) {
      return {
        outcome: "not_applicable",
        reason:
          "Project domain is 'unsupported'; domain-specific rules do not apply.",
      };
    }
    if (rule.category === "security" && caps.size === 0) {
      return {
        outcome: "not_applicable",
        reason:
          "Project domain is 'unsupported' with no recognized software capabilities; security rule skipped.",
      };
    }
  }

  // Domain scoping for non-global rules
  if (
    !rule.isGlobal &&
    rule.applicableDomains.length > 0 &&
    !rule.applicableDomains.includes(domain)
  ) {
    return {
      outcome: "not_applicable",
      reason: `Rule applies to [${rule.applicableDomains.join(", ")}], not '${domain}'.`,
    };
  }

  // Explicit exclusion check
  const excluded = rule.applicabilityConditions.excludedCapabilities ?? [];
  for (const ex of excluded) {
    if (caps.has(ex.toLowerCase())) {
      return {
        outcome: "not_applicable",
        reason: `Excluded capability '${ex}' is present.`,
      };
    }
  }

  // Specific physical vs digital exclusivity guard
  const required = rule.applicabilityConditions.requiredCapabilities ?? [];
  if (
    required.includes("physical_shipping") &&
    (caps.has("digital_only") ||
      caps.has("digital_goods_only") ||
      caps.has("no_physical_shipping") ||
      (caps.has("digital_delivery") && !caps.has("physical_shipping")))
  ) {
    return {
      outcome: "not_applicable",
      reason:
        "Digital-only / non-physical delivery capability is active; physical shipping rule is not applicable.",
    };
  }

  if (
    required.includes("digital_delivery") &&
    (caps.has("physical_only") ||
      (caps.has("physical_shipping") && !caps.has("digital_delivery") && !caps.has("digital_only")))
  ) {
    return {
      outcome: "not_applicable",
      reason:
        "Physical-only fulfillment is active; digital goods delivery rule is not applicable.",
    };
  }

  // Required capabilities evaluation
  if (required.length > 0) {
    const missingReqs = required.filter((reqCap) => !caps.has(reqCap.toLowerCase()));
    if (missingReqs.length === 0) {
      return {
        outcome: "applicable",
        reason: `All required capability condition(s) [${required.join(", ")}] are active.`,
      };
    }

    // Tri-state uncertainty check: if capability is ambiguous/unclear rather than clearly absent
    if (
      missingReqs.includes("physical_shipping") &&
      (Array.from(caps).some((c) => AMBIGUOUS_FULFILLMENT_CAPABILITIES.has(c)) ||
        (/\b(deliver|delivery|fulfill|fulfillment|merchandise|goods)\b/i.test(
          lowerContext
        ) &&
          !/\b(digital|ebook|download|software|license|virtual|shipping|ship|courier|parcel)\b/i.test(
            lowerContext
          )))
    ) {
      return {
        outcome: "unknown_applicability",
        reason:
          "Fulfillment/delivery is referenced without specifying whether goods are physical or digital.",
      };
    }

    if (
      caps.has("unknown_applicability") ||
      missingReqs.some((cap) => caps.has(`unclear_${cap.toLowerCase()}`))
    ) {
      return {
        outcome: "unknown_applicability",
        reason: `Applicability of [${missingReqs.join(", ")}] could not be confirmed from available context.`,
      };
    }

    return {
      outcome: "not_applicable",
      reason: `Required capability [${missingReqs.join(", ")}] is absent.`,
    };
  }

  // Trigger allCapabilities guard
  const allCaps = rule.triggerConditions.allCapabilities ?? [];
  if (
    allCaps.length > 0 &&
    !allCaps.every((c) => caps.has(c.toLowerCase()))
  ) {
    return {
      outcome: "not_applicable",
      reason: `Not all trigger capabilities [${allCaps.join(", ")}] are present.`,
    };
  }

  // Domain rules without requiredCapabilities apply to the matched domain
  if (rule.category === "domain") {
    return {
      outcome: "applicable",
      reason: `Core domain rule for '${domain}'.`,
    };
  }

  // Global security rules without requiredCapabilities
  if (rule.category === "security") {
    const anyCaps = rule.triggerConditions.anyCapabilities ?? [];
    if (anyCaps.length > 0) {
      if (anyCaps.some((c) => caps.has(c.toLowerCase()))) {
        return {
          outcome: "applicable",
          reason: `Matched security capability in [${anyCaps.join(", ")}].`,
        };
      }
      if (caps.size > 0) {
        return {
          outcome: "not_applicable",
          reason: `None of [${anyCaps.join(", ")}] detected in project capabilities.`,
        };
      }
    }
    return {
      outcome: "applicable",
      reason: "Baseline web/application security requirement rule.",
    };
  }

  // Global quality rules
  return {
    outcome: "applicable",
    reason: "Global requirement quality rule.",
  };
}

/**
 * Returns all candidate domain rules scoped to the given domain (empty for unsupported).
 */
export function retrieveCandidateDomainRules(
  domain: ProjectDomain
): KnowledgeRule[] {
  if (domain === "unsupported") {
    return [];
  }
  return DOMAIN_RULES.filter(
    (rule) => rule.isGlobal || rule.applicableDomains.includes(domain)
  );
}

/**
 * Retrieves all applicable KnowledgeRule entries for a given project domain and capability set.
 * Handles `"unsupported"` cleanly with zero domain-rule false positives.
 */
export function retrieveApplicableRules(
  domain: ProjectDomain,
  capabilities: string[],
  categories?: KnowledgeRuleCategory[]
): KnowledgeRule[] {
  const allowedCategories = categories ? new Set(categories) : null;
  return ALL_KNOWLEDGE_RULES.filter((rule) => {
    if (allowedCategories && !allowedCategories.has(rule.category)) {
      return false;
    }
    const { outcome } = evaluateRuleApplicability(rule, domain, capabilities);
    return outcome === "applicable";
  });
}
