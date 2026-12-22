import type { DomainTemplate, KnowledgeRule } from "../../types/knowledge";
import { PUBLIC_REFERENCES } from "../references";

export const BOOKING_TEMPLATE: DomainTemplate = {
  domain: "booking_reservation",
  displayName: "Booking & Reservation Systems",
  description:
    "Room, desk, facility, event, or service reservation portals with availability slots, concurrency locking, cancellations, and notifications.",
  coreCapabilities: [
    "appointment_booking",
    "resource_reservation",
    "user_authentication",
  ],
  optionalCapabilities: [
    "online_payment",
    "notifications",
    "reporting_export",
    "waitlist",
    "rescheduling",
    "admin_panel",
  ],
  keywords: [
    "booking",
    "book",
    "reserve",
    "reservation",
    "desk",
    "room",
    "availability",
    "slot",
    "calendar",
    "coworking",
    "venue",
    "table",
  ],
  ruleIds: [
    "DR-BK-001",
    "DR-BK-002",
    "DR-BK-003",
    "DR-BK-004",
    "DR-BK-005",
    "DR-BK-006",
  ],
};

export const BOOKING_RULES: KnowledgeRule[] = [
  {
    ruleId: "DR-BK-001",
    version: "1.0.0",
    category: "domain",
    title: "Availability Locking & Concurrent Reservation Prevention",
    applicableDomains: ["booking_reservation"],
    isGlobal: false,
    applicableCapabilities: ["appointment_booking", "resource_reservation"],
    triggerConditions: {
      anyKeywords: ["availability", "reserve", "book", "slot", "concurrent", "conflict"],
      anyCapabilities: ["appointment_booking", "resource_reservation"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies to reservation platforms where multiple users can attempt to reserve the same resource/slot.",
    },
    expectedRequirementOrDecision:
      "Define hold duration during checkout/confirmation and conflict resolution if another user books the slot first.",
    detectionMethodology:
      "Checks booking requirements for explicit slot locking, hold TTL, and double-booking conflict behaviour.",
    findingClassification: "domain_gap",
    suggestedSeverity: "high",
    explanationTemplate:
      "Reservation requirements lack concurrency rules specifying hold duration during booking and conflict handling for simultaneous requests.",
    clarificationQuestion:
      "How long is a room/slot temporarily held during booking confirmation, and how are simultaneous booking conflicts resolved?",
    reference: PUBLIC_REFERENCES.NASA_SE_VALIDATION_COMPLETENESS,
    limitations:
      "Flags missing functional concurrency rules; does not test runtime race conditions.",
  },
  {
    ruleId: "DR-BK-002",
    version: "1.0.0",
    category: "domain",
    title: "Cancellation, No-Show & Fee/Refund Window",
    applicableDomains: ["booking_reservation"],
    isGlobal: false,
    applicableCapabilities: ["appointment_booking", "resource_reservation", "online_payment"],
    triggerConditions: {
      anyKeywords: ["cancel", "cancellation", "refund", "fee", "no-show", "penalty"],
      anyCapabilities: ["appointment_booking", "resource_reservation", "online_payment"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies to reservation workflows where bookings can be cancelled, modified, or abandoned.",
    },
    expectedRequirementOrDecision:
      "Specify cancellation cutoff hours, tiered refund/fee percentages, and automated release of cancelled capacity.",
    detectionMethodology:
      "Scans booking requirements for cancellation notice periods, fee/refund formulas, and no-show policies.",
    findingClassification: "missing_decision",
    suggestedSeverity: "high",
    explanationTemplate:
      "Reservation flow lacks explicit cancellation notice windows, fee/refund tiers, and no-show slot release rules.",
    clarificationQuestion:
      "What is the cancellation cutoff window, what fees or refund percentages apply, and when is a no-show slot released?",
    reference: PUBLIC_REFERENCES.ISO_29148_VERIFIABLE,
    limitations:
      "Identifies missing cancellation policy decisions in requirements.",
  },
  {
    ruleId: "DR-BK-003",
    version: "1.0.0",
    category: "domain",
    title: "Timezone, Operating Hours & Buffer Handling",
    applicableDomains: ["booking_reservation"],
    isGlobal: false,
    applicableCapabilities: ["appointment_booking", "resource_reservation"],
    triggerConditions: {
      anyKeywords: ["timezone", "hours", "buffer", "cleanup", "schedule", "time"],
      anyCapabilities: ["appointment_booking", "resource_reservation"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies when reservations span time-bound slots, facility operating hours, or multi-timezone users.",
    },
    expectedRequirementOrDecision:
      "Specify resource vs user timezone display, operating/holiday hours, minimum/maximum booking duration, and turnaround buffer time.",
    detectionMethodology:
      "Checks reservation rules for timezone authority, operating hours, duration bounds, and buffer intervals.",
    findingClassification: "missing_decision",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Booking requirements omit timezone conventions, operating hours/blackout dates, duration limits, and turnaround buffers.",
    clarificationQuestion:
      "Are booking times anchored to the facility timezone, what are min/max booking durations, and is a cleanup buffer needed between bookings?",
    reference: PUBLIC_REFERENCES.DOMAIN_ENGINEERING_PRACTICE,
    limitations:
      "Covers time-model completeness in specifications.",
  },
  {
    ruleId: "DR-BK-004",
    version: "1.0.0",
    category: "domain",
    title: "Capacity Limits & Overbooking Policy",
    applicableDomains: ["booking_reservation"],
    isGlobal: false,
    applicableCapabilities: ["appointment_booking", "resource_reservation"],
    triggerConditions: {
      anyKeywords: ["capacity", "seats", "overbook", "overbooking", "occupancy", "room"],
      anyCapabilities: ["appointment_booking", "resource_reservation"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies when rooms, desks, or sessions have fixed occupancy limits.",
    },
    expectedRequirementOrDecision:
      "Define maximum capacity per resource, whether overbooking is strictly forbidden, and admin override permissions if allowed.",
    detectionMethodology:
      "Inspects resource reservation rules for capacity bounds and overbooking policy.",
    findingClassification: "domain_gap",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Resource reservation requirements do not state capacity enforcement or whether administrative overbooking is allowed.",
    clarificationQuestion:
      "Is overbooking strictly prohibited for all resources, or can admins override capacity limits?",
    reference: PUBLIC_REFERENCES.ISO_29148_COMPLETE_CONSISTENT,
    limitations:
      "Checks requirement specification only.",
  },
  {
    ruleId: "DR-BK-005",
    version: "1.0.0",
    category: "domain",
    title: "Confirmation, Reminder & Modification Notifications",
    applicableDomains: ["booking_reservation"],
    isGlobal: false,
    applicableCapabilities: ["notifications", "appointment_booking", "resource_reservation"],
    triggerConditions: {
      anyKeywords: ["confirm", "confirmation", "reminder", "email", "sms", "notify"],
      anyCapabilities: ["notifications", "appointment_booking", "resource_reservation"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies when users expect confirmation receipts or reminders for reserved slots.",
    },
    expectedRequirementOrDecision:
      "Define notification channels (email/SMS/in-app), trigger events (booked, cancelled, rescheduled, reminder lead time), and failure fallback.",
    detectionMethodology:
      "Checks booking workflows for explicit confirmation receipt and reminder notification rules.",
    findingClassification: "missing_decision",
    suggestedSeverity: "low",
    explanationTemplate:
      "Reservation confirmation and reminder notification channels, timing, and delivery expectations are not specified.",
    clarificationQuestion:
      "Which notifications (confirmation, reminder lead time, cancellation notice) should be sent and via which channels?",
    reference: PUBLIC_REFERENCES.DOMAIN_ENGINEERING_PRACTICE,
    limitations:
      "Low-severity completeness check; does not inspect third-party email/SMS gateways.",
  },
  {
    ruleId: "DR-BK-006",
    version: "1.0.0",
    category: "domain",
    title: "Waitlist & Rescheduling Promotion Rules",
    applicableDomains: ["booking_reservation"],
    isGlobal: false,
    applicableCapabilities: ["waitlist", "rescheduling"],
    triggerConditions: {
      anyKeywords: ["waitlist", "queue", "reschedule", "modify booking"],
      anyCapabilities: ["waitlist", "rescheduling"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["waitlist"],
      conditionDescription:
        "Applies only when waitlist or automated slot-reassignment capabilities are requested.",
    },
    expectedRequirementOrDecision:
      "Specify waitlist ordering (FIFO vs priority), claim expiration window when a slot opens, and rescheduling limits.",
    detectionMethodology:
      "Evaluates conditional waitlist capability for ordering, claim timeout, and notification rules.",
    findingClassification: "missing_decision",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Waitlist capability is present without rules for promotion order, claim timeout, or auto-expiration.",
    clarificationQuestion:
      "How are waitlisted users prioritized when a slot opens, and how long do they have to claim it?",
    reference: PUBLIC_REFERENCES.NASA_SE_VALIDATION_COMPLETENESS,
    limitations:
      "Conditional on waitlist capability; returns not_applicable when waitlist is absent.",
  },
];
