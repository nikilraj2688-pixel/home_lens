import React, { useEffect, useRef } from 'react';

export default function AnimatedBackground({ isAnalyzing = false }) {
  const canvasRef = useRef(null);
  const analyzingRef = useRef(isAnalyzing);

  useEffect(() => {
    analyzingRef.current = isAnalyzing;
  }, [isAnalyzing]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile = window.innerWidth < 768;
    const particleCount = isMobile ? 16 : 34;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const mouse = { x: width / 2, y: height / 2, active: false };

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const handleMouseMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };

    const handleMouseLeave = () => {
      mouse.active = false;
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mouseleave', handleMouseLeave);

    const shapes = ['house', 'roof', 'window', 'grid'];
    const particles = Array.from({ length: particleCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.32,
      vy: (Math.random() - 0.5) * 0.28 - 0.08,
      size: 14 + Math.random() * 18,
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.003,
      shape: shapes[i % shapes.length],
      alpha: 0.08 + Math.random() * 0.1,
      depth: 0.4 + Math.random() * 0.8,
    }));

    function drawParticle(p, activeAnalyze) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);

      const s = p.size;
      const strokeColor = activeAnalyze
        ? `rgba(200, 162, 74, ${Math.min(0.42, p.alpha * 2.4)})`
        : `rgba(92, 107, 138, ${p.alpha})`;

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = activeAnalyze ? 1.5 : 1.1;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (activeAnalyze) {
        ctx.shadowColor = 'rgba(200, 162, 74, 0.35)';
        ctx.shadowBlur = 10;
      }

      if (p.shape === 'house') {
        ctx.beginPath();
        ctx.moveTo(-s * 0.5, 0);
        ctx.lineTo(0, -s * 0.45);
        ctx.lineTo(s * 0.5, 0);
        ctx.lineTo(s * 0.4, 0);
        ctx.lineTo(s * 0.4, s * 0.45);
        ctx.lineTo(-s * 0.4, s * 0.45);
        ctx.lineTo(-s * 0.4, 0);
        ctx.closePath();
        ctx.stroke();
      } else if (p.shape === 'roof') {
        ctx.beginPath();
        ctx.moveTo(-s * 0.55, s * 0.15);
        ctx.lineTo(0, -s * 0.35);
        ctx.lineTo(s * 0.55, s * 0.15);
        ctx.stroke();
      } else if (p.shape === 'window') {
        ctx.strokeRect(-s * 0.32, -s * 0.32, s * 0.64, s * 0.64);
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.32);
        ctx.lineTo(0, s * 0.32);
        ctx.moveTo(-s * 0.32, 0);
        ctx.lineTo(s * 0.32, 0);
        ctx.stroke();
      } else {
        // blueprint grid cross
        ctx.beginPath();
        ctx.moveTo(-s * 0.4, -s * 0.15);
        ctx.lineTo(s * 0.4, -s * 0.15);
        ctx.moveTo(-s * 0.4, s * 0.15);
        ctx.lineTo(s * 0.4, s * 0.15);
        ctx.moveTo(-s * 0.15, -s * 0.4);
        ctx.lineTo(-s * 0.15, s * 0.4);
        ctx.moveTo(s * 0.15, -s * 0.4);
        ctx.lineTo(s * 0.15, s * 0.4);
        ctx.stroke();
      }

      ctx.restore();
    }

    let animId;
    const render = () => {
      ctx.clearRect(0, 0, width, height);
      const activeAnalyze = analyzingRef.current;
      const speedMult = activeAnalyze ? 2.6 : 1;

      for (const p of particles) {
        if (!reducedMotion) {
          p.x += p.vx * speedMult;
          p.y += p.vy * speedMult;
          p.rotation += p.vRot * speedMult;

          if (mouse.active) {
            const dx = mouse.x - p.x;
            const dy = mouse.y - p.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 220 && dist > 1) {
              p.x += (dx / dist) * 0.18 * p.depth;
              p.y += (dy / dist) * 0.18 * p.depth;
            }
          }

          if (p.x < -40) p.x = width + 40;
          if (p.x > width + 40) p.x = -40;
          if (p.y < -40) p.y = height + 40;
          if (p.y > height + 40) p.y = -40;
        }
        drawParticle(p, activeAnalyze);
      }

      if (!reducedMotion) {
        animId = requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 no-print"
    />
  );
}
