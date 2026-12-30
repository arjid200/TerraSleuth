import React, { useState, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Sparkles, Info, Upload, CheckCircle2, ArrowRight, ArrowLeft } from 'lucide-react';
import { WizardModule } from '../lib/wizard.js';
import { DataLoader } from '../lib/data-loader.js';

function ModalShell({ isOpen, onClose, title, icon: Icon, children, footer }) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', duration: 0.38, bounce: 0.12 }}
            className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0B0D12] shadow-[0_28px_80px_rgba(0,0,0,0.8)]"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
              <div className="flex items-center gap-2.5">
                {Icon && <Icon className="h-5 w-5 text-[#00E5FF]" />}
                <h3 className="font-display text-lg font-bold tracking-tight text-[#F0EFEA]">{title}</h3>
              </div>
              <button
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#949BA8] transition-colors hover:bg-white/[0.1] hover:text-white cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6">{children}</div>
            {footer && (
              <div className="flex items-center justify-end gap-3 border-t border-white/10 px-6 py-4">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function InvestigationWizardModal({ isOpen, onClose, onLaunchCase }) {
  const [step, setStep] = useState(1);
  const scenarios = WizardModule.WIZARD_SCENARIOS || [];
  const [selectedBiome, setSelectedBiome] = useState(scenarios[0]);
  const [selectedShift, setSelectedShift] = useState(scenarios[0]);

  const handleClose = () => {
    setStep(1);
    onClose();
  };

  const handleLaunch = () => {
    const target = selectedShift || selectedBiome;
    onLaunchCase(target.caseId, target.variable);
    handleClose();
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={handleClose}
      title="Investigation Wizard"
      icon={Sparkles}
      footer={
        <>
          {step > 1 && (
            <button
              onClick={() => setStep(step - 1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-[#F0EFEA] hover:bg-white/[0.08] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
          )}
          {step < 3 ? (
            <button
              onClick={() => setStep(step + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00E5FF] px-4 py-2 text-xs font-bold text-[#050507] hover:bg-[#33EBFF] cursor-pointer"
            >
              <span>Next Step</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              onClick={handleLaunch}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF4D00] px-5 py-2 text-xs font-bold text-white hover:bg-[#FF611D] cursor-pointer"
            >
              <span>Launch Forensic Investigation</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </>
      }
    >
      {/* Stepper */}
      <div className="mb-6 flex items-center justify-between border-b border-white/10 pb-4">
        {[
          { num: 1, label: 'Ecosystem' },
          { num: 2, label: 'Shift Type' },
          { num: 3, label: 'Confirm & Fly' }
        ].map((s) => (
          <div key={s.num} className="flex items-center gap-2">
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full font-mono-tabular text-xs font-bold ${
                step >= s.num
                  ? 'bg-[#00E5FF] text-[#050507]'
                  : 'border border-white/15 bg-white/[0.04] text-[#5A6270]'
              }`}
            >
              {s.num}
            </span>
            <span className={`text-xs font-semibold ${step >= s.num ? 'text-[#F0EFEA]' : 'text-[#5A6270]'}`}>
              {s.label}
            </span>
          </div>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            {scenarios.map((sc) => {
              const active = selectedBiome?.id === sc.id;
              return (
                <button
                  key={sc.id}
                  onClick={() => {
                    setSelectedBiome(sc);
                    setSelectedShift(sc);
                  }}
                  className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#00E5FF]/60 bg-[#00E5FF]/10'
                      : 'border-white/10 bg-[#11141C] hover:border-white/25'
                  }`}
                >
                  <div className="font-display text-sm font-bold text-[#F0EFEA]">{sc.biome}</div>
                  <div className="mt-1 text-xs text-[#949BA8]">{sc.shift}</div>
                </button>
              );
            })}
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            {scenarios.map((sc) => {
              const active = selectedShift?.id === sc.id;
              return (
                <button
                  key={sc.id}
                  onClick={() => setSelectedShift(sc)}
                  className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#FF4D00]/60 bg-[#FF4D00]/10'
                      : 'border-white/10 bg-[#11141C] hover:border-white/25'
                  }`}
                >
                  <div className="font-display text-sm font-bold text-[#F0EFEA]">{sc.shift}</div>
                  <div className="mt-1 text-xs text-[#949BA8] leading-relaxed">{sc.shiftDescription}</div>
                </button>
              );
            })}
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            className="rounded-xl border border-white/15 bg-[#11141C] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="font-display text-base font-bold text-[#F0EFEA]">{selectedShift.biome}</span>
              <span className="rounded-full border border-[#00E5FF]/30 bg-[#00E5FF]/10 px-2.5 py-0.5 font-mono-tabular text-[11px] text-[#00E5FF]">
                {selectedShift.variable}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#949BA8]">{selectedShift.shiftDescription}</p>
            <div className="flex items-center gap-2 pt-2 text-xs text-[#B4FF39]">
              <CheckCircle2 className="h-4 w-4" />
              <span>Forensic blueprint ready for deployment</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </ModalShell>
  );
}

export function DataSourcesModal({ isOpen, onClose }) {
  return (
    <ModalShell isOpen={isOpen} onClose={onClose} title="NASA Missions & Data Sources" icon={Info}>
      <div className="space-y-4 text-xs leading-relaxed text-[#949BA8]">
        <div className="rounded-xl border border-[#00E5FF]/30 bg-[#00E5FF]/10 p-4 text-[#F0EFEA]">
          <strong>Grid Resolution Citation:</strong> Data sourced from NASA POWER / MERRA-2 reanalysis model (0.5° × 0.625° spatial resolution, covering a ~50–70 km grid cell per point).
        </div>

        <div className="space-y-3">
          {[
            {
              name: 'NASA POWER Project',
              org: 'NASA LaRC',
              desc: 'Prediction Of Worldwide Energy Resources. Solar, meteorological, and hydrological parameters on a global 0.5° × 0.625° grid derived from MERRA-2 and CERES.',
              url: 'https://power.larc.nasa.gov'
            },
            {
              name: 'NASA MERRA-2',
              org: 'GMAO / GSFC',
              desc: 'Modern-Era Retrospective analysis for Research and Applications, Version 2. Assimilates space-based observations of atmospheric state, aerosols, and land-surface processes.'
            },
            {
              name: 'NASA GPM (Global Precipitation Measurement)',
              org: 'NASA / JAXA',
              desc: 'Dual-frequency precipitation radar and passive microwave radiometer retrievals incorporated into bias-corrected precipitation reanalysis.'
            },
            {
              name: 'CERES, MODIS, OMI, AIRS & GLDAS',
              org: 'NASA EOS',
              desc: 'Ancillary atmospheric composition, surface insolation, vegetation reflectance, and land assimilation modeling used for baseline validation.'
            }
          ].map((m) => (
            <div key={m.name} className="rounded-xl border border-white/10 bg-[#11141C] p-4">
              <div className="flex items-center justify-between mb-1.5">
                <strong className="text-sm text-[#F0EFEA]">{m.name}</strong>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-mono-tabular text-[10px] text-[#949BA8]">
                  {m.org}
                </span>
              </div>
              <p>{m.desc}</p>
              {m.url && <div className="mt-1.5 font-mono-tabular text-[11px] text-[#00E5FF]">{m.url}</div>}
            </div>
          ))}
        </div>
      </div>
    </ModalShell>
  );
}

export function CsvUploadModal({ isOpen, onClose, onDatasetLoaded, onNotify }) {
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef(null);

  const handleFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = DataLoader.parseGenericCSV(e.target.result, file.name);
        onDatasetLoaded(parsed);
        onNotify(`Loaded custom CSV: ${file.name}`, 'success');
        onClose();
      } catch (err) {
        onNotify(`CSV parse error: ${err.message}`, 'error');
      }
    };
    reader.readAsText(file);
  };

  return (
    <ModalShell isOpen={isOpen} onClose={onClose} title="Upload Custom NASA / Sensor CSV" icon={Upload}>
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFile(e.dataTransfer.files?.[0]);
        }}
        className={`flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-10 text-center transition-colors cursor-pointer ${
          dragOver ? 'border-[#00E5FF] bg-[#00E5FF]/10' : 'border-white/20 bg-[#11141C] hover:border-white/35'
        }`}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#00E5FF]/15 text-[#00E5FF]">
          <Upload className="h-5 w-5" />
        </div>
        <div>
          <div className="font-display text-sm font-bold text-[#F0EFEA]">Drag &amp; drop your CSV file here</div>
          <div className="mt-1 text-xs text-[#949BA8]">or click to browse your computer</div>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.txt"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </div>
      <div className="mt-4 text-xs text-[#949BA8] space-y-1">
        <div className="font-semibold text-[#F0EFEA]">Supported Formats:</div>
        <ul className="list-disc pl-5 space-y-0.5">
          <li>Standard NASA POWER Monthly Point CSV export</li>
          <li>NASA Giovanni / AppEEARS time series tabular CSV</li>
          <li>Custom CSV with <code className="text-[#00E5FF]">Date</code> (or <code className="text-[#00E5FF]">Year</code>) and observation columns</li>
        </ul>
      </div>
    </ModalShell>
  );
}
