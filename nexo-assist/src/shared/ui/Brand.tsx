export function Brand({ light = false }: { light?: boolean }) {
  return (
    <div
      className={`brand ${light ? 'brand--light' : ''}`}
      aria-label="Nexo Assist"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 32 32"
        width="30"
        height="30"
        fill="none"
      >
        <path d="M4 25V7h7l10 11V7h7v18h-7L11 14v11H4Z" fill="currentColor" />
        <path d="m4 7 7 7V7H4Zm17 11 7 7v-7h-7Z" fill="white" opacity=".35" />
      </svg>
      <span>
        Nexo <span className="brand__suffix">Assist</span>
      </span>
    </div>
  );
}
