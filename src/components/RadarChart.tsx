import { useEffect, useRef, useState } from 'react';

const AXES = [
  { label: 'Design', value: 0.85 },
  { label: 'Development', value: 0.95 },
  { label: 'SEO', value: 0.8 },
  { label: 'Growth', value: 0.75 },
  { label: 'Strategy', value: 0.9 },
];

const SIZE = 240;
const CENTER = SIZE / 2;
const RADIUS = 85;
const RINGS = 4;

export default function RadarChart() {
  const svgRef = useRef<SVGSVGElement>(null);
  const [animated, setAnimated] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !animated) {
          setAnimated(true);
          animateIn();
        }
      },
      { threshold: 0.3 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [animated]);

  function animateIn() {
    const start = performance.now();
    const dur = 1600;

    function tick(now: number) {
      const elapsed = now - start;
      const t = Math.min(elapsed / dur, 1);
      // Elastic ease out
      const p = 1 - Math.pow(1 - t, 3);
      setProgress(p);
      if (t < 1) requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  }

  const angleStep = (Math.PI * 2) / AXES.length;
  const startAngle = -Math.PI / 2; // Start from top

  function getPoint(angleIdx: number, radiusFrac: number) {
    const angle = startAngle + angleIdx * angleStep;
    return {
      x: CENTER + Math.cos(angle) * RADIUS * radiusFrac,
      y: CENTER + Math.sin(angle) * RADIUS * radiusFrac,
    };
  }

  // Ring polygons
  const rings = Array.from({ length: RINGS }, (_, i) => {
    const frac = (i + 1) / RINGS;
    return AXES.map((_, j) => {
      const p = getPoint(j, frac);
      return `${p.x},${p.y}`;
    }).join(' ');
  });

  // Data shape
  const dataShape = AXES.map((axis, i) => {
    const p = getPoint(i, axis.value * progress);
    return `${p.x},${p.y}`;
  }).join(' ');

  // Axis lines
  const axisLines = AXES.map((_, i) => {
    const outer = getPoint(i, 1);
    return { x1: CENTER, y1: CENTER, x2: outer.x, y2: outer.y };
  });

  // Label positions
  const labels = AXES.map((axis, i) => {
    const p = getPoint(i, 1.2);
    return { ...p, text: axis.label };
  });

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className="w-full h-auto max-w-[240px]"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="radar-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2563EB" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#2563EB" stopOpacity="0.05" />
        </linearGradient>
      </defs>

      {/* Rings */}
      {rings.map((points, i) => (
        <polygon
          key={`ring-${i}`}
          points={points}
          fill="none"
          stroke="currentColor"
          strokeOpacity={animated ? 0.06 : 0}
          style={{ transition: `stroke-opacity 0.6s ease ${i * 0.1}s` }}
        />
      ))}

      {/* Axis lines */}
      {axisLines.map((line, i) => (
        <line
          key={`axis-${i}`}
          x1={line.x1}
          y1={line.y1}
          x2={animated ? line.x2 : CENTER}
          y2={animated ? line.y2 : CENTER}
          stroke="currentColor"
          strokeOpacity="0.08"
          style={{ transition: `all 0.8s cubic-bezier(0.16,1,0.3,1) ${0.2 + i * 0.05}s` }}
        />
      ))}

      {/* Data shape */}
      <polygon
        points={dataShape}
        fill="url(#radar-fill)"
        stroke="#2563EB"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeOpacity={progress > 0 ? 0.8 : 0}
        style={{ transition: 'stroke-opacity 0.3s ease' }}
      />

      {/* Data points */}
      {AXES.map((axis, i) => {
        const p = getPoint(i, axis.value * progress);
        return (
          <g key={`point-${i}`}>
            <circle
              cx={p.x}
              cy={p.y}
              r={progress > 0.5 ? 6 : 0}
              fill="#2563EB"
              opacity={Math.max(0, (progress - 0.5) * 2) * 0.15}
              style={{ transition: 'r 0.3s ease, opacity 0.3s ease' }}
            />
            <circle
              cx={p.x}
              cy={p.y}
              r={progress > 0.5 ? 2.5 : 0}
              fill="#2563EB"
              opacity={Math.max(0, (progress - 0.5) * 2)}
              style={{ transition: 'r 0.3s ease, opacity 0.3s ease' }}
            />
          </g>
        );
      })}

      {/* Labels */}
      {labels.map((label, i) => (
        <text
          key={`label-${i}`}
          x={label.x}
          y={label.y}
          textAnchor="middle"
          dominantBaseline="central"
          fill="currentColor"
          fillOpacity={animated ? 0.4 : 0}
          fontSize="9"
          fontWeight="600"
          letterSpacing="0.02em"
          style={{ transition: `fill-opacity 0.6s ease ${0.5 + i * 0.08}s` }}
        >
          {label.text}
        </text>
      ))}
    </svg>
  );
}
