interface LogoMarkProps {
  size?: number;
}

export function LogoMark({ size = 36 }: LogoMarkProps) {
  return (
    <svg
      className="logo-mark"
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <g transform="translate(20 20)" fill="currentColor">
        {[0, 60, 120].map((angle) => (
          <g key={angle} transform={`rotate(${angle})`}>
            <path d="M0 -15.5C4.4 -10.8 4.7 -5.2 0 -1.8C-4.7 -5.2 -4.4 -10.8 0 -15.5Z" />
            <path d="M0 15.5C-3.6 12.5 -3.8 8.6 0 6.2C3.8 8.6 3.6 12.5 0 15.5Z" opacity="0.82" />
          </g>
        ))}
      </g>
      <circle cx="20" cy="20" r="3.3" fill="var(--accent)" />
    </svg>
  );
}

export function Brand() {
  return (
    <div className="brand" aria-label="Hone writing studio">
      <span className="brand-mark">
        <LogoMark size={38} />
      </span>
      <span className="brand-copy">
        <span className="brand-word">Hone</span>
        <span className="brand-sub">writing studio</span>
      </span>
    </div>
  );
}
