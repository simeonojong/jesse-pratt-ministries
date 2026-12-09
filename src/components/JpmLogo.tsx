import React from "react";

interface JpmLogoProps {
  variant?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Bespoke geometric chamfered wordmark for Jesse Pratt Ministries,
 * styled in the official #021024 / #052659 / #5483B3 / #C1E8FF palette.
 */
export function JpmLogo({
  variant = "dark",
  size = "md",
  className = "",
}: JpmLogoProps) {
  const ink = variant === "dark" ? "#021024" : "#F2F7FC";
  const accent = variant === "dark" ? "#052659" : "#C1E8FF";
  const dotColor = variant === "dark" ? "#5483B3" : "#C1E8FF";

  const heightClass =
    size === "sm" ? "h-8" : size === "lg" ? "h-14" : "h-10";

  return (
    <svg
      viewBox="0 0 436 86"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${heightClass} w-auto select-none ${className}`}
      role="img"
      aria-label="Jesse Pratt Ministries"
    >
      <g
        stroke={ink}
        strokeWidth="5.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        {/* j */}
        <path d="M18 18 L18 52 L11 59 L5 59" />
        <circle cx="18" cy="7.5" r="3.6" fill={dotColor} stroke="none" />

        {/* e */}
        <path d="M62 49 L41 49 L34 42 L34 24 L41 17 L57 17 L64 24 L64 33 L35 33" />

        {/* s */}
        <path d="M104 17 L83 17 L76 24 L76 28 L82 33 L98 33 L105 39 L105 43 L98 49 L76 49" />

        {/* s */}
        <path d="M145 17 L124 17 L117 24 L117 28 L123 33 L139 33 L146 39 L146 43 L139 49 L117 49" />

        {/* e */}
        <path d="M186 49 L165 49 L158 42 L158 24 L165 17 L181 17 L188 24 L188 33 L159 33" />

        {/* p (hero octagonal bowl + luminous blue core dot) */}
        <path d="M206 17 L206 62" />
        <path d="M206 23 L213 17 L232 17 L239 24 L239 42 L232 49 L213 49 L206 43" />
        <circle cx="222.5" cy="33" r="4.8" fill={dotColor} stroke="none" />

        {/* r */}
        <path d="M256 49 L256 24 L263 17 L279 17" />

        {/* a */}
        <path d="M294 17 L315 17 L322 24 L322 49 L297 49 L290 42 L305 28" />

        {/* t */}
        <path d="M342 7 L342 42 L349 49 L362 49" />
        <path d="M334 19 L358 19" />

        {/* t */}
        <path d="M380 7 L380 42 L387 49 L400 49" />
        <path d="M372 19 L396 19" />
      </g>

      <text
        x="410"
        y="20"
        fill={ink}
        fillOpacity="0.5"
        fontSize="11"
        fontWeight="600"
        fontFamily="Outfit, sans-serif"
      >
        ®
      </text>

      <text
        x="402"
        y="76"
        textAnchor="end"
        fill={accent}
        fontSize="18"
        fontWeight="600"
        letterSpacing="6.5"
        fontFamily="Outfit, sans-serif"
      >
        MINISTRIES
      </text>
    </svg>
  );
}
