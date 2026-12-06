interface VidyaLogoProps {
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
}

export function VidyaLogo({
  size = "md",
  showSubtitle = false,
}: VidyaLogoProps) {
  const iconSize =
    size === "sm" ? "h-8 w-8" : size === "lg" ? "h-11 w-11" : "h-9 w-9";
  const textSize =
    size === "sm"
      ? "text-base"
      : size === "lg"
        ? "text-xl"
        : "text-lg";

  return (
    <span className="inline-flex items-center gap-3">
      <svg
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className={`${iconSize} shrink-0 transition-transform duration-200 group-hover:scale-105`}
      >
        <rect
          x="1.5"
          y="1.5"
          width="37"
          height="37"
          rx="8.5"
          fill="#000000"
          stroke="#FFFFFF"
          strokeWidth="2"
        />
        <path
          d="M10 12.5L20 27.5L30 12.5"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 22.5L20 30.5L30.5 22.5"
          stroke="#FFFFFF"
          strokeOpacity="0.65"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="20" cy="11.5" r="2.1" fill="#FFFFFF" />
      </svg>

      <span className="flex flex-col leading-none">
        <span
          className={`font-display ${textSize} font-bold tracking-tight text-white`}
        >
          Vidya Library
        </span>
        {showSubtitle && (
          <span className="font-display mt-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-neutral-400">
            Self-Study Sanctuary
          </span>
        )}
      </span>
    </span>
  );
}
