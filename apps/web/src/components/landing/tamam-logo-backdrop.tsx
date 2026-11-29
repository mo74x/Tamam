export function TamamLogoBackdrop({
  variant = 'light',
  compact = false,
}: {
  variant?: 'light' | 'dark';
  compact?: boolean;
}) {
  const fillColor = variant === 'dark' ? '#FFFFFF' : '#101214';
  const strokeColor = variant === 'dark' ? '#52D1A8' : '#0B7A58';
  const frameStroke = variant === 'dark' ? 'rgba(255, 255, 255, 0.14)' : 'rgba(16, 18, 20, 0.08)';
  const checkOpacity = variant === 'dark' ? 0.06 : 0.045;
  const secondaryOpacity = variant === 'dark' ? 0.045 : 0.035;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Primary drifting transparent Tamam logo mark */}
      <svg
        viewBox="0 0 160 160"
        className={`logo-drift absolute ${
          compact
            ? '-left-10 -bottom-16 h-[260px] w-[260px] sm:h-[310px] sm:w-[310px]'
            : '-left-24 top-8 h-[420px] w-[420px] sm:h-[520px] sm:w-[520px] lg:-left-16 lg:h-[600px] lg:w-[600px]'
        }`}
      >
        <path
          d="M32 4h96a28 28 0 0 1 28 28v96a28 28 0 0 1-28 28H32a28 28 0 0 1-28-28V32A28 28 0 0 1 32 4z"
          fill="none"
          stroke={frameStroke}
          strokeWidth="1.5"
        />
        <path
          d="M100 40h40v20h-20v20h-20v20H80v20H60v-20H40V80H20V60h40v20h20V60h20z"
          fill={fillColor}
          fillOpacity={checkOpacity}
        />
        <path
          d="M100 40h40v20h-20v20h-20v20H80v20H60v-20H40V80H20V60h40v20h20V60h20z"
          fill="none"
          stroke={strokeColor}
          strokeOpacity={variant === 'dark' ? 0.28 : 0.2}
          strokeWidth="1.75"
          className="logo-trace"
        />
      </svg>

      {/* Secondary counter-drifting smaller mark on opposite edge */}
      {!compact && (
        <svg
          viewBox="0 0 160 160"
          className="logo-drift-reverse absolute -right-20 -bottom-24 hidden h-[300px] w-[300px] md:block lg:h-[360px] lg:w-[360px]"
        >
          <path
            d="M32 4h96a28 28 0 0 1 28 28v96a28 28 0 0 1-28 28H32a28 28 0 0 1-28-28V32A28 28 0 0 1 32 4z"
            fill="none"
            stroke={frameStroke}
            strokeWidth="1.5"
          />
          <path
            d="M100 40h40v20h-20v20h-20v20H80v20H60v-20H40V80H20V60h40v20h20V60h20z"
            fill={fillColor}
            fillOpacity={secondaryOpacity}
          />
        </svg>
      )}
    </div>
  );
}
