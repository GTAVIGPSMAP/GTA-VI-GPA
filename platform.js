// Most do aplikacji Android (Capacitor). W przeglądarce wszystko jest puste i nic nie zmienia.
const native=()=>globalThis.Capacitor?.isNativePlatform?.()?globalThis.Capacitor.Plugins?.DriveService:null;
export const isNative=()=>!!native();
/** Prowadzenie trwa także przy zgaszonym ekranie: usługa pierwszoplanowa z powiadomieniem. */
export const driveStart=name=>native()?.start({title:'Prowadzę do: '+name}).catch(()=>{});
export const driveStop=()=>native()?.stop().catch(()=>{});
