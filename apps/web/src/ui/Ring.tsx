/** Indeterminate loader: one gold arc turning over a faint track. No props, by rule — it never measures anything. */
export function Ring() {
  return (
    <svg className="ring" viewBox="0 0 48 48" aria-hidden="true">
      <circle className="ring-track" cx="24" cy="24" r="20" />
      <circle className="ring-arc" cx="24" cy="24" r="20" />
    </svg>
  );
}
