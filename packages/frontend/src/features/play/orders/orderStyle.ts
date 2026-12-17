export const orderStyle = {
  draft: {
    outline: "fill-sky-400/10 stroke-sky-300",
    dash: "3 2",
    color: "#38bdf8",
    pill: "bg-sky-400/20 text-sky-200",
    banner: "bg-sky-300 text-sky-950",
  },
  committed: {
    outline:
      "fill-amber-400/10 stroke-amber-300 text-amber-400/20 bg-[repeating-linear-gradient(135deg,transparent_0_5px,currentColor_5px_6px)]",
    dash: "8 2",
    color: "#fde047",
    pill: "bg-amber-400/20 text-amber-200",
    banner: "bg-amber-300 text-amber-950",
  },
} as const
