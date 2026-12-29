export function createAutoParking(deps) {
    const now = deps.now ?? Date.now;
    const recent = [];
    const stop = deps.bluetooth.onDisconnected((device) => void save(device.id));
    async function save(deviceId) {
        if (!deps.carDeviceIds.has(deviceId))
            return null; // słuchawki to nie auto
        const t = now();
        // najdokładniejszy odczyt z ostatnich 2 minut, już po zatrzymaniu; w garażu będzie to wjazd
        const best = recent.filter((s) => t - s.time < 120_000 && s.speedMps < 2.5).sort((a, b) => a.accuracyM - b.accuracyM)[0];
        if (!best)
            return null; // ostatni sygnał w ruchu (np. rozłączenie podczas jazdy)
        const spot = { position: best.position, accuracyM: best.accuracyM, savedAt: t };
        await deps.storage.set('parking', spot);
        return spot;
    }
    return {
        sample(s) { recent.push(s); while (recent.length && s.time - recent[0].time > 180_000)
            recent.shift(); },
        disconnected: save,
        async annotate(extra) {
            const spot = await deps.storage.get('parking');
            if (spot)
                await deps.storage.set('parking', { ...spot, ...extra });
        },
        stop,
    };
}
