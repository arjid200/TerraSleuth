import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Columns2,
  Download,
  FolderOpen,
  Image as ImageIcon,
  Info,
  Sparkles,
  Upload,
  Waves
} from 'lucide-react';
import { DataLoader } from './lib/data-loader.js';
import { ForensicsEngine } from './lib/forensics.js';
import { WizardModule } from './lib/wizard.js';
import { OrbitalGlobeHero } from './components/OrbitalGlobeHero.jsx';
import { TelemetryMarquee } from './components/TelemetryMarquee.jsx';
import { AnimatedNumber } from './components/AnimatedNumber.jsx';
import { CsvUploadModal, DataSourcesModal, InvestigationWizardModal } from './components/Modals.jsx';

const TIME_WINDOWS = [
  { id: 'all', label: 'All (1985–2024)' },
  { id: '1995-2024', label: '1995–2024' },
  { id: '2000-2024', label: '2000–2024' },
  { id: 'last10', label: 'Last 10 Yrs' }
];

export default function App() {
  const [dataset, setDataset] = useState(null);
  const [activeCaseId, setActiveCaseId] = useState('arctic_fram');
  const [selectedParam, setSelectedParam] = useState('T2M');
  const [deseasonalize, setDeseasonalize] = useState(true);
  const [timeWindow, setTimeWindow] = useState('all');
  const [isFetchingLive, setIsFetchingLive] = useState(false);

  // Compare Mode
  const [isCompareMode, setIsCompareMode] = useState(false);
  const [comparePairId, setComparePairId] = useState('polar_asymmetry');
  const [compareData, setCompareData] = useState({ a: null, b: null });

  // Modals & Toasts
  const [wizardOpen, setWizardOpen] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  // Map & Chart Refs
  const observatoryRef = useRef(null);
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const activeMarkerRef = useRef(null);
  const compareMarkersRef = useRef([]);
  const [cursorCoords, setCursorCoords] = useState('0.00°, 0.00°');
  const [pinCoords, setPinCoords] = useState('80.00°, 0.01°');

  const chartCanvasRef = useRef(null);
  const chartInstanceRef = useRef(null);

  const notify = (message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  };

  // Load initial case file
  useEffect(() => {
    selectCaseFile('arctic_fram');
  }, []);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current || !window.L) return;

    const L = window.L;
    const map = L.map(mapContainerRef.current, {
      center: [25, 0],
      zoom: 2,
      minZoom: 1,
      maxZoom: 12,
      zoomControl: true,
      attributionControl: false,
      tap: false
    });

    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 16
    }).addTo(map);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 16
    }).addTo(map);

    map.on('mousemove', (e) => {
      const wrappedLng = ((e.latlng.lng + 180) % 360 + 360) % 360 - 180;
      setCursorCoords(`${e.latlng.lat.toFixed(2)}°, ${wrappedLng.toFixed(2)}°`);
    });

    map.on('click', async (e) => {
      const { lat, lng } = e.latlng;
      const wrappedLng = ((lng + 180) % 360 + 360) % 360 - 180;
      await handleMapDrop(lat, wrappedLng);
    });

    mapInstanceRef.current = map;
    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  const setMapPin = (lat, lon, label) => {
    const map = mapInstanceRef.current;
    const L = window.L;
    if (!map || !L) return;

    if (activeMarkerRef.current) {
      map.removeLayer(activeMarkerRef.current);
    }

    const icon = L.divIcon({
      className: 'radar-pin-container',
      html: `<div class="radar-pin-core"></div><div class="radar-pin-ring"></div><div class="radar-pin-ring ring-2"></div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });

    activeMarkerRef.current = L.marker([lat, lon], { icon })
      .addTo(map)
      .bindPopup(`<strong style="color:#050507;">${label}</strong><br><span style="color:#475569;font-size:11px;">${lat.toFixed(2)}°, ${lon.toFixed(2)}°</span>`);

    setPinCoords(`${lat.toFixed(2)}°, ${lon.toFixed(2)}°`);
  };

  const selectCaseFile = async (caseId, overrideParam = null) => {
    const cf = DataLoader.CASE_FILES.find((c) => c.id === caseId) || DataLoader.CASE_FILES[0];
    setActiveCaseId(cf.id);
    setIsFetchingLive(true);
    try {
      const loaded = await DataLoader.loadCaseFile(cf);
      setDataset(loaded);
      const nextParam = overrideParam && loaded.parameters.includes(overrideParam)
        ? overrideParam
        : loaded.parameters.includes(selectedParam)
          ? selectedParam
          : loaded.parameters[0] || 'T2M';
      setSelectedParam(nextParam);

      if (mapInstanceRef.current) {
        mapInstanceRef.current.flyTo([cf.lat, cf.lon], 4, { duration: 1.1 });
        setMapPin(cf.lat, cf.lon, cf.name);
      } else {
        setPinCoords(`${cf.lat.toFixed(2)}°, ${cf.lon.toFixed(2)}°`);
      }
    } catch (err) {
      notify(`Failed to load ${cf.name}: ${err.message}`, 'error');
    } finally {
      setIsFetchingLive(false);
    }
  };

  const handleMapDrop = async (lat, lon) => {
    setIsFetchingLive(true);
    setActiveCaseId(null);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([lat, lon], Math.max(mapInstanceRef.current.getZoom(), 4), { duration: 1.1 });
      setMapPin(lat, lon, `Live Coordinate (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`);
    }
    notify(`Streaming NASA POWER monthly telemetry for [${lat.toFixed(2)}°, ${lon.toFixed(2)}°]...`);
    try {
      const liveData = await DataLoader.fetchLiveNASAPower(lat, lon, 1985, 2025);
      setDataset(liveData);
      if (!liveData.parameters.includes(selectedParam)) {
        setSelectedParam(liveData.parameters[0] || 'T2M');
      }
      notify(`Loaded 1985–2025 NASA POWER records for ${liveData.title}`, 'success');
    } catch (err) {
      notify(`NASA POWER live query error: ${err.message}`, 'error');
    } finally {
      setIsFetchingLive(false);
    }
  };

  // Compute filtered time-series & statistical forensics
  const forensicsResult = useMemo(() => {
    if (!dataset) return null;
    const rawSeries = dataset.series[selectedParam] || [];
    const filtered = rawSeries.filter((pt) => {
      if (timeWindow === '1995-2024') return pt.year >= 1995 && pt.year <= 2024;
      if (timeWindow === '2000-2024') return pt.year >= 2000 && pt.year <= 2024;
      if (timeWindow === 'last10') {
        const maxYear = rawSeries.length ? rawSeries[rawSeries.length - 1].year : 2024;
        return pt.year >= maxYear - 9;
      }
      return true;
    });

    const meta = DataLoader.getVariableMeta(selectedParam);
    const analysis = ForensicsEngine.analyzeSeries(
      filtered,
      meta,
      deseasonalize ? 'rolling12' : 'raw'
    );
    if (!analysis) return null;
    return { analysis, verdict: analysis.verdict, meta };
  }, [dataset, selectedParam, deseasonalize, timeWindow]);

  // Compare Mode loader
  useEffect(() => {
    if (!isCompareMode) {
      if (mapInstanceRef.current && compareMarkersRef.current.length) {
        compareMarkersRef.current.forEach((m) => mapInstanceRef.current.removeLayer(m));
        compareMarkersRef.current = [];
      }
      return;
    }

    const loadPair = async () => {
      const pair = WizardModule.OPPOSITE_PAIRS.find((p) => p.id === comparePairId) || WizardModule.OPPOSITE_PAIRS[0];
      const cA = DataLoader.CASE_FILES.find((c) => c.id === pair.regionA.id);
      const cB = DataLoader.CASE_FILES.find((c) => c.id === pair.regionB.id);
      if (!cA || !cB) return;
      try {
        const [dA, dB] = await Promise.all([DataLoader.loadCaseFile(cA), DataLoader.loadCaseFile(cB)]);
        setCompareData({ a: dA, b: dB, pair });

        const map = mapInstanceRef.current;
        const L = window.L;
        if (map && L) {
          compareMarkersRef.current.forEach((m) => map.removeLayer(m));
          const mA = L.circleMarker([dA.lat, dA.lon], {
            radius: 8,
            color: '#00E5FF',
            fillColor: '#00E5FF',
            fillOpacity: 0.7
          }).addTo(map).bindPopup(dA.name);
          const mB = L.circleMarker([dB.lat, dB.lon], {
            radius: 8,
            color: '#FF4D00',
            fillColor: '#FF4D00',
            fillOpacity: 0.7
          }).addTo(map).bindPopup(dB.name);
          compareMarkersRef.current = [mA, mB];
          map.fitBounds(L.latLngBounds([[dA.lat, dA.lon], [dB.lat, dB.lon]]), { padding: [48, 48] });
        }
      } catch (err) {
        notify(`Compare mode error: ${err.message}`, 'error');
      }
    };
    loadPair();
  }, [isCompareMode, comparePairId]);

  // Render Chart.js
  useEffect(() => {
    if (!chartCanvasRef.current || !window.Chart || !forensicsResult) return;
    const { analysis, meta } = forensicsResult;
    const { validPoints, workingPoints, sen, pettitt } = analysis;
    const labels = validPoints.map((p) => p.date);
    const workingMap = new Map(workingPoints.map((p) => [p.date, p.value]));
    const trendData = labels.map((lbl) => (workingMap.has(lbl) ? workingMap.get(lbl) : null));
    const slopeData = validPoints.map((p) => sen.medianIntercept + sen.slope * p.x);

    const ctx = chartCanvasRef.current.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, 320);
    gradient.addColorStop(0, 'rgba(0, 229, 255, 0.22)');
    gradient.addColorStop(1, 'rgba(0, 229, 255, 0.0)');

    const datasets = [
      {
        label: `Raw Monthly ${meta.label}`,
        data: validPoints.map((p) => p.value),
        borderColor: 'rgba(148, 155, 168, 0.24)',
        borderWidth: 1,
        pointRadius: 0,
        tension: 0.12,
        order: 3
      },
      {
        label: deseasonalize ? '12-Month Rolling Trend' : 'Analyzed Trajectory',
        data: trendData,
        borderColor: '#00E5FF',
        backgroundColor: gradient,
        fill: true,
        borderWidth: 2.5,
        pointRadius: 0,
        pointHoverRadius: 4,
        tension: 0.22,
        order: 1
      },
      {
        label: `Sen's Slope (${sen.slopePerDecade >= 0 ? '+' : ''}${sen.slopePerDecade.toFixed(2)} ${meta.unit}/dec)`,
        data: slopeData,
        borderColor: '#FF4D00',
        borderDash: [5, 5],
        borderWidth: 2,
        pointRadius: 0,
        fill: false,
        order: 2
      }
    ];

    if (pettitt?.changepointLabel) {
      const cpIdx = labels.indexOf(pettitt.changepointLabel);
      if (cpIdx !== -1) {
        const maxY = Math.max(...validPoints.map((p) => p.value).filter((v) => !isNaN(v)));
        datasets.push({
          label: `Changepoint (${pettitt.changepointLabel})`,
          data: labels.map((_, idx) => (idx === cpIdx ? maxY : null)),
          type: 'bar',
          backgroundColor: 'rgba(255, 184, 0, 0.85)',
          borderColor: '#FFB800',
          barThickness: 3,
          order: 0
        });
      }
    }

    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }

    chartInstanceRef.current = new window.Chart(ctx, {
      type: 'line',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 600, easing: 'easeOutQuart' },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(11, 13, 18, 0.96)',
            titleColor: '#F0EFEA',
            bodyColor: '#949BA8',
            borderColor: 'rgba(0, 229, 255, 0.35)',
            borderWidth: 1,
            padding: 12,
            titleFont: { family: 'Syne', weight: '700', size: 13 },
            bodyFont: { family: 'JetBrains Mono', size: 11 }
          }
        },
        scales: {
          x: {
            grid: { color: 'rgba(255, 255, 255, 0.04)' },
            ticks: { color: '#5A6270', font: { family: 'JetBrains Mono', size: 10 }, maxTicksLimit: 8 }
          },
          y: {
            grid: { color: 'rgba(255, 255, 255, 0.05)' },
            ticks: { color: '#949BA8', font: { family: 'JetBrains Mono', size: 10 } },
            title: {
              display: true,
              text: `${meta.label} (${meta.unit})`,
              color: '#949BA8',
              font: { family: 'Plus Jakarta Sans', size: 11, weight: '600' }
            }
          }
        }
      }
    });

    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
        chartInstanceRef.current = null;
      }
    };
  }, [forensicsResult, deseasonalize]);

  const exportCSV = () => {
    if (!forensicsResult || !dataset) return;
    const { validPoints } = forensicsResult.analysis;
    const rows = ['Date,Value', ...validPoints.map((p) => `${p.date},${p.value}`)];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TerraSleuth_${(dataset.name || 'data').replace(/\s+/g, '_')}_${selectedParam}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported time series CSV', 'success');
  };

  const exportPNG = () => {
    if (!chartCanvasRef.current) return;
    const a = document.createElement('a');
    a.href = chartCanvasRef.current.toDataURL('image/png');
    a.download = `TerraSleuth_${selectedParam}_Telemetry.png`;
    a.click();
    notify('Downloaded chart PNG snapshot', 'success');
  };

  const activeCaseObj = DataLoader.CASE_FILES.find((c) => c.id === activeCaseId);
  const currentMeta = forensicsResult?.meta || DataLoader.getVariableMeta(selectedParam);
  const analysis = forensicsResult?.analysis;
  const verdict = forensicsResult?.verdict;

  return (
    <div className="relative min-h-screen bg-[#050507] text-[#F0EFEA]">
      <div className="film-grain" aria-hidden="true" />

      {/* Sticky Top Instrument Bar */}
      <header className="sticky top-0 z-[1100] border-b border-white/10 bg-[#050507]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-5 py-3.5 lg:px-10">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#0B0D12]">
              <svg className="h-5 w-5 text-[#00E5FF]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="12" r="9" />
                <path d="M3.6 9h16.8M3.6 15h16.8" />
                <ellipse cx="12" cy="12" rx="4" ry="9" />
              </svg>
            </div>
            <div>
              <div className="font-display text-base font-extrabold tracking-tight text-[#F0EFEA]">
                TerraSleuth
              </div>
              <div className="text-[11px] text-[#5A6270] hidden sm:block">Earth System Trend Detective</div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="hidden md:flex items-center gap-2 rounded-full border border-white/10 bg-[#0B0D12] px-3 py-1.5 font-mono-tabular text-[11px] text-[#949BA8]">
              <span className={`h-2 w-2 rounded-full ${isFetchingLive ? 'bg-[#FFB800] animate-pulse' : 'bg-[#B4FF39]'}`} />
              <span>{isFetchingLive ? 'STREAMING NASA...' : 'NASA API: READY'}</span>
            </div>

            <button
              onClick={() => setWizardOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#F0EFEA] px-3 py-2 text-xs font-bold text-[#050507] transition-transform active:scale-95 hover:bg-white cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Wizard</span>
            </button>

            <button
              onClick={() => setIsCompareMode(!isCompareMode)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors active:scale-95 cursor-pointer ${
                isCompareMode
                  ? 'border-[#FF4D00]/60 bg-[#FF4D00]/15 text-[#FF4D00]'
                  : 'border-white/15 bg-white/[0.04] text-[#F0EFEA] hover:bg-white/[0.08]'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Compare</span>
            </button>

            <button
              onClick={() => setSourcesOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-[#F0EFEA] transition-colors active:scale-95 hover:bg-white/[0.08] cursor-pointer"
            >
              <Info className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sources</span>
            </button>
          </div>
        </div>
      </header>

      {/* Interactive 3D Globe Hero */}
      <OrbitalGlobeHero
        caseFiles={DataLoader.CASE_FILES}
        activeCaseId={activeCaseId}
        onSelectCase={(id) => selectCaseFile(id)}
        onEnterObservatory={() => observatoryRef.current?.scrollIntoView({ behavior: 'smooth' })}
        onOpenWizard={() => setWizardOpen(true)}
      />

      {/* Kinetic Telemetry Marquee */}
      <TelemetryMarquee />

      {/* Main Observatory Workbench */}
      <main ref={observatoryRef} className="mx-auto max-w-[1600px] px-5 py-10 lg:px-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* LEFT COLUMN (5 cols): Case Files, Leaflet Map, Variable Console */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            {/* Case Files with Framer Motion Shared Layout Pill */}
            <div className="rounded-2xl border border-white/10 bg-[#0B0D12] p-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-[0.12em] text-[#949BA8]">
                  <FolderOpen className="h-3.5 w-3.5 text-[#00E5FF]" />
                  <span>Planetary Case Files</span>
                </div>
                <button
                  onClick={() => setUploadOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-white/20 px-2.5 py-1 text-[11px] font-medium text-[#949BA8] hover:border-[#00E5FF]/50 hover:text-[#F0EFEA] cursor-pointer"
                >
                  <Upload className="h-3 w-3" />
                  <span>Upload CSV</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {DataLoader.CASE_FILES.map((cf) => {
                  const isActive = activeCaseId === cf.id;
                  return (
                    <button
                      key={cf.id}
                      onClick={() => selectCaseFile(cf.id)}
                      className="relative rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                    >
                      {isActive && (
                        <motion.span
                          layoutId="activeCasePill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-lg border border-[#00E5FF]/50 bg-[#00E5FF]/15"
                        />
                      )}
                      <span className={`relative z-10 ${isActive ? 'text-[#F0EFEA] font-semibold' : 'text-[#949BA8] hover:text-[#F0EFEA]'}`}>
                        {cf.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive Leaflet Map Viewport */}
            <div className="rounded-2xl border border-white/10 bg-[#0B0D12] p-3">
              <div className="mb-2 flex items-center justify-between px-1 font-mono-tabular text-[11px]">
                <div className="flex items-center gap-2">
                  <span className="text-[#5A6270]">PIN</span>
                  <span className="rounded bg-[#11141C] border border-white/10 px-2 py-0.5 text-[#00E5FF] font-semibold">
                    {pinCoords}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[#949BA8]">
                  <span className="text-[#5A6270]">CURSOR</span>
                  <span>{cursorCoords}</span>
                </div>
              </div>

              <div className="relative overflow-hidden rounded-xl border border-white/10">
                <div ref={mapContainerRef} className="h-[340px] w-full" />
                <div className="pointer-events-none absolute top-2 left-2 h-3 w-3 border-t-2 border-l-2 border-[#00E5FF]/60 z-[400]" />
                <div className="pointer-events-none absolute top-2 right-2 h-3 w-3 border-t-2 border-r-2 border-[#00E5FF]/60 z-[400]" />
                <div className="pointer-events-none absolute bottom-2 left-2 h-3 w-3 border-b-2 border-l-2 border-[#00E5FF]/60 z-[400]" />
                <div className="pointer-events-none absolute bottom-2 right-2 h-3 w-3 border-b-2 border-r-2 border-[#00E5FF]/60 z-[400]" />
              </div>

              <div className="mt-2 flex items-center justify-between px-1 text-[11px] text-[#5A6270]">
                <span>Click anywhere on Earth to stream NASA POWER data</span>
                <span className="font-mono-tabular">0.5° × 0.625°</span>
              </div>
            </div>

            {/* Variable Console */}
            <div className="rounded-2xl border border-white/10 bg-[#0B0D12] p-4 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#11141C] text-[#00E5FF]">
                  <Waves className="h-4 w-4" />
                </div>
                <div>
                  <div className="font-display text-sm font-bold text-[#F0EFEA]">Observed Earth System Variable</div>
                  <div className="text-[11px] text-[#5A6270]">Multi-decadal non-parametric forensic target</div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {(dataset?.parameters || ['T2M', 'PRECTOTCORR', 'ALLSKY_SFC_SW_DWN', 'WS2M']).map((param) => {
                  const meta = DataLoader.getVariableMeta(param);
                  const active = selectedParam === param;
                  return (
                    <button
                      key={param}
                      onClick={() => setSelectedParam(param)}
                      className="relative rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer"
                    >
                      {active && (
                        <motion.span
                          layoutId="activeVarPill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-lg bg-[#F0EFEA]"
                        />
                      )}
                      <span className={`relative z-10 ${active ? 'text-[#050507] font-bold' : 'text-[#949BA8] hover:text-[#F0EFEA]'}`}>
                        {meta.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl border border-white/10 bg-[#11141C] p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xs font-bold text-[#F0EFEA]">
                    {currentMeta.label} [{currentMeta.unit}]
                  </span>
                  <span className="rounded-full border border-white/10 px-2 py-0.5 font-mono-tabular text-[10px] text-[#949BA8]">
                    {currentMeta.mission}
                  </span>
                </div>
                <p className="text-xs text-[#949BA8] leading-relaxed">{currentMeta.description}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  onClick={() => setDeseasonalize(!deseasonalize)}
                  className="inline-flex items-center gap-2.5 text-xs font-medium text-[#949BA8] cursor-pointer"
                >
                  <span
                    className={`relative inline-flex h-5 w-9 items-center rounded-full border transition-colors ${
                      deseasonalize ? 'border-[#00E5FF]/60 bg-[#00E5FF]/20' : 'border-white/20 bg-[#11141C]'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full transition-transform ${
                        deseasonalize ? 'translate-x-4 bg-[#00E5FF]' : 'translate-x-1 bg-[#5A6270]'
                      }`}
                    />
                  </span>
                  <span>12-Mo Deseasonalize</span>
                </button>

                <div className="flex flex-wrap gap-1.5">
                  {TIME_WINDOWS.map((tw) => (
                    <button
                      key={tw.id}
                      onClick={() => setTimeWindow(tw.id)}
                      className={`rounded-md border px-2 py-1 font-mono-tabular text-[10px] transition-colors cursor-pointer ${
                        timeWindow === tw.id
                          ? 'border-[#00E5FF]/60 bg-[#00E5FF]/10 text-[#00E5FF]'
                          : 'border-white/10 text-[#5A6270] hover:text-[#949BA8]'
                      }`}
                    >
                      {tw.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (7 cols): Animated KPIs, Verdict, Compare, Chart */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            {/* 4 Forensic KPI Cards with Anime.js Counters */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-white/10 border-t-2 border-t-[#FF4D00] bg-[#0B0D12] p-4">
                <div className="text-[11px] font-medium text-[#949BA8]">Sen's Slope / Dec</div>
                <div className="mt-1.5 text-xl font-bold text-[#F0EFEA]">
                  {analysis ? (
                    <AnimatedNumber
                      value={analysis.sen.slopePerDecade}
                      decimals={3}
                      prefix={analysis.sen.slopePerDecade >= 0 ? '+' : ''}
                      suffix={` ${currentMeta.unit}`}
                    />
                  ) : (
                    '—'
                  )}
                </div>
                <div className="mt-1 font-mono-tabular text-[10px] text-[#5A6270]">
                  OLS: {analysis?.ols?.slope != null ? `${analysis.ols.slope * 10 >= 0 ? '+' : ''}${(analysis.ols.slope * 10).toFixed(3)}` : '—'}
                </div>
              </div>

              <div className="rounded-xl border border-white/10 border-t-2 border-t-[#B4FF39] bg-[#0B0D12] p-4">
                <div className="text-[11px] font-medium text-[#949BA8]">Mann-Kendall</div>
                <div className="mt-1.5 font-mono-tabular text-xl font-bold text-[#F0EFEA]">
                  {analysis ? (analysis.mk.pVal < 0.0001 ? 'p < 0.0001' : `p = ${analysis.mk.pVal.toFixed(4)}`) : '—'}
                </div>
                <div className="mt-1 font-mono-tabular text-[10px] text-[#5A6270]">
                  Z = {analysis ? analysis.mk.z.toFixed(2) : '0.00'} | S = {analysis ? analysis.mk.s : 0}
                </div>
              </div>

              <div className="rounded-xl border border-white/10 border-t-2 border-t-[#00E5FF] bg-[#0B0D12] p-4">
                <div className="text-[11px] font-medium text-[#949BA8]">95% Confidence Int.</div>
                <div className="mt-1.5 font-mono-tabular text-lg font-bold text-[#F0EFEA]">
                  {analysis ? `[${analysis.sen.ciLowerDecade.toFixed(2)}, ${analysis.sen.ciUpperDecade.toFixed(2)}]` : '—'}
                </div>
                <div className="mt-1 font-mono-tabular text-[10px] text-[#5A6270]">Rank Limit Bounds</div>
              </div>

              <div className="rounded-xl border border-white/10 border-t-2 border-t-[#FFB800] bg-[#0B0D12] p-4">
                <div className="text-[11px] font-medium text-[#949BA8]">Changepoint Year</div>
                <div className="mt-1.5 text-xl font-bold text-[#F0EFEA]">
                  {verdict?.changepointYear && !isNaN(Number(verdict.changepointYear)) ? (
                    <AnimatedNumber value={Number(verdict.changepointYear)} decimals={0} />
                  ) : (
                    verdict?.changepointYear || 'None'
                  )}
                </div>
                <div className="mt-1 font-mono-tabular text-[10px] text-[#5A6270]">
                  Pettitt Δ: {verdict?.shiftDeltaFormatted || '—'}
                </div>
              </div>
            </div>

            {/* Detective Verdict & 3-Act Case Story */}
            <AnimatePresence mode="wait">
              {verdict && (
                <motion.div
                  key={`${dataset?.id || dataset?.title}-${selectedParam}-${timeWindow}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25 }}
                  className={`rounded-2xl border border-white/10 border-l-4 bg-[#0B0D12] p-5 ${
                    verdict.isSignificant ? 'border-l-[#B4FF39]' : 'border-l-[#5A6270]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <span
                      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono-tabular text-[11px] font-bold ${
                        verdict.isSignificant
                          ? 'border border-[#B4FF39]/35 bg-[#B4FF39]/10 text-[#B4FF39]'
                          : 'border border-white/10 bg-white/[0.04] text-[#949BA8]'
                      }`}
                    >
                      <Activity className="h-3.5 w-3.5" />
                      <span>{verdict.statusTitle}</span>
                    </span>
                    <span className="font-mono-tabular text-xs text-[#949BA8]">
                      Certainty: <strong className="text-[#F0EFEA]">{verdict.confidencePct}%</strong>
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed text-[#F0EFEA]/95 mb-3" dangerouslySetInnerHTML={{ __html: verdict.summaryText }} />

                  <div className="rounded-xl border border-white/10 bg-[#11141C] p-3.5 text-xs leading-relaxed text-[#949BA8]">
                    <strong className="text-[#00E5FF]">Earth System Mechanism: </strong>
                    {verdict.ecologicalContext}
                  </div>

                  {activeCaseObj?.detectiveStory && (
                    <div className="mt-4 border-t border-white/10 pt-4">
                      <div className="mb-3 flex items-center justify-between">
                        <span className="font-display text-xs font-bold uppercase tracking-[0.12em] text-[#F0EFEA]">
                          Case File Detective Story
                        </span>
                        <span className="font-mono-tabular text-[10px] text-[#5A6270]">MERRA-2 0.5° × 0.625°</span>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="rounded-xl border border-white/10 bg-[#11141C] p-3.5">
                          <div className="font-mono-tabular text-[10px] font-bold uppercase text-[#00E5FF] mb-1">The Clue</div>
                          <p className="text-xs leading-relaxed text-[#949BA8]">{activeCaseObj.detectiveStory.clue}</p>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-[#11141C] p-3.5">
                          <div className="font-mono-tabular text-[10px] font-bold uppercase text-[#FF4D00] mb-1">The Suspect</div>
                          <p className="text-xs leading-relaxed text-[#949BA8]">{activeCaseObj.detectiveStory.suspect}</p>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-[#11141C] p-3.5">
                          <div className="font-mono-tabular text-[10px] font-bold uppercase text-[#B4FF39] mb-1">Why It Matters</div>
                          <p className="text-xs leading-relaxed text-[#949BA8]">{activeCaseObj.detectiveStory.whyItMatters}</p>
                        </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Compare Opposite Regions Panel */}
            <AnimatePresence>
              {isCompareMode && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden rounded-2xl border border-[#FF4D00]/40 bg-[#0B0D12] p-5 space-y-3"
                >
                  <div className="font-display text-sm font-bold text-[#F0EFEA]">
                    Comparative Forensics: Asymmetric Earth Dynamics
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {WizardModule.OPPOSITE_PAIRS.map((pair) => (
                      <button
                        key={pair.id}
                        onClick={() => setComparePairId(pair.id)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          comparePairId === pair.id
                            ? 'border-[#FF4D00]/60 bg-[#FF4D00]/15 text-[#F0EFEA]'
                            : 'border-white/10 bg-[#11141C] text-[#949BA8] hover:text-white'
                        }`}
                      >
                        {pair.title}
                      </button>
                    ))}
                  </div>
                  {compareData.pair && (
                    <div className="rounded-xl border border-white/10 bg-[#11141C] p-4 text-xs leading-relaxed text-[#949BA8]">
                      <strong className="text-[#FF4D00]">{compareData.pair.title}: </strong>
                      {compareData.pair.insight}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Time Series Chart Card */}
            <div className="rounded-2xl border border-white/10 bg-[#0B0D12] p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-display text-base font-bold text-[#F0EFEA]">
                    {dataset ? `${dataset.name || dataset.title} — ${currentMeta.label}` : 'Time Series Telemetry'}
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[#5A6270]">
                    {analysis?.validPoints?.length
                      ? `${analysis.validPoints[0].date} to ${analysis.validPoints[analysis.validPoints.length - 1].date} (${analysis.validPoints.length} points)`
                      : 'Observational Telemetry'}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={exportCSV}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#11141C] px-3 py-1.5 text-xs font-semibold text-[#F0EFEA] hover:bg-white/[0.08] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>CSV</span>
                  </button>
                  <button
                    onClick={exportPNG}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#11141C] px-3 py-1.5 text-xs font-semibold text-[#F0EFEA] hover:bg-white/[0.08] cursor-pointer"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>PNG</span>
                  </button>
                </div>
              </div>

              <div className="relative h-[320px] w-full">
                <canvas ref={chartCanvasRef} />
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-5 border-t border-white/10 pt-3 text-[11px] text-[#949BA8]">
                <span className="inline-flex items-center gap-2">
                  <span className="h-0.5 w-3.5 bg-[#949BA8]/40" /> Raw Monthly
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-0.5 w-3.5 bg-[#00E5FF]" /> 12-Mo Rolling
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-0 w-3.5 border-t-2 border-dashed border-[#FF4D00]" /> Sen's Slope
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-3 w-1 rounded-sm bg-[#FFB800]" /> Pettitt Changepoint
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Modals */}
      <InvestigationWizardModal
        isOpen={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onLaunchCase={(caseId, variable) => selectCaseFile(caseId, variable)}
      />
      <DataSourcesModal isOpen={sourcesOpen} onClose={() => setSourcesOpen(false)} />
      <CsvUploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onDatasetLoaded={(parsed) => {
          setActiveCaseId(null);
          setDataset(parsed);
          if (parsed.parameters?.length) setSelectedParam(parsed.parameters[0]);
        }}
        onNotify={notify}
      />

      {/* Toast Stack */}
      <div className="fixed bottom-5 right-5 z-[3000] flex flex-col gap-2 max-w-sm">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 12, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.96 }}
              className={`rounded-xl border border-white/15 border-l-4 bg-[#0B0D12]/95 px-4 py-3 text-xs text-[#F0EFEA] shadow-2xl backdrop-blur-md ${
                t.type === 'success'
                  ? 'border-l-[#B4FF39]'
                  : t.type === 'error'
                    ? 'border-l-[#FF4D00]'
                    : 'border-l-[#00E5FF]'
              }`}
            >
              {t.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
