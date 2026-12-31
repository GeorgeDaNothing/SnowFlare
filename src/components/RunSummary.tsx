import React from 'react';
import { flightMetrics } from '@/lib/runReport';
import type { RunReport } from '@/types/flight';

function exportReport(report: RunReport) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
  link.download = 'snowflare-run.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function RunSummary({ report }: { report: RunReport }) {
  const { flight, inputs, presets } = report;
  return (
    <section className="space-y-4 p-5 rounded-xl bg-surface-container-low border border-outline-variant/10">
      <div className="flex flex-wrap justify-between gap-3 items-center">
        <h3 className="font-bold">MuJoCo · Big Air</h3>
        <button className="text-sm text-primary font-semibold" onClick={() => exportReport(report)}>Export JSON</button>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {flightMetrics(report).map(([label, value]) => (
          <div key={label} className="rounded-lg bg-surface-container-high p-3">
            <div className="text-xs text-on-surface-variant">{label}</div>
            <div className="font-bold text-lg tabular-nums">{value}</div>
          </div>
        ))}
      </div>
      <p className="text-sm">
        {flight.release && <>Release at {flight.release.timeSec.toFixed(3)} s. </>}
        {flight.touchdown ? <>First board contact at {flight.touchdown.timeSec.toFixed(3)} s
          {flight.section && ` on the ${flight.section}`}. </> :
          flight.status === 'off-course' ? 'The board left the course before touchdown.' :
          'The run ended before a complete flight was detected.'}
        {flight.firstSeparationSec !== null && <>Contact broke at {flight.firstSeparationSec.toFixed(3)} s. </>}
      </p>
      <p className="text-xs text-on-surface-variant">Experimental board-center measurements. Contact alone cannot establish a successful landing.</p>
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold">Applied inputs</summary>
        <p className="mt-2">Rider {inputs.riderMassKg} kg · Board {inputs.boardLengthM} × {inputs.boardWidthM} × {inputs.boardThicknessM} m · {inputs.boardMassKg} kg</p>
        <p>Initial speed {inputs.initialSpeedMs} m/s · Pop direction {inputs.popAngleDeg}° · Heading {inputs.headingDeg}° · Yaw input {inputs.yawInput.toFixed(2)}</p>
        {presets && <>
          <p>{presets.rider.heightCm} cm · {presets.rider.stance} · {presets.terrain.survey?.source ?? 'Synthetic Big Air'} · revision {presets.terrain.revision.slice(0, 10)}</p>
          <p>Recorded lengths · {[presets.rider.thigh, presets.rider.shin, presets.rider.torso].map((s, i) =>
            `${['Thigh', 'shin', 'torso'][i]} ${s.cm.toFixed(1)} cm (${s.source})`).join(' · ')}</p>
          {presets.terrain.survey && <p>Survey date {presets.terrain.survey.date} · ±{presets.terrain.survey.uncertaintyM} m</p>}
        </>}
        <p>Solver step {report.timestepSec * 1000} ms · Run length {report.durationSec} s</p>
      </details>
    </section>
  );
}
