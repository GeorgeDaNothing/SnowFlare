import type { TrainingLogMoveAttempt } from '../types/index';
import type { RunReport } from '../types/flight';

export function isSimulation(move: TrainingLogMoveAttempt) {
  if (move.kind) return move.kind === 'simulation';
  return Boolean(move.replay || move.analysis || move.replayError);
}

export function flightMetrics({ flight }: RunReport) {
  const format = (value: number | null, unit: string) =>
    value == null ? 'Unavailable' : `${value.toFixed(2)} ${unit}`;
  return [
    ['Air time', format(flight.airTimeSec, 's')],
    ['Rise above release', format(flight.riseM, 'm')],
    ['Horizontal travel', format(flight.horizontalTravelM, 'm')],
    ['Speed at contact', format(flight.contactSpeedMs, 'm/s')],
  ];
}
