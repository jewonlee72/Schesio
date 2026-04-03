interface SchematicIconProps {
  type: string;
  size?: number;
  className?: string;
}

export default function SchematicIcon({ type, size = 18, className = "" }: SchematicIconProps) {
  const strokeWidth = 2;
  const color = "currentColor";

  const renderSymbol = () => {
    switch (type) {
      case 'resistor':
        return (
          <svg viewBox="0 0 60 20" width={size} height={size * 0.33} className={className} stroke={color} fill="none" strokeWidth={strokeWidth} preserveAspectRatio="xMidYMid meet">
            <path d="M0,10 L10,10 L15,2 L25,18 L35,2 L45,18 L50,10 L60,10" />
          </svg>
        );
      case 'capacitor':
        return (
          <svg viewBox="0 0 40 40" width={size} height={size} className={className} stroke={color} fill="none" strokeWidth={strokeWidth} preserveAspectRatio="xMidYMid meet">
            <path d="M0,20 L15,20 M25,20 L40,20 M15,5 L15,35 M25,5 L25,35" />
          </svg>
        );
      case 'inductor':
        return (
          <svg viewBox="0 0 60 20" width={size} height={size * 0.33} className={className} stroke={color} fill="none" strokeWidth={strokeWidth} preserveAspectRatio="xMidYMid meet">
            <path d="M0,10 L10,10 C10,0 20,0 20,10 C20,0 30,0 30,10 C30,0 40,0 40,10 C40,0 50,0 50,10 L60,10" />
          </svg>
        );
      case 'led':
        return (
          <svg viewBox="0 0 40 40" width={size} height={size} className={className} stroke={color} fill="none" strokeWidth={strokeWidth} preserveAspectRatio="xMidYMid meet">
            <path d="M0,20 L15,20 M25,20 L40,20 M15,10 L15,30 M15,10 L25,20 L15,30 Z M25,10 L25,30" />
            <path d="M30,12 L35,7 M32,6 L36,6 L35,10" stroke="orange" strokeWidth={1} />
          </svg>
        );
      case 'gnd':
        return (
          <svg viewBox="0 0 20 25" width={size * 0.66} height={size} className={className} stroke={color} fill="none" strokeWidth={strokeWidth} preserveAspectRatio="xMidYMid meet">
            <path d="M10,0 L10,12 M0,12 L20,12 M4,17 L16,17 M8,22 L12,22" />
          </svg>
        );
      case 'vcc':
        return (
          <svg viewBox="0 0 20 30" width={size * 0.66} height={size} className={className} stroke={color} fill="none" strokeWidth={strokeWidth} preserveAspectRatio="xMidYMid meet">
            <path d="M10,10 L10,30 M10,10 L5,15 M10,10 L15,15 M10,0 A4 4 0 1 1 9.9,0" />
          </svg>
        );
      case 'switch':
        return (
          <svg viewBox="0 0 60 30" width={size} height={size * 0.5} className={className} stroke={color} fill="none" strokeWidth={strokeWidth} preserveAspectRatio="xMidYMid meet">
            <path d="M0,15 L20,15 M20,15 L45,5 M45,15 L60,15" />
            <circle cx="20" cy="15" r="1.5" fill="currentColor" stroke="none" />
            <circle cx="45" cy="15" r="1.5" stroke="currentColor" strokeWidth={1} />
          </svg>
        );
      case 'switch_led':
        return (
          <svg viewBox="0 0 60 40" width={size} height={size * 0.66} className={className} stroke={color} fill="none" strokeWidth={strokeWidth} preserveAspectRatio="xMidYMid meet">
            <path d="M0,15 L20,15 M20,15 L45,5 M45,15 L60,15" />
            <circle cx="30" cy="28" r="4" strokeWidth={1} opacity={0.6} />
            <path d="M30,32 L30,38" strokeWidth={1} opacity={0.4} />
          </svg>
        );
      case 'rgb_led':
        return (
          <svg viewBox="0 0 60 40" width={size} height={size * 0.66} className={className} stroke={color} fill="none" strokeWidth={strokeWidth} preserveAspectRatio="xMidYMid meet">
            <path d="M5,10 L15,10" stroke="red" />
            <path d="M5,20 L15,20" stroke="green" />
            <path d="M5,30 L15,30" stroke="blue" />
            <path d="M15,10 L25,10 M15,20 L25,20 M15,30 L25,30" />
            <path d="M25,10 L35,10 L35,30 M25,20 L35,20 M25,30 L35,30 L45,20" />
          </svg>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex items-center justify-center pointer-events-none" style={{ width: size, height: size }}>
      {renderSymbol()}
    </div>
  );
}
