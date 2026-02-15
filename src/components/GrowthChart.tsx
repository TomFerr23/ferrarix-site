import { useEffect, useRef, useState } from 'react';

const DATA = [
  { month: 'Jan', value: 20 },
  { month: 'Mar', value: 35 },
  { month: 'May', value: 28 },
  { month: 'Jul', value: 52 },
  { month: 'Sep', value: 68 },
  { month: 'Nov', value: 45 },
  { month: 'Jan', value: 85 },
  { month: 'Mar', value: 95 },
];

const W = 320;
const H = 180;
const PAD_X = 30;
const PAD_Y = 20;
const PAD_BOTTOM = 30;

export default function GrowthChart() {
  const svgRef = useRef<SVGSVGElement>(null);
  const [animated, setAnimated] = useState(false);
  const [progress, setProgress] = useState(0);

  const maxVal = Math.max(...DATA.map(d => d.value));
  const chartW = W - PAD_X * 2;
  const chartH = H - PAD_Y - PAD_BOTTOM;

  const points = DATA.map((d, i) => ({
    x: PAD_X + (i / (DATA.length - 1)) * chartW,
    y: PAD_Y + chartH - (d.value / maxVal) * chartH,
    label: d.month,
    value: d.value,
  }));

  // Build SVG path
  const linePath = points.reduce((path, p, i) => {
    if (i === 0) return `M${p.x},${p.y}`;
    // Smooth curve using cubic bezier
    const prev = points[i - 1];
    const cpx1 = prev.x + (p.x - prev.x) * 0.4;
    const cpx2 = p.x - (p.x - prev.x) * 0.4;
    return `${path} C${cpx1},${prev.y} ${cpx2},${p.y} ${p.x},${p.y}`;
  }, '');

  // Area path (close to bottom)
  const areaPath = `${linePath} L${points[points.length - 1].x},${PAD_Y + chartH} L${points[0].x},${PAD_Y + chartH} Z`;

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
    const dur = 1800;

    function tick(now: number) {
      const elapsed = now - start;
      const t = Math.min(elapsed / dur, 1);
      const eased = 1 - Math.pow(1 - t, 4);
      setProgress(eased);
      if (t < 1) requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  }

  // Calculate path length for stroke-dasharray animation
  const pathLength = 800;

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-auto"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2563EB" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="chart-line" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#2563EB" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#3B82F6" stopOpacity="1" />
        </linearGradient>
        <clipPath id="reveal-clip">
          <rect x="0" y="0" width={PAD_X + chartW * progress} height={H} />
        </clipPath>
      </defs>

      {/* Grid lines */}
      {[0, 0.25, 0.5, 0.75, 1].map((frac, i) => {
        const y = PAD_Y + chartH * (1 - frac);
        return (
          <line
            key={i}
            x1={PAD_X}
            y1={y}
            x2={PAD_X + chartW}
            y2={y}
            stroke="currentColor"
            strokeOpacity={animated ? 0.06 : 0}
            strokeDasharray="3,4"
            style={{ transition: `stroke-opacity 0.8s ease ${i * 0.1}s` }}
          />
        );
      })}

      {/* Area fill */}
      <path
        d={areaPath}
        fill="url(#chart-fill)"
        clipPath="url(#reveal-clip)"
        opacity={animated ? 1 : 0}
        style={{ transition: 'opacity 0.5s ease' }}
      />

      {/* Main line */}
      <path
        d={linePath}
        fill="none"
        stroke="url(#chart-line)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={pathLength}
        strokeDashoffset={pathLength * (1 - progress)}
      />

      {/* Data points */}
      {points.map((p, i) => {
        const pointProgress = Math.max(0, (progress - i / points.length) * points.length);
        const scale = Math.min(pointProgress, 1);
        const opacity = scale;
        return (
          <g key={i}>
            {/* Glow */}
            <circle
              cx={p.x}
              cy={p.y}
              r={8 * scale}
              fill="#2563EB"
              opacity={opacity * 0.1}
            />
            {/* Dot */}
            <circle
              cx={p.x}
              cy={p.y}
              r={3 * scale}
              fill="white"
              stroke="#2563EB"
              strokeWidth="1.5"
              opacity={opacity}
            />
          </g>
        );
      })}

      {/* Month labels */}
      {points.filter((_, i) => i % 2 === 0).map((p, i) => (
        <text
          key={i}
          x={p.x}
          y={PAD_Y + chartH + 16}
          textAnchor="middle"
          fill="currentColor"
          fillOpacity={animated ? 0.3 : 0}
          fontSize="9"
          fontWeight="500"
          style={{ transition: `fill-opacity 0.6s ease ${0.3 + i * 0.1}s` }}
        >
          {p.label}
        </text>
      ))}
    </svg>
  );
}
