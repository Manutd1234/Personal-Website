"use client";

import { useSyncExternalStore } from "react";
import { singaporeDay } from "@/content/role-dates";

// The static page is built on one day and read on another. Hydrate with the build
// day so the markup matches, then switch to the visitor's actual date.
const buildDay = process.env.NEXT_PUBLIC_BUILD_DAY ?? "";
const never = () => () => {};

/** Today in Singapore, as YYYY-MM-DD. */
export function useToday() {
  return useSyncExternalStore(never, () => singaporeDay(), () => buildDay);
}
