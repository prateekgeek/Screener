'use client';

export default function AlertToggle({ enabled, onChange }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!enabled)}
      aria-pressed={enabled}
      className={`flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition-colors ${
        enabled
          ? 'border-amber-500/40 bg-amber-400/10 text-amber-400'
          : 'border-panel-700 bg-panel-800 text-ink-400 hover:text-ink-100'
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${
          enabled ? 'bg-amber-400 shadow-glow-amber animate-pulse-dot' : 'bg-ink-600'
        }`}
      />
      Alerts {enabled ? 'On' : 'Off'}
    </button>
  );
}
