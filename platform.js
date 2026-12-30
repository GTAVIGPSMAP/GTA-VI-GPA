// Most do aplikacji Android (Capacitor). W przeglądarce wszystko jest puste i nic nie zmienia.
const native=()=>globalThis.Capacitor?.isNativePlatform?.()?globalThis.Capacitor.Plugins?.DriveService:null;
export const isNative=()=>!!native();
/** Prowadzenie trwa także przy zgaszonym ekranie: usługa pierwszoplanowa z powiadomieniem. */
export const driveStart=name=>native()?.start({title:'Prowadzę do: '+name}).catch(()=>{});
export const driveStop=()=>native()?.stop().catch(()=>{});
/** Google Play Billing przez natywną wtyczkę; null poza aplikacją. */
export function billingBridge(){
  const p=globalThis.Capacitor?.isNativePlatform?.()?globalThis.Capacitor.Plugins?.ProBilling:null;if(!p)return null;
  return {purchases:async()=>(await p.purchases()).items,offers:async ids=>(await p.offers({ids})).items,buy:async id=>{const r=await p.buy({id});if(r.cancelled)throw Object.assign(Error('anulowano'),{cancelled:true});return r}};
}
