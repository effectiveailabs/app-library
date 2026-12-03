export function BrandMark({ className = 'size-8' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="currentColor" />
      <path
        d="M10.5 7.5h7.5l4 4v12a1 1 0 0 1-1 1h-10.5a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z"
        fill="none"
        stroke="var(--background)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="m12.5 17 2.5 2.5 4.5-5"
        stroke="var(--brand)"
        strokeWidth="1.9"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
