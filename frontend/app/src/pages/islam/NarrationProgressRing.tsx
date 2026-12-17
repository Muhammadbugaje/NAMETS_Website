/** Circular download / buffering progress ring with a live percentage. */
export default function NarrationProgressRing({
  pct,
  size = 42,
  stroke = 4,
  className = '',
  label,
  indeterminate = false,
}: {
  /** 0–100; clamped. */
  pct: number
  size?: number
  stroke?: number
  className?: string
  label?: string
  indeterminate?: boolean
}) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(pct) ? pct : 0))
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const dash = indeterminate ? c * 0.28 : (clamped / 100) * c
  return (
    <span
      className={`narr-ring${indeterminate ? ' is-indeterminate' : ''}${className ? ` ${className}` : ''}`}
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={indeterminate ? undefined : Math.round(clamped)}
      aria-label={label || `Narration loading ${Math.round(clamped)}%`}
      title={label || `Narration ${indeterminate ? 'loading' : `downloaded ${Math.round(clamped)}%`}`}
    >
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
        <circle
          className="narr-ring-track"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
        />
        <circle
          className="narr-ring-fill"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      {!indeterminate && <b className="narr-ring-pct">{Math.round(clamped)}%</b>}
    </span>
  )
}
