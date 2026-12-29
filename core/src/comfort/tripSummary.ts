export interface TripSummary { distanceM: number; durationS: number; avgKmh: number; trafficStopS: number; alerts: number }

export function createTripRecorder(startedAt: number) {
  let distanceM = 0, trafficStopS = 0, alerts = 0, last = startedAt, slowSince: number | null = null;
  return {
    sample(metres: number, speedMps: number, time: number) {
      distanceM += metres;
      if (speedMps < 2) slowSince ??= last;
      else {
        // postój w korku: od 15 s do 10 min; dłuższy to przystanek
        if (slowSince !== null) { const s = (last - slowSince) / 1000; if (s >= 15 && s <= 600) trafficStopS += s; }
        slowSince = null;
      }
      last = time;
    },
    alert() { alerts++; },
    finish(time: number): TripSummary {
      const durationS = (time - startedAt) / 1000;
      return { distanceM, durationS, avgKmh: durationS > 0 ? (distanceM / durationS) * 3.6 : 0, trafficStopS, alerts };
    },
  };
}
