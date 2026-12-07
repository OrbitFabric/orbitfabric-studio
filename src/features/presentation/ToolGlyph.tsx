const paths = {
  capture: "M3 7h3l2-3h4l2 3h3v9H3z M13 11a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  refresh: "M16 8a6 6 0 1 0 .1 4 M16 3v5h-5",
  open: "M3 6V4h5l2 2h6v2 M3 9h15l-3 7H3z",
} as const;

export function ToolGlyph({ action }: { action: keyof typeof paths }) {
  return <svg className="tool-glyph" aria-hidden="true" focusable="false" width="16" height="16"
    viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5"
    strokeLinecap="round" strokeLinejoin="round"><path d={paths[action]} /></svg>;
}
