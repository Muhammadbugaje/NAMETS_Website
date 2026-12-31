/**
 * Custom NAMETS typographic lockup.
 *
 * Rendered as inline SVG so the letterforms, gold rule and accent stay
 * crisp at every pixel ratio and follow the surrounding text colour in both
 * light and dark themes (including the transparent home hero header). The
 * compact variant keeps only the wordmark for narrow phone top bars.
 */
function MainWord({ mini = false }: { mini?: boolean }) {
  return (
    <>
      <text
        x={mini ? 1 : 1}
        y={mini ? 22 : 23}
        className="nm-wm-main"
        fontSize={mini ? 23 : 23}
        letterSpacing={mini ? '2.1' : '2.5'}
      >
        NAMET<tspan className="nm-wm-accent">S</tspan>
      </text>
    </>
  )
}

export default function NametsWordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`nm-wordmark${className ? ' ' + className : ''}`} aria-label="NAMETS — Ahmadu Bello University" role="img">
      {/* Full lockup: wordmark + gold rule + university line */}
      <svg className="nm-wm nm-wm--full" viewBox="0 0 160 40" aria-hidden="true" focusable="false">
        <MainWord />
        <g className="nm-wm-subrow">
          <rect className="nm-wm-rule" x="2" y="31.6" width="21" height="1.5" rx="0.75" />
          <text x="27.5" y="35.4" className="nm-wm-sub" fontSize="7.1" letterSpacing="1.28">
            AHMADU BELLO UNIVERSITY
          </text>
        </g>
      </svg>
      {/* Compact lockup for phone top bars */}
      <svg className="nm-wm nm-wm--mini" viewBox="0 0 132 30" aria-hidden="true" focusable="false">
        <MainWord mini />
      </svg>
    </span>
  )
}
