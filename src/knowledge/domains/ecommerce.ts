import type { DomainTemplate, KnowledgeRule } from "../../types/knowledge";
import { PUBLIC_REFERENCES } from "../references";

export const ECOMMERCE_TEMPLATE: DomainTemplate = {
  domain: "ecommerce",
  displayName: "E-Commerce & Online Storefront",
  description:
    "Online retail, catalog browsing, shopping cart, checkout, payment processing, and conditional physical or digital fulfillment.",
  coreCapabilities: [
    "product_catalog",
    "cart_checkout",
    "online_payment",
    "order_management",
  ],
  optionalCapabilities: [
    "physical_shipping",
    "digital_delivery",
    "digital_only",
    "guest_access",
    "user_authentication",
    "inventory_management",
    "promotions_discounts",
  ],
  keywords: [
    "ecommerce",
    "e-commerce",
    "store",
    "storefront",
    "shop",
    "cart",
    "checkout",
    "product",
    "order",
    "shipping",
    "payment",
    "refund",
  ],
  ruleIds: [
    "DR-EC-001",
    "DR-EC-002",
    "DR-EC-003",
    "DR-EC-004",
    "DR-EC-005",
    "DR-EC-006",
    "DR-EC-007",
    "DR-EC-008",
  ],
};

export const ECOMMERCE_RULES: KnowledgeRule[] = [
  {
    ruleId: "DR-EC-001",
    version: "1.0.0",
    category: "domain",
    title: "Checkout State Flow & Order Confirmation Rules",
    applicableDomains: ["ecommerce"],
    isGlobal: false,
    applicableCapabilities: ["cart_checkout", "online_payment"],
    triggerConditions: {
      anyKeywords: ["checkout", "cart", "order", "purchase", "buy"],
      anyCapabilities: ["cart_checkout", "online_payment"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies to e-commerce systems supporting shopping carts or purchase checkout.",
    },
    expectedRequirementOrDecision:
      "Define checkout steps, order confirmation criteria, cart expiration/persistence, and invalid-cart handling.",
    detectionMethodology:
      "Checks RIR requirements for explicit checkout transition rules, confirmation outcomes, and cart state constraints.",
    findingClassification: "domain_gap",
    suggestedSeverity: "high",
    explanationTemplate:
      "E-commerce checkout requirements should specify state transitions from cart to order confirmation and handle abandoned or invalid cart items.",
    clarificationQuestion:
      "What exact steps are required to move from cart to confirmed order, and how long should cart items persist?",
    reference: PUBLIC_REFERENCES.DOMAIN_ENGINEERING_PRACTICE,
    limitations:
      "Checks presence of checkout decision coverage in requirements; does not validate UX layout or third-party checkout SDKs.",
  },
  {
    ruleId: "DR-EC-002",
    version: "1.0.0",
    category: "domain",
    title: "Online Payment Gateway & Failure Handling",
    applicableDomains: ["ecommerce"],
    isGlobal: false,
    applicableCapabilities: ["online_payment"],
    triggerConditions: {
      anyKeywords: ["pay", "payment", "card", "stripe", "checkout", "billing"],
      anyCapabilities: ["online_payment"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["online_payment"],
      excludedCapabilities: ["offline_payment_only"],
      conditionDescription:
        "Applies when the storefront processes online payments (cards, wallets, or payment gateways).",
    },
    expectedRequirementOrDecision:
      "Specify supported payment methods, payment gateway failure/retry behaviour, idempotency, and order state on declined payments.",
    detectionMethodology:
      "Verifies whether payment capability is paired with explicit payment method, decline handling, and confirmation rules.",
    findingClassification: "missing_decision",
    suggestedSeverity: "high",
    explanationTemplate:
      "Online payment capability is present, but payment provider boundaries, accepted methods, and failed/pending payment handling are incomplete.",
    clarificationQuestion:
      "Which payment methods and gateway providers are supported, and what happens to the cart/order when a payment fails or times out?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_PAYMENT_BOUNDARY,
    limitations:
      "Flags missing payment requirement decisions; does not test payment processor integration or PCI compliance.",
  },
  {
    ruleId: "DR-EC-003",
    version: "1.0.0",
    category: "domain",
    title: "Physical Shipping, Tracking & Delivery SLA Rules",
    applicableDomains: ["ecommerce"],
    isGlobal: false,
    applicableCapabilities: ["physical_shipping"],
    triggerConditions: {
      anyKeywords: [
        "shipping",
        "ship",
        "delivery",
        "tracking",
        "courier",
        "parcel",
        "address",
      ],
      anyCapabilities: ["physical_shipping"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["physical_shipping"],
      excludedCapabilities: [
        "digital_only",
        "digital_goods_only",
        "no_physical_shipping",
      ],
      conditionDescription:
        "Applies ONLY when physical_shipping capability is present; marks not_applicable for digital-only storefronts.",
    },
    expectedRequirementOrDecision:
      "Define shipping regions, shipping cost calculation, carrier/tracking updates, delivery address validation, and failed-delivery handling.",
    detectionMethodology:
      "Evaluates tri-state applicability for physical_shipping and checks whether shipping costs, regions, and tracking requirements are specified.",
    findingClassification: "missing_decision",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Physical shipping is in scope, yet key fulfillment decisions (supported regions, shipping fee rules, carrier tracking, or failed delivery handling) are missing.",
    clarificationQuestion:
      "Which geographic regions are supported for physical shipping, how are shipping rates calculated, and how are tracking updates provided?",
    reference: PUBLIC_REFERENCES.DOMAIN_ENGINEERING_PRACTICE,
    limitations:
      "Conditional on physical_shipping capability; returns not_applicable when digital_only is specified or unknown_applicability if fulfillment mode is unclear.",
  },
  {
    ruleId: "DR-EC-004",
    version: "1.0.0",
    category: "domain",
    title: "Digital Goods Delivery & Access Control",
    applicableDomains: ["ecommerce"],
    isGlobal: false,
    applicableCapabilities: ["digital_delivery", "digital_only"],
    triggerConditions: {
      anyKeywords: [
        "download",
        "digital",
        "ebook",
        "license",
        "key",
        "streaming",
      ],
      anyCapabilities: ["digital_delivery", "digital_only"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["digital_delivery"],
      excludedCapabilities: ["physical_only"],
      conditionDescription:
        "Applies only when products are fulfilled electronically via downloads, licenses, or digital access.",
    },
    expectedRequirementOrDecision:
      "Specify download link expiration, license key delivery, device/download limits, and post-purchase revocation on refund.",
    detectionMethodology:
      "Checks digital fulfillment requirements for link/license expiry, access limits, and refund revocation decisions.",
    findingClassification: "missing_decision",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Digital product delivery is indicated without specifying download expiration, access limits, or license revocation upon refund.",
    clarificationQuestion:
      "How are digital items delivered after payment, and are download counts or link expirations enforced?",
    reference: PUBLIC_REFERENCES.DOMAIN_ENGINEERING_PRACTICE,
    limitations:
      "Applies only when digital_delivery is detected; does not verify DRM enforcement.",
  },
  {
    ruleId: "DR-EC-005",
    version: "1.0.0",
    category: "domain",
    title: "Refund, Return & Order Cancellation Policy",
    applicableDomains: ["ecommerce"],
    isGlobal: false,
    applicableCapabilities: ["online_payment", "cart_checkout"],
    triggerConditions: {
      anyKeywords: ["refund", "return", "cancel", "cancellation", "chargeback"],
      anyCapabilities: ["online_payment", "cart_checkout"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["online_payment"],
      conditionDescription:
        "Applies when customers pay online for orders that may later be cancelled, returned, or refunded.",
    },
    expectedRequirementOrDecision:
      "Define cancellation eligibility window (before vs after fulfillment), refund calculation, partial refunds, and return approval workflow.",
    detectionMethodology:
      "Scans RIR requirements for cancellation window, refund triggers, and state transitions after payment.",
    findingClassification: "missing_decision",
    suggestedSeverity: "high",
    explanationTemplate:
      "Online orders require clear cancellation and refund rules (eligibility window, partial vs full refund, and post-shipment return handling).",
    clarificationQuestion:
      "Under what conditions can a customer cancel an order or request a refund, and what is the refund eligibility window?",
    reference: PUBLIC_REFERENCES.NASA_SE_VALIDATION_COMPLETENESS,
    limitations:
      "Identifies missing policy decisions in requirements; does not evaluate legal consumer protection compliance.",
  },
  {
    ruleId: "DR-EC-006",
    version: "1.0.0",
    category: "domain",
    title: "Inventory Reservation & Concurrent Purchase Handling",
    applicableDomains: ["ecommerce"],
    isGlobal: false,
    applicableCapabilities: ["inventory_management", "physical_shipping", "cart_checkout"],
    triggerConditions: {
      anyKeywords: ["inventory", "stock", "quantity", "out of stock", "reserve"],
      anyCapabilities: ["inventory_management", "physical_shipping"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["physical_shipping"],
      excludedCapabilities: ["unlimited_digital_inventory"],
      conditionDescription:
        "Applies when limited-stock or physical inventory can be purchased concurrently by multiple shoppers.",
    },
    expectedRequirementOrDecision:
      "Specify when inventory is decremented/reserved (cart vs checkout vs payment) and behaviour when stock runs out mid-checkout.",
    detectionMethodology:
      "Checks requirements for stock reservation timing and overselling prevention rules.",
    findingClassification: "domain_gap",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Physical product checkout lacks explicit inventory reservation and concurrent out-of-stock handling rules.",
    clarificationQuestion:
      "When should stock be reserved (on cart add or payment confirmation), and how should out-of-stock race conditions be handled?",
    reference: PUBLIC_REFERENCES.NASA_SE_VALIDATION_COMPLETENESS,
    limitations:
      "Does not model database locking internals; flags missing functional inventory behaviour.",
  },
  {
    ruleId: "DR-EC-007",
    version: "1.0.0",
    category: "domain",
    title: "Tax, Discount & Pricing Calculation Rules",
    applicableDomains: ["ecommerce"],
    isGlobal: false,
    applicableCapabilities: ["online_payment", "promotions_discounts"],
    triggerConditions: {
      anyKeywords: ["tax", "vat", "gst", "discount", "coupon", "promo", "price"],
      anyCapabilities: ["online_payment", "promotions_discounts"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["online_payment"],
      conditionDescription:
        "Applies when monetary totals are calculated during online checkout.",
    },
    expectedRequirementOrDecision:
      "Specify currency support, tax calculation responsibility/jurisdiction, discount stacking rules, and price rounding.",
    detectionMethodology:
      "Inspects checkout and pricing requirements for explicit currency, tax, and discount calculation decisions.",
    findingClassification: "missing_decision",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Monetary checkout totals are required, but currency, tax inclusion/calculation, and promotional discount rules are unspecified.",
    clarificationQuestion:
      "Which currencies are supported, how are taxes calculated, and can promotional codes stack?",
    reference: PUBLIC_REFERENCES.ISO_29148_COMPLETE_CONSISTENT,
    limitations:
      "Identifies missing pricing/tax decisions; does not validate regional tax rate tables.",
  },
  {
    ruleId: "DR-EC-008",
    version: "1.0.0",
    category: "domain",
    title: "Guest vs. Authenticated Checkout Policy Consistency",
    applicableDomains: ["ecommerce"],
    isGlobal: false,
    applicableCapabilities: ["guest_access", "user_authentication", "cart_checkout"],
    triggerConditions: {
      anyKeywords: ["guest", "account", "login", "sign in", "anonymous"],
      anyCapabilities: ["guest_access", "cart_checkout"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies when e-commerce requirements mention guest shoppers or account creation at checkout.",
    },
    expectedRequirementOrDecision:
      "Explicitly state whether guest checkout is allowed, prohibited, or conditional, and how guest orders map to user accounts or order tracking.",
    detectionMethodology:
      "Checks checkout access policy clarity and flags missing guest-vs-authenticated boundary decisions.",
    findingClassification: "domain_gap",
    suggestedSeverity: "high",
    explanationTemplate:
      "Checkout identity policy must unambiguously specify whether guest checkout is allowed and how guests access order history/tracking.",
    clarificationQuestion:
      "Is guest checkout permitted without account login, and if so, how do guests track orders or request refunds?",
    reference: PUBLIC_REFERENCES.ISO_29148_COMPLETE_CONSISTENT,
    limitations:
      "Cross-policy contradictions are also evaluated separately by deterministic contradiction checks.",
  },
];
