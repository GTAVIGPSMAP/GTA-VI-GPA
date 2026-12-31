// Pośrednik ZTM GZM dla aplikacji Neonav
const FEEDS = {
  '/pojazdy': 'https://gtfsrt.transportgzm.pl:5443/gtfsrt/gzm/vehiclePositions',
  '/kursy': 'https://gtfsrt.transportgzm.pl:5443/gtfsrt/gzm/tripUpdates',
  '/krk/pojazdy-a': 'https://gtfs.ztp.krakow.pl/VehiclePositions_A.pb',
  '/krk/pojazdy-t': 'https://gtfs.ztp.krakow.pl/VehiclePositions_T.pb',
  '/krk/pojazdy-m': 'https://gtfs.ztp.krakow.pl/VehiclePositions_M.pb',
  '/krk/kursy-a': 'https://gtfs.ztp.krakow.pl/TripUpdates_A.pb',
  '/krk/kursy-t': 'https://gtfs.ztp.krakow.pl/TripUpdates_T.pb',
  '/krk/kursy-m': 'https://gtfs.ztp.krakow.pl/TripUpdates_M.pb'
};
const CORS = { 'Access-Control-Allow-Origin': 'https://gtavigpsmap.github.io' };

export default {
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === '/') {
      const lines = await Promise.all(Object.entries(FEEDS).map(async ([name, url]) => {
        try {
          const r = await fetch(url);
          const size = (await r.arrayBuffer()).byteLength;
          return `${r.ok ? 'OK' : 'BLAD'} ${name}: ${r.status}, ${Math.round(size / 1024)} KB`;
        } catch (e) {
          return `BLAD ${name}: ${e.message}`;
        }
      }));
      return new Response(lines.join('\n'), { headers: { ...CORS, 'Content-Type': 'text/plain; charset=utf-8' } });
    }
    if (!FEEDS[path]) return new Response('Nie ma takiego adresu', { status: 404, headers: CORS });
    try {
      const r = await fetch(FEEDS[path], { cf: { cacheTtl: 15, cacheEverything: true } });
      return new Response(r.body, {
        status: r.status,
        headers: { ...CORS, 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream' }
      });
    } catch (e) {
      return new Response('Serwer ZTM nie odpowiada', { status: 502, headers: CORS });
    }
  }
};
