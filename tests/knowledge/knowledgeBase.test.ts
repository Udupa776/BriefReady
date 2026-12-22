import { describe, expect, it } from "vitest";
import {
  CONTRADICTION_PATTERNS,
  DOMAIN_RULES,
  DOMAIN_TEMPLATES,
  PUBLIC_REFERENCES,
  QUALITY_RULES,
  RISK_RULES,
  SECURITY_RULES,
} from "../../src/knowledge";
import { EngineeringReferenceSchema } from "../../src/types/findings";
import {
  ContradictionPatternSchema,
  DomainTemplateSchema,
  KnowledgeRuleSchema,
  RiskRuleSchema,
} from "../../src/types/knowledge";
import { RiskCategorySchema } from "../../src/types/risk";

describe("Knowledge Base Integrity & Schemas", () => {
  it("validates all PUBLIC_REFERENCES and ensures no fabricated clause citations", () => {
    const entries = Object.values(PUBLIC_REFERENCES);
    expect(entries.length).toBeGreaterThanOrEqual(10);

    for (const ref of entries) {
      const parsed = EngineeringReferenceSchema.safeParse(ref);
      expect(parsed.success).toBe(true);
      // Guard against fabricated standard clause numbers or false certification claims
      expect(ref.summary).not.toMatch(/\b(?:Section|Clause)\s+\d+(?:\.\d+)+/i);
      expect(ref.summary).not.toMatch(/\bcertified compliant\b/i);
    }
  });

  it("defines all 6 DomainTemplates and ~40 valid conditional DomainRules with unique IDs", () => {
    const templates = Object.values(DOMAIN_TEMPLATES);
    expect(templates).toHaveLength(6);
    for (const tpl of templates) {
      expect(DomainTemplateSchema.safeParse(tpl).success).toBe(true);
    }

    expect(DOMAIN_RULES).toHaveLength(40);
    const ids = new Set<string>();
    for (const rule of DOMAIN_RULES) {
      expect(KnowledgeRuleSchema.safeParse(rule).success).toBe(true);
      expect(ids.has(rule.ruleId)).toBe(false);
      ids.add(rule.ruleId);
    }
  });

  it("defines 20 valid QUALITY_RULES with unique IDs", () => {
    expect(QUALITY_RULES).toHaveLength(20);
    const ids = new Set<string>();
    for (const rule of QUALITY_RULES) {
      expect(KnowledgeRuleSchema.safeParse(rule).success).toBe(true);
      expect(rule.category).toBe("quality");
      expect(ids.has(rule.ruleId)).toBe(false);
      ids.add(rule.ruleId);
    }
  });

  it("defines 15 valid SECURITY_RULES noting requirement-level limitations", () => {
    expect(SECURITY_RULES).toHaveLength(15);
    const ids = new Set<string>();
    for (const rule of SECURITY_RULES) {
      expect(KnowledgeRuleSchema.safeParse(rule).success).toBe(true);
      expect(rule.category).toBe("security");
      expect(rule.limitations.toLowerCase()).toContain("not");
      expect(rule.limitations.toLowerCase()).toContain("unbuilt");
      expect(ids.has(rule.ruleId)).toBe(false);
      ids.add(rule.ruleId);
    }
  });

  it("defines 15 valid RISK_RULES covering all 14 RiskCategories", () => {
    expect(RISK_RULES).toHaveLength(15);
    const ids = new Set<string>();
    const coveredCategories = new Set<string>();

    for (const rule of RISK_RULES) {
      expect(RiskRuleSchema.safeParse(rule).success).toBe(true);
      expect(ids.has(rule.ruleId)).toBe(false);
      ids.add(rule.ruleId);
      coveredCategories.add(rule.category);
    }

    for (const cat of RiskCategorySchema.options) {
      expect(coveredCategories.has(cat)).toBe(true);
    }
  });

  it("defines 10 valid CONTRADICTION_PATTERNS with unique IDs", () => {
    expect(CONTRADICTION_PATTERNS).toHaveLength(10);
    const ids = new Set<string>();
    for (const pattern of CONTRADICTION_PATTERNS) {
      expect(ContradictionPatternSchema.safeParse(pattern).success).toBe(true);
      expect(ids.has(pattern.patternId)).toBe(false);
      ids.add(pattern.patternId);
    }
  });
});
