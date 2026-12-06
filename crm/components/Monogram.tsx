export function Monogram({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="23" stroke="currentColor" strokeWidth="2" />
      <path
        d="M44 22c0-6-24-6-24 6 0 8 24 6 24 14 0 8-24 8-24-2"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
