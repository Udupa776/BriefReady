"use client";

import { useBriefReadyStore } from "@/stores/projectStore";

export function useBriefReady() {
  return useBriefReadyStore();
}
