import { useRouting } from '../context/RoutingContext';

/**
 * TruthOverlay — Visualizes the "inner logic" of the wiring engine.
 * Shows Fanout Zones, Obstacles, and Readability Issues.
 */
export default function TruthOverlay() {
  const { debugOverlay, fanoutZones, obstacles, lastResult } = useRouting();

  if (!debugOverlay) return null;

  return (
    <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 10 }}>
      {/* Obstacles (hard/soft rectangles) */}
      {obstacles.map((obs, i) => (
        <g key={`obs-${i}`}>
          <rect
            x={obs.softRect.x} y={obs.softRect.y} width={obs.softRect.w} height={obs.softRect.h}
            fill="rgba(59, 130, 246, 0.05)" stroke="rgba(59, 130, 246, 0.2)" strokeDasharray="4 4"
          />
          <rect
            x={obs.hardRect.x} y={obs.hardRect.y} width={obs.hardRect.w} height={obs.hardRect.h}
            fill="rgba(239, 68, 68, 0.05)" stroke="rgba(239, 68, 68, 0.2)"
          />
        </g>
      ))}

      {/* Fanout Zones (where wire stubs are generated) */}
      {fanoutZones.map((fz, i) => (
        <g key={`fz-${i}`}>
          <rect
            x={fz.rect.x} y={fz.rect.y} width={fz.rect.w} height={fz.rect.h}
            fill="rgba(34, 197, 94, 0.1)" stroke="rgba(34, 197, 94, 0.3)"
          />
          <text
            x={fz.rect.x + 5} y={fz.rect.y + 12} fontSize="8" fill="rgba(34, 197, 94, 0.6)"
            style={{ textTransform: 'uppercase', fontWeight: 'bold' }}
          >
            {fz.side} fanout
          </text>
        </g>
      ))}

      {/* Readability Issues / Hotspots */}
      {lastResult?.globalReadability.issues.map((issue, i) => (
        <g key={`issue-${i}`}>
          <circle cx={issue.location.x} cy={issue.location.y} r={12} fill="rgba(239, 68, 68, 0.2)" stroke="red" strokeWidth={1} />
          <text x={issue.location.x + 15} y={issue.location.y + 4} fontSize="9" fill="red" style={{ fontWeight: 600 }}>
            {issue.description}
          </text>
        </g>
      ))}
    </svg>
  );
}
