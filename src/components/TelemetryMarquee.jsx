import React from 'react';

const ITEMS = [
  'NASA POWER PROJECT',
  'MERRA-2 0.5° × 0.625° GRID',
  'THEIL-SEN MEDIAN SLOPE',
  'MANN-KENDALL SIGNIFICANCE',
  'PETTITT CHANGEPOINT DETECTION',
  'GPM PRECIPITATION',
  'CERES RADIATION BUDGET',
  '1985 — 2025 MONTHLY TELEMETRY'
];

export function TelemetryMarquee() {
  return (
    <div className="relative w-full overflow-hidden border-b border-white/10 bg-[#0B0D12] py-3">
      <div className="marquee-track">
        {[...ITEMS, ...ITEMS].map((item, idx) => (
          <div key={idx} className="flex items-center gap-6 px-6">
            <span className="font-mono-tabular text-[11px] font-medium tracking-[0.18em] text-[#949BA8] whitespace-nowrap">
              {item}
            </span>
            <span className="h-1 w-1 rounded-full bg-[#FF4D00]" />
          </div>
        ))}
      </div>
    </div>
  );
}
