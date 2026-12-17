export const NODE_SHAPES = [
  { id: "rect", label: "Rectangle", hint: "Standard topic card" },
  { id: "pill", label: "Pill", hint: "Smooth flow / concept" },
  { id: "circle", label: "Circle", hint: "EX / example / milestone" },
  { id: "hexagon", label: "Hexagon", hint: "Service / proxy / engine" },
  { id: "diamond", label: "Diamond", hint: "Decision / condition" },
  { id: "bevel", label: "Bevel", hint: "API / module / layer" },
  { id: "note", label: "Note", hint: "Tip / warning / callout" },
];

export const NODE_COLORS = [
  { id: "", label: "Auto (Status)", swatch: "linear-gradient(135deg,#A78BFA,#38BDF8,#34D399)" },
  { id: "#38BDF8", label: "Cyan", swatch: "#38BDF8" },
  { id: "#A78BFA", label: "Violet", swatch: "#A78BFA" },
  { id: "#34D399", label: "Emerald", swatch: "#34D399" },
  { id: "#F472B6", label: "Rose", swatch: "#F472B6" },
  { id: "#FBBF24", label: "Amber", swatch: "#FBBF24" },
  { id: "#FB7185", label: "Crimson", swatch: "#FB7185" },
];

export const BLOCK_COLORS = ["#38BDF8", "#A78BFA", "#34D399", "#F472B6", "#FBBF24", "#F87171"];

export function ShapeGlyph({ shape = "rect", size = 16, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      {shape === "pill" && <rect x="2.5" y="6" width="19" height="12" rx="6" stroke="currentColor" strokeWidth="1.9" />}
      {shape === "circle" && <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.9" />}
      {shape === "hexagon" && (
        <polygon points="6.5,4 17.5,4 22,12 17.5,20 6.5,20 2,12" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
      )}
      {shape === "diamond" && (
        <polygon points="12,3 21.5,12 12,21 2.5,12" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
      )}
      {shape === "bevel" && (
        <polygon points="6,4.5 18,4.5 21.5,8.5 21.5,15.5 18,19.5 6,19.5 2.5,15.5 2.5,8.5" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
      )}
      {shape === "note" && (
        <>
          <path d="M4 4.5H15.5L20 9V19.5H4V4.5Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M15.5 4.5V9H20" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
        </>
      )}
      {(shape === "rect" || !["pill", "circle", "hexagon", "diamond", "bevel", "note"].includes(shape)) && (
        <rect x="3" y="5.5" width="18" height="13" rx="3" stroke="currentColor" strokeWidth="1.9" />
      )}
    </svg>
  );
}
