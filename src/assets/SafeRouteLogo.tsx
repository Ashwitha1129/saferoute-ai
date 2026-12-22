interface SafeRouteLogoProps {
  className?: string;
  variant?: 'default' | 'light';
}

export function SafeRouteLogo({ className = 'h-9 w-9', variant = 'default' }: SafeRouteLogoProps) {
  const outerPinFill = variant === 'light' ? '#FFFFFF' : '#0F2547';
  const shieldFill = variant === 'light' ? '#0F2547' : '#2563EB';
  const checkStroke = variant === 'light' ? '#FFFFFF' : '#FFFFFF';

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Location Pin Silhouette */}
      <path
        d="M20 2C11.7157 2 5 8.71573 5 17C5 27.25 18.2 37.3 19.34 38.14C19.73 38.43 20.27 38.43 20.66 38.14C21.8 37.3 35 27.25 35 17C35 8.71573 28.2843 2 20 2Z"
        fill={outerPinFill}
      />
      {/* Integrated Shield Emblem inside the Pin */}
      <path
        d="M20 8.5L12.5 11.4V16.8C12.5 21.45 15.7 25.65 20 26.85C24.3 25.65 27.5 21.45 27.5 16.8V11.4L20 8.5Z"
        fill={shieldFill}
      />
      {/* Crisp Route Checkmark */}
      <path
        d="M16.6 17.5L18.95 19.85L23.6 15.1"
        stroke={checkStroke}
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
