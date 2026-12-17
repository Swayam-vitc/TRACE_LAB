interface BrandMarkProps {
  onClick?: () => void;
  compact?: boolean;
}

export function BrandMark({ onClick, compact = false }: BrandMarkProps) {
  const inner = (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <rect
          x="2"
          y="2"
          width="20"
          height="20"
          rx="5"
          fill="var(--accent-soft)"
          stroke="var(--accent)"
          strokeWidth="1.5"
        />
        <path
          d="M7 8.5H13M10 8.5V16M14.5 11.5L17 13.5L14.5 15.5"
          stroke="var(--accent)"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {!compact && (
        <span
          style={{
            fontWeight: 700,
            fontSize: '15px',
            letterSpacing: '-0.02em',
            color: 'var(--text-primary)',
          }}
        >
          TraceLab
        </span>
      )}
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        style={{
          background: 'none',
          border: 'none',
          padding: '4px 6px',
          margin: '-4px -6px',
          borderRadius: 'var(--radius-sm)',
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
        }}
        aria-label="TraceLab home"
      >
        {inner}
      </button>
    );
  }

  return inner;
}
