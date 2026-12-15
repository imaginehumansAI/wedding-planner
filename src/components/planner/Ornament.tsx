/** Two linked rings with a little sprig of leaves, drawn in champagne gold. */
export function Ornament({ className = "ornament" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 140 64" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 40c14-2 24-6 34-14" />
      <path d="M18 38c-2-6 2-10 7-11-1 5-3 9-7 11Z" />
      <path d="M30 33c-1-6 3-10 8-10-1 5-4 8-8 10Z" />
      <circle cx="60" cy="38" r="15" />
      <circle cx="80" cy="38" r="15" />
      <path d="M80 23l-3-5h6l-3 5" />
      <path d="M132 40c-14-2-24-6-34-14" />
      <path d="M122 38c2-6-2-10-7-11 1 5 3 9 7 11Z" />
      <path d="M110 33c1-6-3-10-8-10 1 5 4 8 8 10Z" />
    </svg>
  );
}
