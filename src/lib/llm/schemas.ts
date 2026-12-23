import {
  LLMExtractionResult,
  LLMExtractionResultSchema,
  LLMResolutionProposalResult,
  LLMResolutionProposalResultSchema,
} from "@/types";

const STRUCTURED_CONSTRAINT_STRICT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["id", "subject", "category", "operator", "value", "unit", "rawText"],
  properties: {
    id: { type: "string" },
    subject: { type: "string" },
    category: {
      type: "string",
      enum: [
        "numeric",
        "authentication",
        "authorization",
        "deadline",
        "action_policy",
        "behavioural",
        "data",
      ],
    },
    operator: {
      type: ["string", "null"],
      enum: [
        "<=",
        ">=",
        "==",
        "<",
        ">",
        "required",
        "prohibited",
        "allowed",
        null,
      ],
    },
    value: { type: ["string", "null"] },
    unit: { type: ["string", "null"] },
    rawText: { type: "string" },
  },
} as const;

export const GROQ_EXTRACTION_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "projectTitle",
    "summary",
    "domain",
    "detectedCapabilities",
    "businessObjectives",
    "targetUsers",
    "requirements",
    "assumptions",
    "deliverables",
    "semanticContradictionCandidates",
    "extraGapSuggestions",
    "fsmCandidate",
    "initialClarifications",
  ],
  properties: {
    projectTitle: { type: "string" },
    summary: { type: "string" },
    domain: {
      type: "string",
      enum: [
        "ecommerce",
        "healthcare",
        "education",
        "banking_finance",
        "booking_reservation",
        "general_web",
        "unsupported",
      ],
    },
    detectedCapabilities: { type: "array", items: { type: "string" } },
    businessObjectives: { type: "array", items: { type: "string" } },
    targetUsers: { type: "array", items: { type: "string" } },
    requirements: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "tempId",
          "title",
          "description",
          "category",
          "type",
          "status",
          "origin",
          "actor",
          "action",
          "object",
          "preconditions",
          "postconditions",
          "conditions",
          "constraints",
          "dependsOnTempIds",
          "priority",
          "sourceQuote",
          "acceptanceCriteria",
          "vagueTerms",
          "whyAmbiguous",
          "missingMeasurableInfo",
        ],
        properties: {
          tempId: { type: "string" },
          title: { type: "string" },
          description: { type: "string" },
          category: { type: "string" },
          type: { type: "string", enum: ["functional", "non_functional"] },
          status: {
            type: "string",
            enum: ["confirmed", "ambiguous", "missing", "conflicting"],
          },
          origin: {
            type: "string",
            enum: ["explicit_client_requirement", "ai_inferred_assumption"],
          },
          actor: { type: ["string", "null"] },
          action: { type: ["string", "null"] },
          object: { type: ["string", "null"] },
          preconditions: { type: "array", items: { type: "string" } },
          postconditions: { type: "array", items: { type: "string" } },
          conditions: { type: "array", items: { type: "string" } },
          constraints: {
            type: "array",
            items: STRUCTURED_CONSTRAINT_STRICT_SCHEMA,
          },
          dependsOnTempIds: { type: "array", items: { type: "string" } },
          priority: {
            type: "string",
            enum: ["critical", "high", "medium", "low"],
          },
          sourceQuote: { type: ["string", "null"] },
          acceptanceCriteria: { type: "array", items: { type: "string" } },
          vagueTerms: { type: "array", items: { type: "string" } },
          whyAmbiguous: { type: ["string", "null"] },
          missingMeasurableInfo: { type: "array", items: { type: "string" } },
        },
      },
    },
    assumptions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["statement", "rationale"],
        properties: {
          statement: { type: "string" },
          rationale: { type: "string" },
        },
      },
    },
    deliverables: { type: "array", items: { type: "string" } },
    semanticContradictionCandidates: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["tempIds", "explanation", "severity"],
        properties: {
          tempIds: { type: "array", items: { type: "string" } },
          explanation: { type: "string" },
          severity: {
            type: "string",
            enum: ["critical", "high", "medium", "low"],
          },
        },
      },
    },
    extraGapSuggestions: { type: "array", items: { type: "string" } },
    fsmCandidate: {
      anyOf: [
        { type: "null" },
        {
          type: "object",
          additionalProperties: false,
          required: [
            "states",
            "initialState",
            "goalStates",
            "transitions",
            "constraints",
          ],
          properties: {
            states: { type: "array", items: { type: "string" } },
            initialState: { type: "string" },
            goalStates: { type: "array", items: { type: "string" } },
            transitions: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: [
                  "id",
                  "from",
                  "event",
                  "to",
                  "guard",
                  "linkedRequirementId",
                ],
                properties: {
                  id: { type: "string" },
                  from: { type: "string" },
                  event: { type: "string" },
                  to: { type: "string" },
                  guard: { type: ["string", "null"] },
                  linkedRequirementId: { type: ["string", "null"] },
                },
              },
            },
            constraints: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: [
                  "state",
                  "forbiddenCondition",
                  "linkedRequirementId",
                ],
                properties: {
                  state: { type: "string" },
                  forbiddenCondition: { type: "string" },
                  linkedRequirementId: { type: ["string", "null"] },
                },
              },
            },
          },
        },
      ],
    },
    initialClarifications: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["group", "priority", "question", "whyAsked", "relatedTempIds"],
        properties: {
          group: { type: "string" },
          priority: {
            type: "string",
            enum: ["critical", "high", "medium", "low"],
          },
          question: { type: "string" },
          whyAsked: { type: "string" },
          relatedTempIds: { type: "array", items: { type: "string" } },
        },
      },
    },
  },
} as const;

