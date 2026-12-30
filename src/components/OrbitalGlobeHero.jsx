import React, { useEffect, useRef, useState } from 'react';
import { animate, stagger } from 'animejs';
import { motion } from 'framer-motion';
import { ArrowDownRight, Compass, Sparkles } from 'lucide-react';

export function OrbitalGlobeHero({ caseFiles, activeCaseId, onSelectCase, onEnterObservatory, onOpenWizard }) {
  const canvasRef = useRef(null);
  const heroRef = useRef(null);
  const [hoveredCase, setHoveredCase] = useState(null);
  const rotRef = useRef({ lon: 0.4, lat: 0.25, vx: 0.0022, dragging: false, lastX: 0, lastY: 0 });
  const projectedBeaconsRef = useRef([]);

  // Anime.js choreographed hero typography & SVG reticle entrance
  useEffect(() => {
    const ctx = heroRef.current;
    if (!ctx) return;

    animate(ctx.querySelectorAll('.hero-reveal-line'), {
      translateY: ['110%', '0%'],
      opacity: [0, 1],
      duration: 900,
      delay: stagger(95, { start: 120 }),
      ease: 'outExpo'
    });

    animate(ctx.querySelectorAll('.hero-fade-item'), {
      translateY: [18, 0],
      opacity: [0, 1],
      duration: 750,
      delay: stagger(70, { start: 380 }),
      ease: 'outExpo'
    });

    const ring = ctx.querySelector('.hero-orbit-svg path, .hero-orbit-svg circle');
    if (ring) {
      animate(ctx.querySelectorAll('.hero-orbit-svg circle'), {
        strokeDashoffset: [320, 0],
        duration: 1400,
        delay: 250,
        ease: 'outQuart'
      });
    }
  }, []);

  // Interactive 3D Fibonacci Earth Globe Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId;

    // Generate 950 Fibonacci sphere points
    const N = 950;
    const points = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2;
      const radiusAtY = Math.sqrt(1 - y * y);
      const theta = goldenAngle * i;
      const x = Math.cos(theta) * radiusAtY;
      const z = Math.sin(theta) * radiusAtY;
      // Pseudo-continental density modulation for visual richness
      const wave = Math.sin(x * 4.2 + z * 2.1) * Math.cos(y * 3.8 - x * 1.7);
      points.push({ x, y, z, isLand: wave > -0.12 });
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const project = (x, y, z, cx, cy, R, rotLon, rotLat) => {
      // Rotate around Y (longitude)
      const cosL = Math.cos(rotLon);
      const sinL = Math.sin(rotLon);
      const x1 = x * cosL - z * sinL;
      const z1 = x * sinL + z * cosL;

      // Rotate around X (latitude tilt)
      const cosT = Math.cos(rotLat);
      const sinT = Math.sin(rotLat);
      const y2 = y * cosT - z1 * sinT;
      const z2 = y * sinT + z1 * cosT;

      const scale = 1 / (1 - z2 * 0.22);
      return {
        sx: cx + x1 * R * scale,
        sy: cy + y2 * R * scale,
        z: z2
      };
    };

    const latLonToXYZ = (latDeg, lonDeg) => {
      const lat = (latDeg * Math.PI) / 180;
      const lon = (lonDeg * Math.PI) / 180;
      return {
        x: Math.cos(lat) * Math.cos(lon),
        y: -Math.sin(lat),
        z: Math.cos(lat) * Math.sin(lon)
      };
    };

    let t = 0;
    const render = () => {
      t += 0.016;
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      if (!rotRef.current.dragging) {
        rotRef.current.lon += rotRef.current.vx;
        rotRef.current.vx += (0.0022 - rotRef.current.vx) * 0.03;
      }

      const cx = w * 0.5;
      const cy = h * 0.5;
      const R = Math.min(w, h) * 0.37;

      // Atmospheric Fresnel Rim Glow
      const glow = ctx.createRadialGradient(cx, cy, R * 0.72, cx, cy, R * 1.24);
      glow.addColorStop(0, 'rgba(0, 229, 255, 0.03)');
      glow.addColorStop(0.68, 'rgba(0, 229, 255, 0.11)');
      glow.addColorStop(0.86, 'rgba(255, 77, 0, 0.06)');
      glow.addColorStop(1, 'rgba(5, 5, 7, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.24, 0, Math.PI * 2);
      ctx.fill();

      // Core Obsidian Sphere
      ctx.fillStyle = 'rgba(10, 13, 20, 0.88)';
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Tilted Orbital Satellite Ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.34);
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.18)';
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.ellipse(0, 0, R * 1.28, R * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Moving Satellite Glint
      const satAngle = t * 0.65;
      const satX = Math.cos(satAngle) * R * 1.28;
      const satY = Math.sin(satAngle) * R * 0.34;
      ctx.fillStyle = '#00E5FF';
      ctx.beginPath();
      ctx.arc(satX, satY, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Sphere Surface Point Cloud
      for (let i = 0; i < points.length; i++) {
        const pt = points[i];
        const p = project(pt.x, pt.y, pt.z, cx, cy, R, rotRef.current.lon, rotRef.current.lat);
        if (p.z < -0.15) continue;
        const alpha = Math.max(0.08, (p.z + 0.15) * 0.72);
        if (pt.isLand) {
          ctx.fillStyle = `rgba(240, 239, 234, ${alpha * 0.62})`;
          ctx.fillRect(p.sx - 1, p.sy - 1, 2.1, 2.1);
        } else {
          ctx.fillStyle = `rgba(0, 229, 255, ${alpha * 0.24})`;
          ctx.fillRect(p.sx - 0.7, p.sy - 0.7, 1.4, 1.4);
        }
      }

      // Project Case File Beacons onto 3D Globe
      const beacons = [];
      (caseFiles || []).forEach((cf, idx) => {
        const xyz = latLonToXYZ(cf.lat, cf.lon);
        const p = project(xyz.x, xyz.y, xyz.z, cx, cy, R, rotRef.current.lon, rotRef.current.lat);
        if (p.z > 0.05) {
          const isActive = cf.id === activeCaseId;
          const pulse = (Math.sin(t * 3.2 + idx) + 1) * 0.5;

          // Outer ping ring
          ctx.strokeStyle = isActive
            ? `rgba(255, 77, 0, ${0.4 + pulse * 0.45})`
            : `rgba(0, 229, 255, ${0.28 + pulse * 0.35})`;
          ctx.lineWidth = isActive ? 1.8 : 1.2;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, (isActive ? 9 : 6) + pulse * 6, 0, Math.PI * 2);
          ctx.stroke();

          // Beacon core
          ctx.fillStyle = isActive ? '#FF4D00' : '#00E5FF';
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, isActive ? 4.5 : 3.2, 0, Math.PI * 2);
          ctx.fill();

          beacons.push({ ...cf, sx: p.sx, sy: p.sy });
        }
      });
      projectedBeaconsRef.current = beacons;

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [caseFiles, activeCaseId]);

  const handlePointerDown = (e) => {
    rotRef.current.dragging = true;
    rotRef.current.lastX = e.clientX;
    rotRef.current.lastY = e.clientY;
  };

  const handlePointerMove = (e) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (rect) {
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const hit = projectedBeaconsRef.current.find(b => Math.hypot(b.sx - mx, b.sy - my) < 16);
      setHoveredCase(hit || null);
    }

    if (!rotRef.current.dragging) return;
    const dx = e.clientX - rotRef.current.lastX;
    const dy = e.clientY - rotRef.current.lastY;
    rotRef.current.lon += dx * 0.006;
    rotRef.current.lat = Math.max(-0.85, Math.min(0.85, rotRef.current.lat + dy * 0.005));
    rotRef.current.vx = dx * 0.003;
    rotRef.current.lastX = e.clientX;
    rotRef.current.lastY = e.clientY;
  };

  const handlePointerUp = () => {
    rotRef.current.dragging = false;
  };

  const handleCanvasClick = (e) => {
    if (hoveredCase) {
      onSelectCase(hoveredCase.id);
      onEnterObservatory();
    }
  };

  return (
    <section
      ref={heroRef}
      className="relative min-h-[88vh] w-full overflow-hidden border-b border-white/10 bg-[#050507] flex items-center"
    >
      {/* Atmospheric Radial Spotlight */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 72% 45%, rgba(0, 229, 255, 0.09), transparent 52%), radial-gradient(circle at 18% 82%, rgba(255, 77, 0, 0.07), transparent 45%)'
        }}
      />

      <div className="relative z-10 mx-auto grid w-full max-w-[1600px] grid-cols-1 items-center gap-6 px-6 py-9 sm:gap-8 sm:py-14 lg:grid-cols-12 lg:px-12">
        {/* Left Editorial Column */}
        <div className="lg:col-span-6 flex flex-col gap-4 sm:gap-5">
          <div className="hero-fade-item inline-flex w-fit items-center gap-2.5 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-[#B4FF39] shadow-[0_0_10px_#B4FF39]" />
            <span className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#F0EFEA]/90">
              NASA POWER · MERRA-2 0.5° × 0.625°
            </span>
          </div>

          <h1 className="font-display text-[clamp(1.75rem,3.6vw,3.65rem)] font-bold leading-[1.0] tracking-[-0.03em] text-[#F0EFEA]">
            <span className="block overflow-y-hidden">
              <span className="hero-reveal-line block">PLANETARY</span>
            </span>
            <span className="block overflow-y-hidden">
              <span className="hero-reveal-line block text-[#00E5FF]">FORENSICS</span>
            </span>
            <span className="block overflow-y-hidden">
              <span className="hero-reveal-line block">AT SCALE.</span>
            </span>
          </h1>

          <p className="hero-fade-item max-w-[50ch] text-sm leading-relaxed text-[#949BA8] sm:text-base">
            Uncover multi-decadal climate shifts, abrupt regime breaks, and statistical changepoints across 40 years of NASA Earth observations.
          </p>

          <div className="hero-fade-item flex flex-wrap items-center gap-3.5 pt-2">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={onEnterObservatory}
              className="inline-flex items-center gap-2.5 rounded-lg bg-[#FF4D00] px-6 py-3.5 text-sm font-bold tracking-tight text-white shadow-[0_12px_32px_rgba(255,77,0,0.3)] transition-colors hover:bg-[#FF611D] cursor-pointer"
            >
              <span>Enter Observatory</span>
              <ArrowDownRight className="h-4 w-4" />
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={onOpenWizard}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-5 py-3.5 text-sm font-semibold text-[#F0EFEA] backdrop-blur-md transition-colors hover:border-white/30 hover:bg-white/[0.08] cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-[#00E5FF]" />
              <span>Investigation Wizard</span>
            </motion.button>
          </div>

          {/* Live Mission Spec Strip */}
          <div className="hero-fade-item mt-4 grid max-w-xl grid-cols-3 divide-x divide-white/10 border border-white/10 bg-[#0B0D12]/80 rounded-xl backdrop-blur-md">
            <div className="px-4 py-3">
              <div className="text-[11px] text-[#5A6270]">Temporal Span</div>
              <div className="font-mono-tabular text-xs font-semibold text-[#F0EFEA] mt-0.5">1985 — 2025</div>
            </div>
            <div className="px-4 py-3">
              <div className="text-[11px] text-[#5A6270]">Trend Engine</div>
              <div className="font-mono-tabular text-xs font-semibold text-[#F0EFEA] mt-0.5">Theil-Sen + MK</div>
            </div>
            <div className="px-4 py-3">
              <div className="text-[11px] text-[#5A6270]">Break Detection</div>
              <div className="font-mono-tabular text-xs font-semibold text-[#F0EFEA] mt-0.5">Pettitt Rank Δ</div>
            </div>
          </div>
        </div>

        {/* Right Interactive 3D Globe Stage */}
        <div className="lg:col-span-6 relative flex items-center justify-center">
          <svg
            className="hero-orbit-svg pointer-events-none absolute h-[420px] w-[420px] opacity-25 sm:h-[520px] sm:w-[520px]"
            viewBox="0 0 200 200"
          >
            <circle
              cx="100"
              cy="100"
              r="92"
              fill="none"
              stroke="#00E5FF"
              strokeWidth="0.4"
              strokeDasharray="320"
            />
          </svg>

          <div className="relative h-[300px] w-full max-w-[540px] sm:h-[470px]">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              onClick={handleCanvasClick}
              className={`h-full w-full ${hoveredCase ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}`}
            />

            {/* Interactive Globe HUD Tag */}
            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-full border border-white/10 bg-[#0B0D12]/90 px-3.5 py-1.5 backdrop-blur-md">
              <Compass className="h-3.5 w-3.5 text-[#00E5FF]" />
              <span className="font-mono-tabular text-[11px] text-[#949BA8]">
                {hoveredCase
                  ? `Inspect ${hoveredCase.name} (${hoveredCase.lat.toFixed(1)}°, ${hoveredCase.lon.toFixed(1)}°)`
                  : 'Drag to rotate globe · Click any beacon to inspect'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
