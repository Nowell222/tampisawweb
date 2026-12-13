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
      {/* Subtle architectural botanical-spring crest */}
      <circle cx="32" cy="32" r="29" stroke={color} strokeWidth="1.2" strokeOpacity="0.65" />
      <path
        d="M32 13C27 19.5 23.5 24.8 23.5 30.2C23.5 34.9 27.3 38.6 32 38.6C36.7 38.6 40.5 34.9 40.5 30.2C40.5 24.8 37 19.5 32 13Z"
        stroke={color}
        strokeWidth="1.4"
      />
      <path
        d="M32 20V38.6"
        stroke={color}
        strokeWidth="1.1"
        strokeOpacity="0.7"
      />
      <path
        d="M17 44.5C21.2 42.3 25.6 42.3 32 44.5C38.4 46.7 42.8 46.7 47 44.5"
        stroke={color}
        strokeWidth="1.4"
      />
      <path
        d="M21 50C24.5 48.2 28 48.2 32 50C36 51.8 39.5 51.8 43 50"
        stroke={color}
        strokeWidth="1.2"
        strokeOpacity="0.75"
      />
    </svg>
  );
}
