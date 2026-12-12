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
        : "text-[17px]";

  return (
    <span className="inline-flex items-center gap-2.5">
      <svg
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className={`${iconSize} shrink-0 transition-transform duration-200 group-hover:scale-105`}
      >
        <rect x="1.5" y="1.5" width="37" height="37" rx="10" fill="#15130e" />
        <path
          d="M10 12.5L20 27.5L30 12.5"
          stroke="#f6f1e7"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 22.5L20 30.5L30.5 22.5"
          stroke="#8fd3b0"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="20" cy="11.5" r="2.1" fill="#3ecf8e" />
      </svg>

      <span className="flex flex-col leading-none">
        <span
          className={`font-display ${textSize} font-bold tracking-[-0.02em] text-[#15130e]`}
        >
          Vidya Library
        </span>
        {showSubtitle && (
          <span className="font-mono-code mt-0.5 text-[9px] font-medium uppercase tracking-[0.14em] text-[#6d6554]">
            Self-Study Sanctuary
          </span>
        )}
      </span>
    </span>
  );
}
