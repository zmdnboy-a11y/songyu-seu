export function Mark({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <circle cx="40" cy="40" r="38" fill="#F6F3EC" stroke="#AD986E" strokeWidth="2" />
      <path d="M14 58c8-2 16 3 26 3s18-5 26-3" fill="none" stroke="#587558" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M40 18 L52 36 H28 Z" fill="#587558" />
      <path d="M40 26 L56 46 H24 Z" fill="#4a684b" />
      <path d="M40 36 L58 56 H22 Z" fill="#3f5740" />
      <rect x="38" y="54" width="4" height="8" fill="#5c584f" rx="1" />
    </svg>
  );
}

export function Logo({ size = "md", wordmark = true }: { size?: "sm" | "md" | "lg"; wordmark?: boolean }) {
  const mark = size === "lg" ? "h-14 w-14" : size === "sm" ? "h-8 w-8" : "h-10 w-10";
  const text = size === "lg" ? "text-3xl" : size === "sm" ? "text-xl" : "text-2xl";
  return (
    <span className="inline-flex items-center gap-2 text-ink">
      <Mark className={mark} />
      {wordmark && <span className={`serif font-semibold tracking-wide ${text}`}>松遇</span>}
    </span>
  );
}
