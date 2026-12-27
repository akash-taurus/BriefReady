"use client";

import { UI_COPY } from "@/lib/copy";
import type { OutOfScopeItem } from "@/lib/types";
import { EditedTag, StatusBadge } from "./StatusBadge";

export function OutOfScopeList({ items }: { items: OutOfScopeItem[] }) {
  if (items.length === 0) {
    return (
      <section className="oos-strip" aria-labelledby="oos-heading">
        <h3 className="oos-strip-label" id="oos-heading">
          {UI_COPY.outOfScopeHeading}
        </h3>
        <span className="oos-strip-sep" aria-hidden="true">
          ·
        </span>
        <span className="oos-strip-empty">None stated in this request</span>
      </section>
    );
  }

  return (
    <section className="oos-section" aria-labelledby="oos-heading">
      <div className="section-head-row">
        <h3 className="audit-group-label" id="oos-heading" style={{ margin: 0 }}>
          OUT OF SCOPE <span className="group-count">({items.length})</span>
        </h3>
        <span className="muted-mono">Verified exclusions</span>
      </div>
      <ul className="oos-list">
        {items.map((item) => (
          <li key={item.id} className="oos-card">
            <div className="audit-card-top">
              <div className="audit-badges">
                <StatusBadge status={item.status} />
                {item.editedByUser && <EditedTag />}
              </div>
            </div>
            <p className="audit-value">{item.value}</p>
            {item.sourceQuote && (
              <blockquote
                className={`quote-block${
                  item.status === "unclear" ? " unclear" : " confirmed"
                }`}
              >
                <span>&ldquo;{item.sourceQuote}&rdquo;</span>
              </blockquote>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
