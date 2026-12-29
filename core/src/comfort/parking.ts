import type { LngLat } from '../contracts/route.ts';
import type { BluetoothEvents, Storage } from '../ports.ts';

export interface ParkingSpot { position: LngLat; savedAt: number; accuracyM: number; note?: string; photoUri?: string }
interface Sample { position: LngLat; speedMps: number; accuracyM: number; time: number }

export function createAutoParking(deps: { bluetooth: BluetoothEvents; storage: Storage; carDeviceIds: Set<string>; now?: () => number }) {
  const now = deps.now ?? Date.now;
  const recent: Sample[] = [];
  const stop = deps.bluetooth.onDisconnected((device) => void save(device.id));

  async function save(deviceId: string): Promise<ParkingSpot | null> {
    if (!deps.carDeviceIds.has(deviceId)) return null; // słuchawki to nie auto
    const t = now();
    // najdokładniejszy odczyt z ostatnich 2 minut, już po zatrzymaniu; w garażu będzie to wjazd
    const best = recent.filter((s) => t - s.time < 120_000 && s.speedMps < 2.5).sort((a, b) => a.accuracyM - b.accuracyM)[0];
    if (!best) return null; // ostatni sygnał w ruchu (np. rozłączenie podczas jazdy)
    const spot: ParkingSpot = { position: best.position, accuracyM: best.accuracyM, savedAt: t };
    await deps.storage.set('parking', spot);
    return spot;
  }
  return {
    sample(s: Sample) { recent.push(s); while (recent.length && s.time - recent[0].time > 180_000) recent.shift(); },
    disconnected: save,
    async annotate(extra: { note?: string; photoUri?: string }) {
      const spot = await deps.storage.get<ParkingSpot>('parking');
      if (spot) await deps.storage.set('parking', { ...spot, ...extra });
    },
    stop,
  };
}
