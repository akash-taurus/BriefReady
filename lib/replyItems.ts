/**
 * Maps verified extract items back to raw proposals so `diffBrief()` can
 * re-verify quotes against the reply text.
 */

import type { BriefItem, RawBriefItem } from "./types";

export function briefItemsToRaw(items: readonly BriefItem[]): RawBriefItem[] {
  return items.map((item) => ({
    id: item.id,
    field: item.field,
    value: item.value,
    proposedStatus:
      item.status === "confirmed" || item.status === "unclear"
        ? item.status
        : "missing",
    sourceQuote: item.sourceQuote,
    numbersOrDates: [...item.numbersOrDates],
  }));
}
