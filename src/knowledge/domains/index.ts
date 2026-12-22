import type { DomainTemplate, KnowledgeRule } from "../../types/knowledge";
import type { ProjectDomain } from "../../types/rir";
import { BANKING_RULES, BANKING_TEMPLATE } from "./banking";
import { BOOKING_RULES, BOOKING_TEMPLATE } from "./booking";
import { ECOMMERCE_RULES, ECOMMERCE_TEMPLATE } from "./ecommerce";
import { EDUCATION_RULES, EDUCATION_TEMPLATE } from "./education";
import { GENERAL_WEB_RULES, GENERAL_WEB_TEMPLATE } from "./generalWeb";
import { HEALTHCARE_RULES, HEALTHCARE_TEMPLATE } from "./healthcare";

export const DOMAIN_TEMPLATES: Record<
  Exclude<ProjectDomain, "unsupported">,
  DomainTemplate
> = {
  ecommerce: ECOMMERCE_TEMPLATE,
  healthcare: HEALTHCARE_TEMPLATE,
  education: EDUCATION_TEMPLATE,
  banking_finance: BANKING_TEMPLATE,
  booking_reservation: BOOKING_TEMPLATE,
  general_web: GENERAL_WEB_TEMPLATE,
};

export const DOMAIN_RULES: KnowledgeRule[] = [
  ...ECOMMERCE_RULES,
  ...HEALTHCARE_RULES,
  ...EDUCATION_RULES,
  ...BANKING_RULES,
  ...BOOKING_RULES,
  ...GENERAL_WEB_RULES,
];

export {
  ECOMMERCE_TEMPLATE,
  ECOMMERCE_RULES,
  HEALTHCARE_TEMPLATE,
  HEALTHCARE_RULES,
  EDUCATION_TEMPLATE,
  EDUCATION_RULES,
  BANKING_TEMPLATE,
  BANKING_RULES,
  BOOKING_TEMPLATE,
  BOOKING_RULES,
  GENERAL_WEB_TEMPLATE,
  GENERAL_WEB_RULES,
};
