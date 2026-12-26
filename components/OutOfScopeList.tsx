"use client";

import { UI_COPY } from "@/lib/copy";
import type { OutOfScopeItem } from "@/lib/types";
import { EditedTag, StatusBadge } from "./StatusBadge";

export function OutOfScopeList({ items }: { items: OutOfScopeItem[] }) {
  return (
    <section className="oos-section" aria-labelledby="oos-heading">
      <h3 id="oos-heading">{UI_COPY.outOfScopeHeading}</h3>
      {items.length === 0 ? (
        <p className="oos-empty">{UI_COPY.outOfScopeEmpty}</p>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item.id} className="oos-item">
              <StatusBadge status={item.status} />
              {item.editedByUser && <EditedTag />}
              <span>{item.value}</span>
              {item.sourceQuote && <em>“{item.sourceQuote}”</em>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