export const GROQ_RESOLUTION_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["proposals"],
  properties: {
    proposals: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "questionId",
          "action",
          "targetRequirementId",
          "updatedFields",
          "rationale",
        ],
        properties: {
          questionId: { type: "string" },
          action: {
            type: "string",
            enum: [
              "update_requirement",
              "add_requirement",
              "resolve_contradiction",
              "mark_not_applicable",
            ],
          },
          targetRequirementId: { type: ["string", "null"] },
          updatedFields: {
            type: "object",
            additionalProperties: false,
            required: [
              "title",
              "description",
              "status",
              "priority",
              "constraints",
              "acceptanceCriteria",
            ],
            properties: {
              title: { type: ["string", "null"] },
              description: { type: ["string", "null"] },
              status: {
                type: ["string", "null"],
                enum: ["confirmed", "ambiguous", "missing", "conflicting", null],
              },
              priority: {
                type: ["string", "null"],
                enum: ["critical", "high", "medium", "low", null],
              },
              constraints: {
                anyOf: [
                  { type: "null" },
                  { type: "array", items: STRUCTURED_CONSTRAINT_STRICT_SCHEMA },
                ],
              },
              acceptanceCriteria: {
                anyOf: [
                  { type: "null" },
                  { type: "array", items: { type: "string" } },
                ],
              },
            },
          },
          rationale: { type: "string" },
        },
      },
    },
  },
} as const;

const GEMINI_CONSTRAINT_SCHEMA = {
  type: "OBJECT",
  required: ["id", "subject", "category", "rawText"],
  properties: {
    id: { type: "STRING" },
    subject: { type: "STRING" },
    category: {
      type: "STRING",
      enum: [
        "numeric",
        "authentication",
        "authorization",
        "deadline",
        "action_policy",
        "behavioural",
        "data",
      ],
    },
    operator: {
      type: "STRING",
      nullable: true,
      enum: [
        "<=",
        ">=",
        "==",
        "<",
        ">",
        "required",
        "prohibited",
        "allowed",
      ],
    },
    value: { type: "STRING", nullable: true },
    unit: { type: "STRING", nullable: true },
    rawText: { type: "STRING" },
  },
} as const;

