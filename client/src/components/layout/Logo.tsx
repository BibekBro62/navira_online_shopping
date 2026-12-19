/**
 * Navira primary logo lockup.
 * Emblem: a serif-stroked "N" monogram, double-lined with a fine brass
 * hairline, underlined by a clay thread drape that ends in a dot — the
 * stitch motif ties the mark to tailoring. Wordmark: letterspaced
 * Playfair caps with the signature clay dot.
 * `dark` = sage on light surfaces · `light` = ivory/brass on sage/dark.
 */
export function Logo({
  variant = 'dark',
  className,
}: {
  variant?: 'dark' | 'light';
  className?: string;
}) {
  const main = variant === 'dark' ? '#33402F' : '#FDFBF6';
  const inner = variant === 'dark' ? '#A67C2E' : '#CBA35C';
  const thread = variant === 'dark' ? '#B34A32' : '#CBA35C';
  const dot = variant === 'dark' ? '#B34A32' : '#E0654A';

  return (
    <svg viewBox="0 0 560 150" className={className} role="img" aria-label="Navira">
      {/* Monogram */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M48 118 V34 L114 118 V34" stroke={main} strokeWidth="10" />
        <path d="M61 106 V50 L101 106 V50" stroke={inner} strokeWidth="2.5" opacity="0.85" />
        <path d="M34 126 C64 146 100 146 130 120" stroke={thread} strokeWidth="7" />
      </g>
      <circle cx="134" cy="116" r="7" fill={dot} />
      {/* Wordmark */}
      <text
        x="176"
        y="102"
        fontFamily="'Playfair Display', Georgia, 'Times New Roman', serif"
        fontSize="68"
        fontWeight="600"
        letterSpacing="11"
        textLength="318"
        lengthAdjust="spacingAndGlyphs"
        fill={main}
      >
        NAVIRA
      </text>
      <circle cx="514" cy="90" r="9.5" fill={dot} />
    </svg>
  );
}

export default Logo;
