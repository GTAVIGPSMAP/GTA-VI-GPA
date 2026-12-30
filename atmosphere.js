// Presety światła: poranek, południe, złota godzina, noc, tunel. base = paleta mapy (day/dusk/night).
const fog=(color,high,space,blend,near,far,stars=0)=>({color,'high-color':high,'space-color':space,'horizon-blend':blend,range:[near,far],'star-intensity':stars});
export const LIGHT={
  morning:{mist:.24,haze:[150,480,.86],tint:'#e9e4e6',crown:'#d6dcd6',wall:'#d0d7e2',wallSun:'#d8b48e',sun:0xffe2c4,sunI:1.9,sky:0xcfe0ff,ground:0x6b645c,hemiI:1.5,sheen:[.55,.62,.72,.08],vignette:.18,fog:fog('#dbe2ea','#8fb4dc','#7ea6d6',.2,1,13)},
  midday:{mist:.05,haze:[190,490,.74],tint:'#ffffff',crown:'#ffffff',wall:'#e0e5ec',wallSun:'#d8cdb8',sun:0xfff6e8,sunI:2.4,sky:0xe8f1ff,ground:0x77706a,hemiI:1.7,sheen:[.7,.76,.85,.05],vignette:.14,fog:fog('#cfdbe8','#6ea6df','#5c92d0',.14,1.6,16)},
  golden:{mist:.16,haze:[150,480,.84],tint:'#f2d2b4',crown:'#d9bd9a',wall:'#c4aaa0',wallSun:'#ff9f5e',sun:0xffb070,sunI:2.2,sky:0xffd2a6,ground:0x5a4a44,hemiI:1.25,sheen:[1,.66,.4,.13],vignette:.24,fog:fog('#e9b794','#b98aa0','#5d6aa0',.26,.9,12,.05)},
  night:{mist:.22,haze:[110,450,.9],tint:'#7f766b',crown:'#544d42',wall:'#6b6050',wallSun:'#151a26',sun:0x9fb4ff,sunI:.45,sky:0x4a5a90,ground:0x1a1a22,hemiI:.75,sheen:[.75,.62,.42,.1],vignette:.34,fog:fog('#1c2233','#141a30','#070a16',.22,.6,12,.22)},
  tunnel:{haze:[25,160,.95],tint:'#8a7560',crown:'#4a4438',wall:'#8a7560',wallSun:'#000000',sun:0xffb45a,sunI:.6,sky:0x8a6a3a,ground:0x1c140c,hemiI:.9,sheen:[1,.7,.35,.16],vignette:.55,fog:fog('#171310','#171310','#0b0907',.3,.3,3.5)}
};
/** elevation: wysokość słońca w stopniach, hour: godzina lokalna 0–24. */
export function lighting(elevation,hour,tunnel=false){
  const name=tunnel?'tunnel':elevation<=-6?'night':elevation>=15?'midday':hour<12?'morning':'golden';
  return {name,...LIGHT[name]};
}
