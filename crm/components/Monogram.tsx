export function Monogram({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="23" stroke="currentColor" strokeWidth="2" />
      <path d="M17 19.5H47L17 44.5H47" stroke="currentColor" strokeWidth="2.25" strokeLinejoin="miter" />
    </svg>
  );
}
