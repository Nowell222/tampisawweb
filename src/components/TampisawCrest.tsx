export function TampisawCrest({
  className = 'h-9 w-9',
  color = 'currentColor',
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Rounded-square mountain spring emblem */}
      <rect
        x="4"
        y="4"
        width="56"
        height="56"
        rx="16"
        stroke={color}
        strokeWidth="2.4"
        strokeOpacity="0.9"
      />
      <path
        d="M14 35L25 20L34 31L40 24L50 35"
        stroke={color}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14 42C19 38.8 24 38.8 29 42C34 45.2 39 45.2 44 42C46.5 40.4 48.5 40 50 40.6"
        stroke={color}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M17 49.5C21.5 46.8 26 46.8 30.5 49.5C35 52.2 39.5 52.2 44 49.5C45.5 48.6 46.8 48.2 48 48.2"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeOpacity="0.72"
      />
    </svg>
  );
}