export const GEMINI_EXTRACTION_RESPONSE_SCHEMA = {
  type: "OBJECT",
  required: [
    "projectTitle",
    "summary",
    "domain",
    "detectedCapabilities",
    "businessObjectives",
    "targetUsers",
    "requirements",
    "assumptions",
    "deliverables",
    "semanticContradictionCandidates",
    "extraGapSuggestions",
    "fsmCandidate",
    "initialClarifications",
  ],
  properties: {
    projectTitle: { type: "STRING" },
    summary: { type: "STRING" },
    domain: {
      type: "STRING",
      enum: [
        "ecommerce",
        "healthcare",
        "education",
        "banking_finance",
        "booking_reservation",
        "general_web",
        "unsupported",
      ],
    },
    detectedCapabilities: { type: "ARRAY", items: { type: "STRING" } },
    businessObjectives: { type: "ARRAY", items: { type: "STRING" } },
    targetUsers: { type: "ARRAY", items: { type: "STRING" } },
    requirements: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: [
          "tempId",
          "title",
          "description",
          "category",
          "type",
          "status",
          "origin",
          "preconditions",
          "postconditions",
          "conditions",
          "constraints",
          "dependsOnTempIds",
          "priority",
          "acceptanceCriteria",
          "vagueTerms",
          "missingMeasurableInfo",
        ],
        properties: {
          tempId: { type: "STRING" },
          title: { type: "STRING" },
          description: { type: "STRING" },
          category: { type: "STRING" },
          type: { type: "STRING", enum: ["functional", "non_functional"] },
          status: {
            type: "STRING",
            enum: ["confirmed", "ambiguous", "missing", "conflicting"],
          },
          origin: {
            type: "STRING",
            enum: ["explicit_client_requirement", "ai_inferred_assumption"],
          },
          actor: { type: "STRING", nullable: true },
          action: { type: "STRING", nullable: true },
          object: { type: "STRING", nullable: true },
          preconditions: { type: "ARRAY", items: { type: "STRING" } },
          postconditions: { type: "ARRAY", items: { type: "STRING" } },
          conditions: { type: "ARRAY", items: { type: "STRING" } },
          constraints: { type: "ARRAY", items: GEMINI_CONSTRAINT_SCHEMA },
          dependsOnTempIds: { type: "ARRAY", items: { type: "STRING" } },
          priority: {
            type: "STRING",
            enum: ["critical", "high", "medium", "low"],
          },
          sourceQuote: { type: "STRING", nullable: true },
          acceptanceCriteria: { type: "ARRAY", items: { type: "STRING" } },
          vagueTerms: { type: "ARRAY", items: { type: "STRING" } },
          whyAmbiguous: { type: "STRING", nullable: true },
          missingMeasurableInfo: { type: "ARRAY", items: { type: "STRING" } },
        },
      },
    },
    assumptions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["statement", "rationale"],
        properties: {
          statement: { type: "STRING" },
          rationale: { type: "STRING" },
        },
      },
    },
    deliverables: { type: "ARRAY", items: { type: "STRING" } },
    semanticContradictionCandidates: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["tempIds", "explanation", "severity"],
        properties: {
          tempIds: { type: "ARRAY", items: { type: "STRING" } },
          explanation: { type: "STRING" },
          severity: {
            type: "STRING",
            enum: ["critical", "high", "medium", "low"],
          },
        },
      },
    },
    extraGapSuggestions: { type: "ARRAY", items: { type: "STRING" } },
    fsmCandidate: {
      type: "OBJECT",
      nullable: true,
      required: ["states", "initialState", "goalStates", "transitions", "constraints"],
      properties: {
        states: { type: "ARRAY", items: { type: "STRING" } },
        initialState: { type: "STRING" },
        goalStates: { type: "ARRAY", items: { type: "STRING" } },
        transitions: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            required: ["id", "from", "event", "to"],
            properties: {
              id: { type: "STRING" },
              from: { type: "STRING" },
              event: { type: "STRING" },
              to: { type: "STRING" },
              guard: { type: "STRING", nullable: true },
              linkedRequirementId: { type: "STRING", nullable: true },
            },
          },
        },
        constraints: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            required: ["state", "forbiddenCondition"],
            properties: {
              state: { type: "STRING" },
              forbiddenCondition: { type: "STRING" },
              linkedRequirementId: { type: "STRING", nullable: true },
            },
          },
        },
      },
    },
    initialClarifications: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["group", "priority", "question", "whyAsked", "relatedTempIds"],
        properties: {
          group: { type: "STRING" },
          priority: {
            type: "STRING",
            enum: ["critical", "high", "medium", "low"],
          },
          question: { type: "STRING" },
          whyAsked: { type: "STRING" },
          relatedTempIds: { type: "ARRAY", items: { type: "STRING" } },
        },
      },
    },
  },
} as const;

export const GEMINI_RESOLUTION_RESPONSE_SCHEMA = {
  type: "OBJECT",
  required: ["proposals"],
  properties: {
    proposals: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["questionId", "action", "updatedFields", "rationale"],
        properties: {
          questionId: { type: "STRING" },
          action: {
            type: "STRING",
            enum: [
              "update_requirement",
              "add_requirement",
              "resolve_contradiction",
              "mark_not_applicable",
            ],
          },
          targetRequirementId: { type: "STRING", nullable: true },
          updatedFields: {
            type: "OBJECT",
            properties: {
              title: { type: "STRING", nullable: true },
              description: { type: "STRING", nullable: true },
              status: {
                type: "STRING",
                nullable: true,
                enum: ["confirmed", "ambiguous", "missing", "conflicting"],
              },
              priority: {
                type: "STRING",
                nullable: true,
                enum: ["critical", "high", "medium", "low"],
              },
              constraints: {
                type: "ARRAY",
                nullable: true,
                items: GEMINI_CONSTRAINT_SCHEMA,
              },
              acceptanceCriteria: {
                type: "ARRAY",
                nullable: true,
                items: { type: "STRING" },
              },
            },
          },
          rationale: { type: "STRING" },
        },
      },
    },
  },
} as const;

function stripMarkdownFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

function normalizeConstraint(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const obj = { ...(raw as Record<string, unknown>) };
  if (obj.operator === null || obj.operator === "") {
    delete obj.operator;
  }
  if (obj.value === null || obj.value === "") {
    delete obj.value;
  } else if (typeof obj.value === "string" && /^-?\d+(\.\d+)?$/.test(obj.value.trim())) {
    obj.value = Number(obj.value.trim());
  }
  if (obj.unit === null || obj.unit === "") {
    delete obj.unit;
  }
  return obj;
}

export function parseAndValidateExtractionResult(
  rawJsonText: string
): LLMExtractionResult {
  const cleaned = stripMarkdownFences(rawJsonText);
  const parsed = JSON.parse(cleaned) as Record<string, unknown>;

  if (parsed && typeof parsed === "object" && Array.isArray(parsed.requirements)) {
    parsed.requirements = parsed.requirements.map((req) => {
      if (!req || typeof req !== "object") return req;
      const r = { ...(req as Record<string, unknown>) };
      if (r.actor === undefined) r.actor = null;
      if (r.action === undefined) r.action = null;
      if (r.object === undefined) r.object = null;
      if (r.sourceQuote === undefined) r.sourceQuote = null;
      if (r.whyAmbiguous === undefined) r.whyAmbiguous = null;
      if (Array.isArray(r.constraints)) {
        r.constraints = r.constraints.map(normalizeConstraint);
      }
      return r;
    });
  }
  if (parsed && typeof parsed === "object") {
    if (parsed.fsmCandidate === undefined) {
      parsed.fsmCandidate = null;
    } else if (parsed.fsmCandidate && typeof parsed.fsmCandidate === "object") {
      const fsm = { ...(parsed.fsmCandidate as Record<string, unknown>) };
      if (Array.isArray(fsm.transitions)) {
        fsm.transitions = fsm.transitions.map((t) => {
          if (!t || typeof t !== "object") return t;
          const tr = { ...(t as Record<string, unknown>) };
          if (tr.guard === undefined) tr.guard = null;
          if (tr.linkedRequirementId === undefined) tr.linkedRequirementId = null;
          return tr;
        });
      }
      if (Array.isArray(fsm.constraints)) {
        fsm.constraints = fsm.constraints.map((c) => {
          if (!c || typeof c !== "object") return c;
          const co = { ...(c as Record<string, unknown>) };
          if (co.linkedRequirementId === undefined) co.linkedRequirementId = null;
          return co;
        });
      }
      parsed.fsmCandidate = fsm;
    }
  }

  return LLMExtractionResultSchema.parse(parsed);
}

export function parseAndValidateResolutionResult(
  rawJsonText: string
): LLMResolutionProposalResult {
  const cleaned = stripMarkdownFences(rawJsonText);
  const parsed = JSON.parse(cleaned) as Record<string, unknown>;

  if (parsed && typeof parsed === "object" && Array.isArray(parsed.proposals)) {
    parsed.proposals = parsed.proposals.map((prop) => {
      if (!prop || typeof prop !== "object") return prop;
      const p = { ...(prop as Record<string, unknown>) };
      if (p.updatedFields && typeof p.updatedFields === "object") {
        const uf = { ...(p.updatedFields as Record<string, unknown>) };
        if (Array.isArray(uf.constraints)) {
          uf.constraints = uf.constraints.map(normalizeConstraint);
        }
        p.updatedFields = {
          title: uf.title ?? null,
          description: uf.description ?? null,
          status: uf.status ?? null,
          priority: uf.priority ?? null,
          constraints: (uf.constraints as unknown[] | null | undefined) ?? null,
          acceptanceCriteria:
            (uf.acceptanceCriteria as string[] | null | undefined) ?? null,
        };
      }
      return p;
    });
  }

  return LLMResolutionProposalResultSchema.parse(parsed);
}
