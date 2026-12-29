// Flagi i parametry w jednym miejscu. Zmiana tutaj nie wymaga grzebania w mapbox.html.
export const CONFIG={
  trafficEnabled:false,      // ruch symulowany (beta): domyślnie wyłączony, włącznik w ustawieniach
  traffic:{max:8,routeGap:10},// routeGap: ile metrów od aktywnej trasy nie wolno jeździć
  streetLabelsIn3D:false,    // nazwy ulic na jezdni tylko w 2D; w 3D nazwa jest w HUD-ie
  camera:{
    fov3d:50,fov2d:36.87,pitch2d:56,zoom2d:17.3,
    blendRate:5,             // szybkość przejścia 2D↔3D (większe = szybciej)
    ahead:{car:16,bike:7,walk:7},
    top:{portrait:.2,wide:.3,flat:.16}
  },
  radar:{zoom:15.2,offsetTop:30},
  // kolory warstw małej mapy; tło ma przezroczystość, więc radar działa jak szkło
  radarTheme:{
    day:{land:'#f4f5f7',landOpacity:.8,road:'#ffffff',casing:'#aab1bc',water:'#b9d3e6',building:'#dfe2e7',park:'#d3e3cd',route:'#e0267f',routeCasing:'#ffffff'},
    night:{land:'#0f131a',landOpacity:.74,road:'#8b93a3',casing:'#05070a',water:'#1c2b40',building:'#1c212b',park:'#172320',route:'#ff4fa8',routeCasing:'#2a0b1b'}
  }
};
