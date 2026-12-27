"use client";

interface BrandLockupProps {
  className?: string;
}

export function BrandLockup({ className }: BrandLockupProps) {
  return (
    <div className={className ? `brand-lockup ${className}` : "brand-lockup"}>
      <svg
        className="brand-icon"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M14 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8L14 2.5Z" />
        <path d="M14 2.5V8h5.5" />
        <path d="m9 14.5 2 2 4.25-4.5" />
      </svg>
      <span className="brand-name">BriefReady</span>
      <span className="version-pill">BETA</span>
    </div>
  );
}
