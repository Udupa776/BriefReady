export const CAPABILITY_ALIASES: Record<string, string> = {
  rbac: "role_based_access",
  minor_guardian_access: "minor_users",
  guest_checkout: "guest_access",
};

export function normalizeCapabilitySlug(capability: string): string {
  const normalized = capability.trim().toLowerCase();
  return CAPABILITY_ALIASES[normalized] ?? normalized;
}

export function normalizeCapabilities(capabilities: string[]): Set<string> {
  const set = new Set<string>();
  for (const cap of capabilities) {
    const slug = normalizeCapabilitySlug(cap);
    if (slug.length > 0) {
      set.add(slug);
    }
  }
  return set;
}
