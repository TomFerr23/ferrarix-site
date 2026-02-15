import { useEffect, useRef } from 'react';

const COLOR = '#0F172A';
const BLUE = '#2563EB';
const GRID = 70;
const NODE_R = 3.5;
const NODE_R_HIT = 7;
const ACCENT_CHANCE = 0.12;
const LINE_DRAW_SPEED = 3;
const CONNECTION_DELAY = 500;
const GHOST_OPACITY = 0.04;

interface Node {
  x: number;
  y: number;
  isAccent: boolean;
  visible: boolean;
  connections: number;
  el: SVGCircleElement | null;
  zone: 'edge' | 'fringe';
}

export default function NetworkAnimation() {
  const svgRef = useRef<SVGSVGElement>(null);
  const linesRef = useRef<SVGGElement>(null);
  const nodesRef = useRef<SVGGElement>(null);

  useEffect(() => {
    const svg = svgRef.current!;
    const linesGroup = linesRef.current!;
    const nodesGroup = nodesRef.current!;
    const NS = 'http://www.w3.org/2000/svg';

    const W = window.innerWidth;
    const H = window.innerHeight;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

    // Define exclusion zone — center area where hero text lives
    const centerX = W / 2;
    const centerY = H / 2;
    const excludeW = Math.min(W * 0.5, 560);
    const excludeH = Math.min(H * 0.55, 440);
    const exLeft = centerX - excludeW / 2;
    const exRight = centerX + excludeW / 2;
    const exTop = centerY - excludeH / 2;
    const exBottom = centerY + excludeH / 2;

    // Fringe zone — softer presence near the exclusion area
    const fringeMargin = 60;
    const frLeft = exLeft - fringeMargin;
    const frRight = exRight + fringeMargin;
    const frTop = exTop - fringeMargin;
    const frBottom = exBottom + fringeMargin;

    const gridNodes: Node[] = [];
    const activeLines = new Set<string>();
    let cancelled = false;

    const cols = Math.ceil(W / GRID) + 1;
    const rows = Math.ceil(H / GRID) + 1;
    const offsetX = (W - (cols - 1) * GRID) / 2;
    const offsetY = (H - (rows - 1) * GRID) / 2;

    // Place nodes — skip those inside exclusion zone
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = Math.round(offsetX + col * GRID);
        const y = Math.round(offsetY + row * GRID);

        // Hard exclude center
        if (x > exLeft && x < exRight && y > exTop && y < exBottom) continue;

        // Fringe zone — sparse
        const inFringe = x > frLeft && x < frRight && y > frTop && y < frBottom;
        const skipChance = inFringe ? 0.75 : 0.55;
        if (Math.random() < skipChance) continue;

        const isAccent = Math.random() < ACCENT_CHANCE;
        const zone = inFringe ? 'fringe' : 'edge';

        gridNodes.push({ x, y, isAccent, visible: false, connections: 0, el: null, zone });
      }
    }

    // Create SVG elements
    gridNodes.forEach((n) => {
      const circle = document.createElementNS(NS, 'circle');
      circle.setAttribute('cx', String(n.x));
      circle.setAttribute('cy', String(n.y));
      circle.setAttribute('r', String(n.zone === 'fringe' ? NODE_R * 0.7 : NODE_R));
      const baseOpacity = n.zone === 'fringe' ? GHOST_OPACITY * 0.5 : GHOST_OPACITY;
      circle.style.fill = n.isAccent
        ? `rgba(37,99,235,${baseOpacity})`
        : `rgba(15,23,42,${baseOpacity})`;
      circle.style.transition = 'fill 0.6s cubic-bezier(0.16,1,0.3,1)';
      nodesGroup.appendChild(circle);
      n.el = circle;
    });

    function makeVisible(idx: number) {
      const n = gridNodes[idx];
      if (n.visible) return;
      n.visible = true;
      const opacity = n.zone === 'fringe' ? 0.4 : 0.9;
      n.el!.style.fill = n.isAccent ? BLUE : `rgba(15,23,42,${opacity})`;
    }

    function pulseNode(idx: number) {
      makeVisible(idx);
      const n = gridNodes[idx];
      const el = n.el!;
      const hitR = n.zone === 'fringe' ? NODE_R_HIT * 0.6 : NODE_R_HIT;
      const baseR = n.zone === 'fringe' ? NODE_R * 0.7 : NODE_R;
      el.style.transition = 'r 0.15s cubic-bezier(0.34,1.56,0.64,1), fill 0.15s ease';
      el.setAttribute('r', String(hitR));
      setTimeout(() => {
        el.setAttribute('r', String(baseR));
        setTimeout(() => {
          el.style.transition = 'fill 0.6s cubic-bezier(0.16,1,0.3,1)';
        }, 400);
      }, 200);
    }

    function findNeighbors(nodeIdx: number) {
      const n = gridNodes[nodeIdx];
      const results: { idx: number; dist: number }[] = [];
      for (let j = 0; j < gridNodes.length; j++) {
        if (j === nodeIdx) continue;
        const m = gridNodes[j];
        if (m.connections >= 3) continue;
        const dx = Math.abs(m.x - n.x);
        const dy = Math.abs(m.y - n.y);
        const isH = dy < 5 && dx > GRID * 0.5 && dx < GRID * 2.5;
        const isV = dx < 5 && dy > GRID * 0.5 && dy < GRID * 2.5;
        if (isH || isV) {
          // Check that line doesn't pass through exclusion zone
          const mx = (n.x + m.x) / 2;
          const my = (n.y + m.y) / 2;
          if (mx > exLeft + 20 && mx < exRight - 20 && my > exTop + 20 && my < exBottom - 20) continue;
          results.push({ idx: j, dist: dx + dy });
        }
      }
      results.sort((a, b) => a.dist - b.dist);
      return results;
    }

    function animateLine(fromIdx: number, toIdx: number): Promise<void> {
      return new Promise((resolve) => {
        const a = gridNodes[fromIdx];
        const b = gridNodes[toIdx];
        const key = `${Math.min(fromIdx, toIdx)}-${Math.max(fromIdx, toIdx)}`;
        if (activeLines.has(key)) { resolve(); return; }
        activeLines.add(key);
        a.connections++;
        b.connections++;
        makeVisible(fromIdx);

        const line = document.createElementNS(NS, 'line');
        line.setAttribute('x1', String(a.x));
        line.setAttribute('y1', String(a.y));
        line.setAttribute('x2', String(a.x));
        line.setAttribute('y2', String(a.y));
        const isFringe = a.zone === 'fringe' || b.zone === 'fringe';
        const lineOpacity = isFringe ? 0.08 : (a.isAccent || b.isAccent) ? 0.2 : 0.12;
        line.style.stroke = (a.isAccent || b.isAccent)
          ? `rgba(37,99,235,${lineOpacity})`
          : `rgba(15,23,42,${lineOpacity})`;
        line.style.strokeWidth = isFringe ? '1' : '1.5';
        line.style.strokeLinecap = 'round';
        line.style.fill = 'none';
        linesGroup.appendChild(line);

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const totalFrames = dist / LINE_DRAW_SPEED;
        let frame = 0;

        function step() {
          if (cancelled) return;
          frame++;
          const t = Math.min(frame / totalFrames, 1);
          const ease = 1 - Math.pow(1 - t, 3);
          line.setAttribute('x2', String(Math.round((a.x + dx * ease) * 10) / 10));
          line.setAttribute('y2', String(Math.round((a.y + dy * ease) * 10) / 10));
          if (t < 1) {
            requestAnimationFrame(step);
          } else {
            pulseNode(toIdx);
            resolve();
          }
        }
        requestAnimationFrame(step);
      });
    }

    function delay(ms: number): Promise<void> {
      return new Promise(r => setTimeout(r, ms));
    }

    async function buildNetwork() {
      if (cancelled) return;
      // Prefer starting from edge nodes
      const edgeNodes = gridNodes.map((n, i) => ({ n, i })).filter(({ n }) => n.zone === 'edge');
      const startPick = edgeNodes[Math.floor(Math.random() * edgeNodes.length)];
      const startIdx = startPick ? startPick.i : Math.floor(Math.random() * gridNodes.length);
      makeVisible(startIdx);
      pulseNode(startIdx);

      const visited = new Set([startIdx]);
      const queue = [startIdx];
      let made = 0;
      const max = Math.min(gridNodes.length * 0.7, 60);

      while (queue.length > 0 && made < max && !cancelled) {
        const pickIdx = Math.random() < 0.3 ? Math.floor(Math.random() * queue.length) : 0;
        const current = queue[pickIdx];
        const neighbors = findNeighbors(current);
        let connected = false;

        for (const nb of neighbors) {
          const key = `${Math.min(current, nb.idx)}-${Math.max(current, nb.idx)}`;
          if (activeLines.has(key)) continue;

          await delay(CONNECTION_DELAY * (0.3 + Math.random() * 0.7));
          if (cancelled) return;
          await animateLine(current, nb.idx);
          made++;
          connected = true;

          if (!visited.has(nb.idx)) {
            visited.add(nb.idx);
            queue.push(nb.idx);
          }
          if (Math.random() < 0.25 && made < max) continue;
          break;
        }
        if (!connected) queue.splice(pickIdx, 1);
      }

      if (cancelled) return;
      await delay(5000);

      // Fade out
      nodesGroup.querySelectorAll('circle').forEach((el) => {
        (el as SVGCircleElement).style.transition = 'fill 2s ease, r 0.3s ease';
        (el as SVGCircleElement).style.fill = `rgba(15,23,42,${GHOST_OPACITY})`;
        (el as SVGCircleElement).setAttribute('r', String(NODE_R));
      });
      linesGroup.querySelectorAll('line').forEach((el) => {
        (el as SVGLineElement).style.transition = 'opacity 2s ease';
        (el as SVGLineElement).style.opacity = '0';
      });

      await delay(2500);
      if (cancelled) return;

      // Reset
      linesGroup.innerHTML = '';
      activeLines.clear();
      gridNodes.forEach((n) => {
        n.visible = false;
        n.connections = 0;
        const baseOpacity = n.zone === 'fringe' ? GHOST_OPACITY * 0.5 : GHOST_OPACITY;
        n.el!.style.transition = '';
        n.el!.style.fill = n.isAccent
          ? `rgba(37,99,235,${baseOpacity})`
          : `rgba(15,23,42,${baseOpacity})`;
      });

      await delay(1000);
      buildNetwork();
    }

    setTimeout(() => buildNetwork(), 600);

    return () => { cancelled = true; };
  }, []);

  return (
    <svg
      ref={svgRef}
      className="absolute inset-0 w-full h-full"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g ref={linesRef} />
      <g ref={nodesRef} />
    </svg>
  );
}
