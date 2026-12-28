/* ==========================================================================
   El maniquí de la casa (three.js)
   Un busto antiguo de lino con manos y pies de madera. Cada prenda es la foto
   real recortada, montada sobre un cuerpo cerrado: el pantalón es un tubo por
   pierna y lo de arriba una sola piel, con la foto del frente y la de la espalda
   fundidas en los costados, para que no haya uniones. Con el maniquí quieto la
   imagen se afina sola: muchas tomas con la luz apenas movida, promediadas.
   ========================================================================== */
(function () {
  'use strict';
  var URL_THREE = 'https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.min.js';
  var T = null, cargaThree = null;
  function three() { return cargaThree || (cargaThree = import(URL_THREE).then(function (m) { T = m; return m; })); }

  // Proporciones por edad. Todos comparten la misma talla de torso en escena; cambia el largo de pierna y lo ancho.
  var CUERPOS = {
    caballero: { piso: 0, ancho: 1, pierna: 1.02, torso: .50, capa: .53, cintura: .40, largo: 1 },
    juvenil: { piso: .05, ancho: .96, pierna: .98, torso: .50, capa: .53, cintura: .39, largo: .94 },
    nino: { piso: .15, ancho: 1.02, pierna: .88, torso: .55, capa: .585, cintura: .42, largo: .9 },
    bebe: { piso: .38, ancho: 1.14, pierna: .65, torso: .60, capa: .64, cintura: .46, largo: .84 }
  };
  var LARGOS = { camisa: .77, guayabera: .77, polo: .72, playera: .71, sueter: .69, cardigan: .71, chaleco: .66, saco: .77, chamarra: .72, sudadera: .70, sobrecamisa: .77, mameluco: 1.05 };
  var CINTURA = 1.06, HOMBRO = 1.425;

  var suave = function (a, b, x) { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  // Los brazos no caen planos: van un poco hacia el frente. La misma curva mueve mangas, brazos y manos.
  function adelante(x, y) { var c = Math.max(0, HOMBRO - y); return suave(.2, .34, Math.abs(x)) * c * c * .3; }

  function imagen(src) {
    return new Promise(function (ok, mal) {
      var i = new Image(); if (/^https?:/.test(src)) i.crossOrigin = 'anonymous';
      i.onload = function () { ok(i); }; i.onerror = function () { mal(new Error('No se pudo cargar ' + src)); }; i.src = src;
    });
  }
  // La versión grande (hasta 1500 de alto) trae el tejido real; si el navegador no la abre se usa la normal
  var CHICO = Math.min(screen.width, screen.height) < 700 || navigator.deviceMemory < 4, ALTO = CHICO ? 1000 : 1500, BASE = 580;
  function fotoPrenda(src) { var g = /(^|\/)assets\/prendas\/.+\.webp$/.test(src) ? src.replace(/\.webp$/, '-g.avif') : ''; return g ? imagen(g).catch(function () { return imagen(src); }) : imagen(src); }
  function lienzo(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  /* ---------- Texturas del maniquí ---------- */
  function texLino() {
    var N = 512, c = lienzo(N, N), x = c.getContext('2d'), d = x.createImageData(N, N), i, u, v, n, gr = [], gc = [];
    for (i = 0; i < N / 4; i++) { gr.push((Math.random() - .5) * 20 + (Math.random() < .06 ? 14 : 0)); gc.push((Math.random() - .5) * 20 + (Math.random() < .06 ? 14 : 0)); }      // hilos de grueso disparejo, como el lino
    for (v = 0; v < N; v++) for (u = 0; u < N; u++) {
      var sobre = ((u >> 2) + (v >> 2)) % 2, lomo = Math.sin(((sobre ? v : u) % 4 + .5) / 4 * Math.PI);
      n = 176 + lomo * 34 + (sobre ? gr[v >> 2] : gc[u >> 2]) + (Math.random() - .5) * 12; i = (v * N + u) * 4;
      d.data[i] = n; d.data[i + 1] = n * .915; d.data[i + 2] = n * .765; d.data[i + 3] = 255;
    }
    x.putImageData(d, 0, 0); var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; t.repeat.set(.75, .75); return t;
  }
  function texMadera() {
    var c = lienzo(768, 1536), x = c.getContext('2d'), i, y; x.scale(3, 3); x.fillStyle = '#7b4a26'; x.fillRect(0, 0, 256, 512);
    for (i = 0; i < 620; i++) {
      var a = Math.random() * 256; x.strokeStyle = 'rgba(' + (Math.random() < .5 ? '48,24,10,' : '176,116,66,') + (.05 + Math.random() * .16) + ')'; x.lineWidth = .25 + Math.pow(Math.random(), 2) * 2.4; x.beginPath();
      for (y = 0; y <= 512; y += 32) x.lineTo(a + Math.sin(y * .012 + i) * 7 + Math.sin(y * .0245 + i * 3) * 3, y); x.stroke();
    }
    var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; return t;
  }

  /* ---------- Capas: lo que queda debajo de otra prenda no se dibuja ---------- */
  var MAX = 3, VACIA = null;
  function conCapas(mat, interior, relieve, trama, detras, liso) {
    if (!VACIA) { VACIA = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); VACIA.needsUpdate = true; }
    var u = { cN: { value: 0 }, cCaja: { value: [new T.Vector4(), new T.Vector4(), new T.Vector4()] }, cTorso: { value: new T.Vector4(-9, 9, -9, 0) }, cCuello: { value: new T.Vector4(0, 9, 9, -9) }, cTecho: { value: 9 }, tRel: { value: relieve || 0 }, tDetras: { value: detras || null }, tLiso: { value: liso || 0 }, cLibre: { value: new T.Vector2(0, 9) }, tTrama: { value: new T.Vector3().fromArray(trama || [0, 0, 0]) } };
    for (var i = 0; i < MAX; i++) u['cM' + i] = { value: VACIA };
    mat.userData.capas = u;
    mat.onBeforeCompile = function (s) {
      for (var k in u) s.uniforms[k] = u[k];
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;' + (detras ? 'attribute float lado;attribute vec3 canto;varying float vLado;varying vec3 vCanto;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo=(modelMatrix*vec4(position,1.)).xyz;' + (detras ? 'vLado=lado;vCanto=canto;' : ''));
      var q = ''; for (var j = 0; j < MAX; j++) q += 'if(cN>' + j + '){vec2 q=(vMundo.xy-cCaja[' + j + '].xy)/cCaja[' + j + '].zw;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec4 t=texture2D(cM' + j + ',q);if(!libre&&(t.g>.5||(vMundo.z<-.012&&t.r>.5)))discard;}}\n';
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + (detras ? 'varying float vLado;varying vec3 vCanto;uniform sampler2D tDetras;uniform float tLiso;\n' : '') + 'varying vec3 vMundo;uniform int cN;uniform vec2 cLibre;uniform vec4 cCaja[3];uniform vec4 cTorso;uniform vec4 cCuello;uniform float cTecho;uniform sampler2D cM0;uniform sampler2D cM1;uniform sampler2D cM2;')
        .replace('#include <map_fragment>', 'if(vMundo.y>cTecho||vMundo.y<cCuello.w)discard;\n' +
          // cTorso: costados y piso del torso (lo fajado o cubierto); si w=1 también se quitan las mangas. cCuello: bajo una prenda con mangas solo asoma el cuello
          'bool enT=vMundo.x>cTorso.x&&vMundo.x<cTorso.y;if(enT&&vMundo.y<cTorso.z)discard;if(!enT&&cTorso.w>.5)discard;if(abs(vMundo.x-cCuello.x)>cCuello.y&&vMundo.y>cCuello.z)discard;\n' + 'bool libre=abs(vMundo.x)<abs(cLibre.x)&&vMundo.y>cLibre.y;if(cLibre.x<0.)libre=!libre;\n' + q + '#include <map_fragment>' + (interior ? '\nif(!gl_FrontFacing)diffuseColor.rgb*=.6;' : ''));
      if (detras) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'float canto=(1.-min(1.,abs(vLado)))*tLiso;float wc=smoothstep(.25,.75,vCanto.z);diffuseColor*=mix(mix(texture2D(tDetras,vMapUv,canto),texture2D(tDetras,vCanto.xy,canto),wc),mix(texture2D(map,vMapUv,canto),texture2D(map,vCanto.xy,canto),wc),smoothstep(-.22,.22,vLado));').replace('#include <alphamap_fragment>', CORTE)
        .replace('#include <alphatest_fragment>', 'float orilla=clamp(fwidth(diffuseColor.a),.02,.3);diffuseColor.a=smoothstep(.5-orilla,.5+orilla,diffuseColor.a);if(diffuseColor.a<.01)discard;');
      if (relieve) s.fragmentShader = s.fragmentShader.replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + RELIEVE).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=relieveTela(normal);');
    };
    return mat;
  }
  // Lo único que se recorta es el escote (solo por delante) y las bocas de mangas y falda
  var CORTE = '#ifdef USE_ALPHAMAP\nvec4 al=texture2D(alphaMap,vAlphaMapUv);diffuseColor.a=vLado>=0.?al.g:al.r;\n#endif\n';
  function sombraDe(mat) {
    var d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, alphaMap: mat.alphaMap, alphaTest: .5, side: T.DoubleSide });
    d.onBeforeCompile = function (s) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lado;varying float vLado;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLado=lado;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLado;').replace('#include <alphamap_fragment>', CORTE); };
    return d;
  }
  // La foto misma dice dónde está el hilo y dónde el pliegue: de ahí sale un relieve que reacciona a la luz al girar.
  // Dos escalas: el tejido (un par de puntos de la foto) y los dobleces (una decena).
  // Encima va la trama del hilo (tTrama: clase, fuerza, caída), que solo aparece de cerca: 1 tafetán, 2 sarga.
  var RELIEVE = 'uniform float tRel;uniform vec3 tTrama;float azar(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}' +
    'float ruido(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(azar(i),azar(i+vec2(1.,0.)),f.x),mix(azar(i+vec2(0.,1.)),azar(i+vec2(1.,1.)),f.x),f.y);}' +
    'float hilo(vec2 p){if(tTrama.x<1.5){vec2 q=p/.0022;vec2 c=floor(q),f=fract(q)-.5;float s=mod(c.x+c.y,2.);return (s<.5?cos(f.x*3.14)*.7+.3*cos(f.y*3.14):cos(f.y*3.14)*.7+.3*cos(f.x*3.14))*(.8+.4*azar(s<.5?vec2(c.x,1.):vec2(2.,c.y)));}float d=(p.x+p.y*1.15)/.0026;return (.5+.5*sin(d*6.283))*(.75+.5*ruido(p/.0016));}' +
    'float caida(vec2 p){vec2 q=vec2(p.x*17.+p.y*2.2,p.y*3.4);return ruido(q)*.65+ruido(q*vec2(1.9,2.3)+7.)*.35;}float luz(vec2 u,float l){return sqrt(dot(mix(textureLod(tDetras,u,l),textureLod(map,u,l),smoothstep(-.22,.22,vLado)).rgb,vec3(.3,.5,.2))+.002);}\n' +
    'vec3 relieveTela(vec3 n){vec2 t=1./vec2(textureSize(map,0)),f=fwidth(vMapUv),e=max(t*1.1,f*.75);float l=max(0.,log2(max(f.x/t.x,f.y/t.y)));' +
    'vec2 a=vec2(luz(vMapUv+vec2(e.x,0.),l)-luz(vMapUv-vec2(e.x,0.),l),luz(vMapUv+vec2(0.,e.y),l)-luz(vMapUv-vec2(0.,e.y),l));' +
    'vec2 g=t*9.;float m=max(3.,l);vec2 b=vec2(luz(vMapUv+vec2(g.x,0.),m)-luz(vMapUv-vec2(g.x,0.),m),luz(vMapUv+vec2(0.,g.y),m)-luz(vMapUv-vec2(0.,g.y),m));' +
    'vec2 h=clamp(a*2.6,-.42,.42)+clamp(b*1.5,-.3,.3);vec3 x=(viewMatrix*vec4(1.,0.,0.,0.)).xyz,y=(viewMatrix*vec4(0.,1.,0.,0.)).xyz,d=x*h.x+y*h.y;'+
    'd*=tRel*(.2+.8*min(1.,abs(vLado)));if(tTrama.y>0.){vec2 p=vMundo.xy;float w=max(fwidth(p.x),fwidth(p.y)),k=tTrama.y*(1.-smoothstep(.0005,.0013,w)),s=.0004;if(k>0.)d+=(x*(hilo(p+vec2(s,0.))-hilo(p-vec2(s,0.)))+y*(hilo(p+vec2(0.,s))-hilo(p-vec2(0.,s))))*k;}' +
    'if(tTrama.z>0.){vec2 p=vMundo.xy+vec2(vMundo.z>0.?0.:3.,0.);float s=.004;d+=(x*(caida(p+vec2(s,0.))-caida(p-vec2(s,0.)))+y*(caida(p+vec2(0.,s))-caida(p-vec2(0.,s))))*tTrama.z;}d-=n*dot(d,n);return normalize(n-d);}\n';
  function ponerCapas(mat, capas, op) {
    var u = mat.userData.capas; op = op || {}; u.cN.value = Math.min(MAX, capas.length);
    capas.slice(0, MAX).forEach(function (c, i) { u['cM' + i].value = c.mascara; u.cCaja.value[i].set(c.x, c.y, c.w, c.h); });
    u.cTorso.value.set.apply(u.cTorso.value, op.torso || [-9, 9, -9, 0]); u.cCuello.value.set.apply(u.cCuello.value, (op.cuello || [0, 9, 9]).concat(op.suelo === undefined ? -9 : op.suelo)); u.cTecho.value = op.techo === undefined ? 9 : op.techo; u.cLibre.value.set(op.libre ? op.libre[0] : 0, op.libre ? op.libre[1] : 9);
  }

  /* ---------- De la foto al volumen ---------- */
  function extremos(px, w, h) {               // primer y último punto de cada renglón
    var L = new Float32Array(h).fill(-1), R = new Float32Array(h).fill(-1), x, y;
    for (y = 0; y < h; y++) { for (x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 127) { L[y] = x; break; } for (x = w - 1; x >= 0; x--) if (px[(y * w + x) * 4 + 3] > 127) { R[y] = x + 1; break; } }
    return [suavizar(L), suavizar(R)];
  }
  function suavizar(a) {
    var n = a.length, b = new Float32Array(n), i, k, v;
    for (i = 0; i < n; i++) { v = []; for (k = -4; k <= 4; k++) if (a[i + k] >= 0) v.push(a[i + k]); v.sort(function (p, q) { return p - q; }); b[i] = v.length ? v[v.length >> 1] : -1; } return b;
  }
  function extender(c) {                      // pinta alrededor del recorte con su mismo color, para que la orilla no salga blanca
    var o = lienzo(c.width, c.height), x = o.getContext('2d'), ant = c, q; x.drawImage(c, 0, 0); x.globalCompositeOperation = 'destination-over'; x.imageSmoothingQuality = 'high';
    for (q = 2; q <= 64; q *= 2) { var t = lienzo(Math.max(1, Math.round(c.width / q)), Math.max(1, Math.round(c.height / q))), y = t.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(ant, 0, 0, t.width, t.height); ant = t; for (var k = 0; k < 4; k++) x.drawImage(t, 0, 0, c.width, c.height); }
    return o;
  }
  function limpiarOrilla(c) {                  // quita el filo claro que deja el fondo de la foto
    var w = c.width, h = c.height, b = lienzo(w, h), x = b.getContext('2d', { willReadFrequently: true }); x.filter = 'blur(2px)'; x.drawImage(c, 0, 0); var a = x.getImageData(0, 0, w, h).data, y = c.getContext('2d'), d = y.getImageData(0, 0, w, h), i;
    for (i = 3; i < a.length; i += 4) if (a[i] < 236) d.data[i] = 0; y.putImageData(d, 0, 0); return c;
  }
  // Rojo: silueta completa (tapa por detrás). Verde: silueta con el cuello abierto (tapa por delante).
  function dosMascaras(a, b, w, h) {
    var o = lienzo(w, h), x = o.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'lighter';
    [[a, '#f00'], [b, '#0f0']].forEach(function (q) { var t = lienzo(w, h), y = t.getContext('2d'); y.drawImage(q[0], 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = q[1]; y.fillRect(0, 0, w, h); x.drawImage(t, 0, 0); }); return o;
  }
  // Fuera de la silueta no se recorta nada (la malla ya termina ahí); solo en las bocas y en el escote
  function bocas(r, w, h) {
    var v = r.vol, t = lienzo(v.C, v.R), x = t.getContext('2d'), d = x.createImageData(v.C, v.R), i, j, a, b, q; for (j = 0; j < v.R; j++) for (i = 0; i < v.C; i++) { q = 0; for (b = -2; b < 3; b++) for (a = -2; a < 3; a++) if (v.boca[(j + v.P + b) * v.W + i + v.P + a]) q = 1; a = (j * v.C + i) * 4; d.data[a] = d.data[a + 1] = d.data[a + 2] = q ? 0 : 255; d.data[a + 3] = q ? 0 : 255; } x.putImageData(d, 0, 0);
    var capa = function (img) { var o = lienzo(w, h), y = o.getContext('2d'); if (img === r.abre && r.abierto) { y.drawImage(relleno, 0, 0); y.globalCompositeOperation = 'destination-out'; var c = lienzo(w, h), z = c.getContext('2d'); z.drawImage(r.solida, 0, 0); z.globalCompositeOperation = 'destination-out'; z.drawImage(r.abre, 0, 0); y.filter = 'blur(1px)'; y.drawImage(c, 0, 0); y.drawImage(c, 0, 0); return o; } y.drawImage(relleno, 0, 0); return o; };
    var relleno = lienzo(w, h), xr = relleno.getContext('2d'); xr.imageSmoothingEnabled = false; xr.drawImage(t, 0, 0, w, h); xr.drawImage(r.solida, 0, 0); return dosMascaras(capa(r.solida), capa(r.abre), w, h);
  }
  function trazoEscote(x, w, h, m, e, holgura) {
    var cx = (m.cuello[0] + m.cuello[1]) / 2 * w, hw = e[0] * w * holgura, d = e[1] * h * holgura, i, t; x.beginPath(); x.moveTo(cx - hw, -4);
    for (i = 0; i <= 24; i++) { t = i / 24; x.lineTo(cx - hw * (1 - Math.pow(t, e[2])), d * t); } for (i = 24; i >= 0; i--) { t = i / 24; x.lineTo(cx + hw * (1 - Math.pow(t, e[2])), d * t); } x.lineTo(cx + hw, -4); x.closePath();
  }

  function volumen(px, w, h, m, zona, tipo) {
    var R = 168, C = Math.max(20, Math.round(R * w / h)), P = 20, W = C + 2 * P, H = R + 2 * P, N = W * H, d = new Uint8Array(N), x, y, k, i, j;
    var cob = new Float32Array(N), sw = w / C, sh = h / R, u, z0;
    for (y = 0; y < R; y++) for (x = 0; x < C; x++) { z0 = 0; for (j = 0; j < 3; j++) for (i = 0; i < 3; i++) { u = Math.floor((y + (j + .5) / 3) * sh) * w + Math.floor((x + (i + .5) / 3) * sw); if (px[u * 4 + 3] > 127) z0++; } cob[(y + P) * W + x + P] = z0 / 9; if (z0 > 4) d[(y + P) * W + x + P] = 1; }
    var o = d.slice(), arriba = function (cx) { for (var q = P; q < R + P; q++) if (o[q * W + cx + P]) return q; return -1; }, abajo = function (cx) { for (var q = R + P - 1; q >= P; q--) if (o[q * W + cx + P]) return q; return -1; };
    // bocas abiertas (cuello, puños, bastilla): se prolongan para que queden redondas y no cerradas
    var x0 = Math.round(m.x0 * C), x1 = Math.round(m.x1 * C);
    if (zona === 'piernas') { for (x = 0; x < C; x++) { i = arriba(x); if (i >= 0 && i < P + R * .1) for (y = 0; y < i; y++) d[y * W + x + P] = 1; i = abajo(x); if (i > P + R * .945) for (y = i; y < H; y++) d[y * W + x + P] = 1; } }
    else {
      var pc = abajo(Math.round((x0 + x1) / 2)), ho = Math.round(C * .05); for (x = Math.max(0, x0 - ho); x < Math.min(C, x1 + ho); x++) { i = abajo(x); if (i > P + R * .7 && (x >= x0 + 2 && x < x1 - 2 || i > pc - R * .035)) for (y = i; y < H; y++) d[y * W + x + P] = 1; }
      if (m.cuello) for (x = Math.floor(m.cuello[0] * C); x <= m.cuello[1] * C; x++) { i = arriba(x); if (i >= 0 && i < P + R * .3) for (y = 0; y < i; y++) d[y * W + x + P] = 1; }
      // qué tanto se abre la manga hacia fuera antes del puño
      var filo = function (y, l) { y = Math.round(y); for (var a = 0; a < C; a++) if (o[y * W + P + (l ? C - 1 - a : a)]) return l ? C - 1 - a : a; return -1; }, inclina = function (cy, l) { var a = filo(cy - R * .06, l), b = filo(cy - R * .26, l), q = a < 0 || b < 0 ? 0 : (a - b) / (R * .2); return Math.abs(q) < .14 ? 0 : Math.max(-.6, Math.min(.6, q)); };
      if (m.punos && tipo !== 'chaleco') m.punos.forEach(function (p, l) {
        var cx = p[0] * C + P, cy = p[1] * R + P, hx = (l ? .8 : .2) * C + P, hy = .12 * R + P, dx = m.pegada ? inclina(cy, l) * (cy - hy) : cx - hx, dy = cy - hy, n = Math.hypot(dx, dy) || 1, r = Math.max(4, p[2] * C * .72), q = []; dx /= n; dy /= n;
        for (y = Math.max(0, Math.floor(cy - r)); y < Math.min(H, cy + r); y++) for (x = Math.max(0, Math.floor(cx - r)); x < Math.min(W, cx + r); x++) if (o[y * W + x] && cob[y * W + x] > .5 && (x - cx) * dx + (y - cy) * dy > -3.2) q.push([x, y, cob[y * W + x]]);
        for (k = 1; k < P; k++) q.forEach(function (v) { var a = Math.round(v[0] + dx * k), b = Math.round(v[1] + dy * k); if (a > 0 && a < W && b > 0 && b < H) { d[b * W + a] = 1; if (!o[b * W + a]) cob[b * W + a] = Math.max(cob[b * W + a], v[2]); } });
      });
    }
    // Mangas pegadas al cuerpo en la foto: se marca el pliegue entre manga y torso para que cada una tenga su propio volumen
    var pliegue = new Float32Array(N).fill(1), raya = {};
    // hueco que sí se ve en la foto entre la manga y el cuerpo (a la mitad), en ese renglón y de ese lado
    var hueco = function (y, l) { if (y < 0 || y >= R) return null; var ts = tramos(px, w, Math.min(h - 1, Math.round((y + .5) * sh))), c = (m.x0 + m.x1) / 2 * w, n = ts.findIndex(function (t) { return t[0] <= c && t[1] >= c; }), v = ts[n + (l ? 1 : -1)]; return n < 0 || !v ? null : (l ? (ts[n][1] + v[0]) / 2 : (ts[n][0] + v[1]) / 2) / sw; };
    var poner = function (y, l, v) { (raya[y] = raya[y] || [-99, C + 99])[l] = v; };
    if (zona !== 'piernas' && m.pegada) [m.x0, m.x1].forEach(function (q, l) {
      // el pliegue se busca en la foto (la línea más oscura entre manga y cuerpo); si no se distingue, se sigue la curva normal de una manga
      var yf = Math.min(R - 1, Math.round((m.pegada + .02) * R)), sale = m.sale ? m.sale[l] : q, y9;
      for (y9 = Math.round((m.pegada - .14) * R); y9 < R * .96; y9++) if (hueco(y9, l) !== null && hueco(y9 + 1, l) !== null && hueco(y9 + 2, l) !== null) { yf = y9; sale = hueco(y9 + 1, l) / C; break; }
      if (y9 < R * .96) for (var falta = 0, ult = sale * C; y9 < R && falta < 3; y9++) { var hu = hueco(y9, l); if (hu === null) { falta++; continue; } ult += (hu - ult) * .5; for (; falta >= 0; falta--) { poner(y9 - falta, l, ult); d[(y9 - falta + P) * W + Math.round(ult + P - .5)] = 0; } falta = 0; }
      var ya = Math.round(R * .3), n = yf - ya, A = 13, F = [], G = [], luzC = function (cx, cy) { var a = Math.min(w - 1, Math.max(0, Math.round((cx + .5) * sw))), b = Math.min(h - 1, Math.max(0, Math.round((cy + .5) * sh))), k = (b * w + a) * 4; return px[k + 3] > 127 ? px[k] * .3 + px[k + 1] * .5 + px[k + 2] * .2 : 0; };
      var curva = function (y) { var t = (yf - y) / n; return (q + (sale - q) * (1 - suave(0, .4, t))) * C + (l ? -1 : 1) * t * t * C * .045; }, fila, j, i, e;
      for (y = yf - 1; y >= ya; y--) { var base = curva(y), f0 = [], g0 = [], pr = F[F.length - 1]; for (j = 0; j < A; j++) { var X = base + (j - 6) * .5, c = luzC(X, y) * 2 - luzC(X - 3, y) - luzC(X + 3, y), co = Math.max(-60, Math.min(60, c)) * .05 + Math.abs(j - 6) * .12 + (y > yf - 4 ? Math.abs(j - 6) * 2 : 0), mj = 0, mv = pr ? 1e9 : 0; if (pr) for (i = Math.max(0, j - 1); i <= Math.min(A - 1, j + 1); i++) { e = pr[i] + Math.abs(i - j) * .5; if (e < mv) { mv = e; mj = i; } } f0.push(mv + co); g0.push(mj); } F.push(f0); G.push(g0); }
      var ruta = [], u0 = F[n - 1]; j = u0.indexOf(Math.min.apply(null, u0)); for (i = n - 1; i >= 0; i--) { ruta[i] = curva(yf - 1 - i) + (j - 6) * .5; j = G[i][j]; }
      for (i = 0; i < n; i++) { var s0 = 0, s1 = 0; for (j = -6; j < 7; j++) if (ruta[i + j] !== undefined) { e = 7 - Math.abs(j); s0 += e * ruta[i + j]; s1 += e; } var cx = s0 / s1 + P, t = i / n, k = suave(0, .6, 1 - t); y = yf - 1 - i;
        for (x = Math.floor(cx - 7); x < cx + 8; x++) pliegue[(y + P) * W + x] = Math.min(pliegue[(y + P) * W + x], 1 - .9 * k * Math.exp(-Math.pow((x + .5 - cx) / 2.4, 2))); if (t < .86) { d[(y + P) * W + Math.round(cx - .5)] = 0; poner(y, l, cx - P); } }
    });
    // debajo del puño: el faldón no se pega con lo que se prolongó de la manga
    if (zona !== 'piernas' && m.pegada) [0, 1].forEach(function (l) { for (y = Math.round(m.pegada * R); y < R; y++) { var v0 = raya[y] && raya[y][l]; if (v0 && v0 > -90 && v0 < C + 90) continue; var c = Math.round((x0 + x1) / 2), b = (y + P) * W + P; if (!o[b + c]) continue; while (c >= 0 && c < C && o[b + c]) c += l ? 1 : -1; if (d[b + c] && (l ? c > x1 - 4 : c < x0 + 3) && (y > R - 4 || o[b + 3 * W + Math.round((x0 + x1) / 2)] && o[b + 3 * W + (l ? c - 3 : c + 3)])) { poner(y, l, l ? c + .3 : c + .7); d[b + c] = 0; } } });
    // Tela inflada: se resuelve una membrana sobre la silueta; en un tubo de radio a da justo a² - x²
    var f = new Float32Array(N), v, om = 1.945, it;
    for (it = 0; it < 260; it++) for (y = 0; y < H; y++) for (i = y * W + 1, x = 1; x < W - 1; x++, i++) if (d[i]) { v = ((y ? f[i - W] : f[i + W]) + (y < H - 1 ? f[i + W] : f[i - W]) + f[i - 1] + f[i + 1] + 1) / 4; f[i] += om * (v - f[i]); }
    var borrar = function (S, veces) { var Q = new Float32Array(N), n; for (n = 0; n < veces; n++) { for (y = 0; y < H; y++) for (x = 0; x < W; x++) { v = 0; for (j = -1; j < 2; j++) for (i = -1; i < 2; i++) v += S[Math.min(H - 1, Math.max(0, y + j)) * W + Math.min(W - 1, Math.max(0, x + i))] * (i ? 1 : 2) * (j ? 1 : 2); Q[y * W + x] = v / 16; } var z = S; S = Q; Q = z; } return S; };
    for (i = 0; i < N; i++) { f[i] *= 2 * pliegue[i]; }
    var ext = function (q) { return q >= 0 && q < N && d[q] && !o[q]; };       // junto a una boca abierta la tela no cierra: ahí termina en bastilla
    // en la boca la silueta sigue derecha: cada renglón añadido copia la cobertura del vecino, así los costados cierran hasta la mera bastilla
    for (i = W; i < N; i++) if (d[i] && (!o[i] || ext(i + W)) && d[i - W]) cob[i] = Math.max(cob[i], cob[i - W]);
    for (i = N - W - 1; i >= 0; i--) if (d[i] && (!o[i] || ext(i - W)) && d[i + W]) cob[i] = Math.max(cob[i], cob[i + W]);
    var S = borrar(f, 5), D = borrar(cob, 2);      // la orilla cierra justo donde termina la tela
    for (i = 0; i < N; i++) S[i] *= Math.min(1, Math.max(0, (D[i] - .45) * 5));   // las dos caras se juntan antes de la orilla, como una costura
    // lo que queda más allá de una boca: ahí sí manda el recorte de la foto
    var boca = new Uint8Array(N); for (i = 0; i < N; i++) if (ext(i)) boca[i] = 1;
    return { S: S, D: D, W: W, H: H, P: P, C: C, R: R, boca: boca, raya: raya, tela: o, pegada: !!m.pegada && zona !== 'piernas' };
  }

  // Reparte la foto alrededor del cuerpo: al centro casi a su tamaño y en el costado sin barrerse
  var VUELTA = (function () { var t = [], i, k = 0, q; for (i = 0; i <= 200; i++) { q = i / 200; while (.62 * Math.sin(k) + .38 * k * 2 / Math.PI < q && k < Math.PI / 2) k += .0005; t.push(Math.sin(k)); } t[200] = 1; return t; })();
  function vuelta(s) { var q = Math.min(1, Math.max(0, s)) * 200, i = Math.min(199, Math.floor(q)); return VUELTA[i] + (VUELTA[i + 1] - VUELTA[i]) * (q - i); }
  function normales(ge, pares) {                // luz continua también donde la malla se cierra sobre sí misma
    ge.computeVertexNormals(); var n = ge.attributes.normal.array;
    pares.forEach(function (q) { var a = q[0] * 3, b = q[1] * 3, x = n[a] + n[b], y = n[a + 1] + n[b + 1], z = n[a + 2] + n[b + 2], m = Math.hypot(x, y, z) || 1; n[a] = n[b] = x / m; n[a + 1] = n[b + 1] = y / m; n[a + 2] = n[b + 2] = z / m; }); return ge;
  }
  function armarMalla(pos, uv, lado, co, ix, pares, can) {
    var ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); ge.setAttribute('lado', new T.Float32BufferAttribute(lado, 1)); ge.setAttribute('color', new T.Float32BufferAttribute(co, 3)); ge.setAttribute('canto', new T.Float32BufferAttribute(can || new Float32Array(pos.length), 3)); ge.setIndex(ix); return normales(ge, pares || []);
  }
  // Prenda de arriba: frente y espalda comparten los puntos de la orilla, así que es una sola piel cerrada
  function geometria(vol, caja, op) {
    var C = vol.C, R = vol.R, W = vol.W, H = vol.H, P = vol.P, S = vol.S, D = vol.D, esc = caja.h / R, pos = [], uv = [], co = [], la = [], ix = [], x, y, nx = C + 5, ny = R + 5, can = [], red = [], M = 2, cual = new Int32Array(nx * ny * 2).fill(-1), corte = new Map(), dv = new Float32Array(nx * ny);
    var h = function (a, b) { return S[Math.min(H - 1, Math.max(0, b)) * W + Math.min(W - 1, Math.max(0, a))]; }, hd = function (a, b) { return D[Math.min(H - 1, Math.max(0, b)) * W + Math.min(W - 1, Math.max(0, a))]; };
    for (y = 0; y < ny; y++) for (x = 0; x < nx; x++) { var a0 = x - M + P, b0 = y - M + P; dv[y * nx + x] = (hd(a0, b0) + hd(a0 - 1, b0) + hd(a0, b0 - 1) + hd(a0 - 1, b0 - 1)) / 4 - .5; var ry = vol.raya[y - M]; if (ry) dv[y * nx + x] = Math.min(dv[y * nx + x], (Math.abs(x - M - ry[0]) - .5) * .5, (Math.abs(x - M - ry[1]) - .5) * .5); }      // manga y cuerpo son piezas aparte
    var dist = new Float32Array(nx * ny); for (y = 0; y < ny; y++) for (x = 0; x < nx; x++) {
      var c0 = y * nx + x, v0 = dv[c0], hz = 9, vt = 9, ve = function (q, lim) { return lim && dv[q] <= 0 ? v0 / (v0 - dv[q]) : 9; }; if (v0 <= 0) continue; hz = Math.min(ve(c0 - 1, x > 0), ve(c0 + 1, x < nx - 1)); vt = Math.min(ve(c0 - nx, y > 0), ve(c0 + nx, y < ny - 1)); dist[c0] = hz < 9 && vt < 9 ? hz * vt / Math.hypot(hz, vt) : hz < 9 || vt < 9 ? Math.min(hz, vt) : 99; }
    for (y = 1; y < ny - 1; y++) for (x = 1; x < nx - 1; x++) { var o0 = y * nx + x; dist[o0] = Math.min(dist[o0], dist[o0 - 1] + 1, dist[o0 - nx] + 1, dist[o0 - nx - 1] + 1.41, dist[o0 - nx + 1] + 1.41); } for (y = ny - 2; y > 0; y--) for (x = nx - 2; x > 0; x--) { var o1 = y * nx + x; dist[o1] = Math.min(dist[o1], dist[o1 + 1] + 1, dist[o1 + nx] + 1, dist[o1 + nx + 1] + 1.41, dist[o1 + nx - 1] + 1.41); }
    // cada renglón: hasta dónde llega el cuerpo a la izquierda y a la derecha; más allá es manga
    var limite = [], bajo = [null, null], sube = [0, 0], filas = Object.keys(vol.raya).map(Number).sort(function (a, b) { return a - b; });
    if (filas.length) for (y = filas[0]; y < ny; y++) limite[y] = [0, 1].map(function (l) {
      var r = vol.raya[y], v = r ? r[l] : null, lejos = v === null || v < -90 || v > C + 90; if (!lejos) { if (bajo[l] === null) sube[l] = y; bajo[l] = v; return v; } if (bajo[l] === null) return l ? C + 99 : -99;
      var c = Math.round(C / 2), k = (y + P) * W + P, s = l ? 1 : -1; if (y >= R || !D[k + c] || vol.boca[k + c]) return bajo[l]; while (c > -2 && c < C + 2 && D[k + c] > .5 && !vol.boca[k + c]) c += s; return l ? Math.max(bajo[l], c + 1) : Math.min(bajo[l], c - 1);      // bajo el puño: el faldón entero es cuerpo
    });
    function punto(X, Y, z, u, v, l, uc, vc, wc, pz) {
      var li = limite[Math.round((caja.y + caja.h - Y) / caja.h * R)], gx = (X - caja.x) / caja.w * C, ini = li ? suave(0, 16, Math.round((caja.y + caja.h - Y) / caja.h * R) - sube[gx < C / 2 ? 0 : 1]) : 0, cer = li ? Math.min(Math.abs(gx - li[0]), Math.abs(gx - li[1])) : 99;      // en el pliegue entra menos luz
      if (pz === 1 && li && !vol.raya[Math.round((caja.y + caja.h - Y) / caja.h * R)]) { var sL = gx < C / 2 ? 0 : 1, fu = sL ? gx - bajo[1] : bajo[0] - gx; if (bajo[sL] !== null && fu > 0) X += (sL ? -1 : 1) * fu * .8 / C * caja.w; }      // el faldón no se abre como olán
      if (op.deforma) { var q = op.deforma(X, Y, z, pz); X = q[0]; z = q[1]; if (q.length > 2) Y = q[2]; }
      pos.push(X, Y, z + (op.brazo ? op.brazo(X, Y, pz, ini) : 0)); uv.push(u, v); la.push(l); can.push(uc, vc, wc); var ao = (.74 + .26 * suave(0, .05, Math.abs(z))) * (1 - .45 * Math.exp(-cer * cer / 7)); co.push(ao, ao, ao); return pos.length / 3 - 1;
    }
    function nodo(i, j, l) {
      var k = (j * nx + i) * 2 + (l > 0 ? 0 : 1); if (cual[k] >= 0) return cual[k];
      var a = i - M + P, b = j - M + P, c = (h(a, b) + h(a - 1, b) + h(a, b - 1) + h(a - 1, b - 1)) / 4, gx = (h(a, b) + h(a, b - 1) - h(a - 1, b) - h(a - 1, b - 1)) / 2, gy = (h(a, b) + h(a - 1, b) - h(a, b - 1) - h(a - 1, b - 1)) / 2, g = Math.hypot(gx, gy) / 2, rad = Math.sqrt(c + g * g) || 1e-6, s = Math.min(1, g / rad);
      var am = rad * esc, xr = vuelta(s), z = c > 0 ? am / Math.sqrt(1 + Math.pow(am / .165, 2)) * Math.sqrt(Math.max(0, 1 - xr * xr)) : 0, ab = c > 0 && g > 1e-5 ? Math.min(rad * (xr - s), Math.max(0, dist[j * nx + i] * .82 - .2)) / (2 * g) : 0;     // la tela se reparte sobre el volumen: así el estampado no se estira en los costados
      z = Math.max(z + op.holgura * Math.min(1, z / .02), .0035 * suave(0, .3, dv[j * nx + i])); if (l < 0) z *= .93;
      var aa = Math.max(1e-4, am), bb = aa / Math.sqrt(1 + Math.pow(aa / .165, 2)), lp = limite[j - M], dR = lp ? Math.abs(i - M - lp[0]) < Math.abs(i - M - lp[1]) ? i - M - lp[0] : i - M - lp[1] : 99, pega = vol.raya[j - M] && dR ? suave(3.1, 1, Math.abs(dR)) : 0, sR = dR < 0 ? -1 : 1, ux = g > 1e-5 ? -gx / (2 * g) : 0, uy = g > 1e-5 ? gy / (2 * g) : 0, xR = pega ? Math.max(xr, Math.min(.97, pega)) : 0, nr = pega ? [-sR * xR / aa, 0, l * Math.sqrt(1 - xR * xR) / bb] : [ux * xr / aa, uy * xr / aa, l * Math.sqrt(Math.max(0, 1 - xr * xr)) / bb]; red.push(nr[0], nr[1], nr[2], Math.max(pega, suave(.35, .7, s)));
      var X = i - M, Y = j - M, mu = g > 1e-5 ? METE * suave(.45, 1, s) / (2 * g) : 0, dn = g > 1e-5 ? (METE + z / esc - Math.max(0, rad - g)) / (2 * g) : 0; return cual[k] = punto(caja.x + (X - gx * ab) / C * caja.w, caja.y + caja.h - (Y - gy * ab) / R * caja.h, l * z, (X + mu * gx) / C, 1 - (Y + mu * gy) / R, l * (1 - suave(.66, 1, s)), pega ? (X - dR + sR * (METE + z / esc)) / C : (X + dn * gx) / C, 1 - (pega ? Y : Y + dn * gy) / R, Math.max(pega, suave(.58, .9, s)), pieza(j * nx + i));
    }
    var METE = 2.4;                             // en la orilla se toma la tela de un poco más adentro: la mera orilla de la foto trae sombra y fondo
    function haciaDentro(p, q) { var a = Math.min(p, q), gx = 0, gy = 0, i, j; for (j = -2; j < 4; j++) for (i = -2; i < 4; i++) { var k = a + j * nx + i; if (k >= 0 && k < dv.length) { gx += (i - .5) * dv[k]; gy += (j - .5) * dv[k]; } } var m = Math.hypot(gx, gy) || 1; return [gx / m, gy / m]; }
    function cruce(p, q) {                      // punto exacto de la orilla entre un nodo de dentro y uno de fuera
      var otra = dv[q] > 0, k = otra ? -(p * nx * ny + q) : Math.min(p, q) * nx * ny + Math.max(p, q); if (corte.has(k)) return corte.get(k); var t = otra ? .5 : dv[p] / (dv[p] - dv[q]), X = (p % nx) + ((q % nx) - (p % nx)) * t - M, Y = (p / nx | 0) + ((q / nx | 0) - (p / nx | 0)) * t - M, n = haciaDentro(p, q), X9 = X, ra = vol.raya[Math.round(Y)] || vol.raya[Math.round(Y) + 1] || vol.raya[Math.round(Y) - 1]; if (ra) ra.forEach(function (r) { var iz = (p % nx) - M < r; if (Math.abs(X - r) < .8) X9 = r + (iz ? -.06 : .06); if (Math.abs(X - r) < 2.5) n = [iz ? -1 : 1, 0]; }); red.push(-n[0], n[1], 0, 1); var i = punto(caja.x + X9 / C * caja.w, caja.y + caja.h - Y / R * caja.h, 0, (X + n[0] * METE) / C, 1 - (Y + n[1] * METE) / R, 0, (X + n[0] * METE) / C, 1 - (Y + n[1] * METE) / R, 1, pieza(p)); corte.set(k, i); return i;
    }
    function lado(a, b) { var r = limite[b]; return !r ? 1 : a + .5 < r[0] ? 0 : a + .5 > r[1] ? 2 : 1; }
    // de lo prolongado en las bocas solo hacen falta unos renglones: lo demás no se arma, para que no queden pedacitos sueltos
    function suelta(a, b) { var s = lado(a, b), i, j; for (j = -3; j < 4; j++) for (i = -1; i < 2; i++) { var p = a + i + P, q = b + j + P; if (p >= 0 && q >= 0 && p < W && q < H && vol.tela[q * W + p] && lado(a + i, b + j) === s) return false; } return true; }
    function pieza(k) { var r = limite[(k / nx | 0) - M], X = k % nx - M; return !r || r[X < C / 2 ? 0 : 1] < -90 || r[X < C / 2 ? 0 : 1] > C + 90 ? -1 : X < r[0] ? 0 : X > r[1] ? 2 : 1; }      // manga izquierda, cuerpo o manga derecha
    for (y = 0; y < ny - 1; y++) for (x = 0; x < nx - 1; x++) {
      if (!op.usa(x - M, y - M) || vol.pegada && suelta(x - M, y - M)) continue; var e = [y * nx + x, (y + 1) * nx + x, (y + 1) * nx + x + 1, y * nx + x + 1], den0 = e.map(function (k) { return dv[k] > 0; }), n = den0[0] + den0[1] + den0[2] + den0[3]; if (!n) continue;
      var de = e.map(pieza), hay = [0, 1, 2].filter(function (s) { return de.some(function (d, k) { return den0[k] && d === s; }); }); if (!hay.length) hay = [-1];
      hay.forEach(function (s) { var den = hay.length < 2 ? den0 : den0.map(function (d, k) { return d && (de[k] === s || de[k] < 0); });
      [1, -1].forEach(function (l) {
        var pol = [], k; for (k = 0; k < 4; k++) { var p = e[k], q = e[(k + 1) % 4]; if (den[k]) pol.push(nodo(p % nx, p / nx | 0, l)); if (den[k] !== den[(k + 1) % 4]) pol.push(den[k] ? cruce(p, q) : cruce(q, p)); }
        for (k = 1; k < pol.length - 1; k++) if (l > 0) ix.push(pol[0], pol[k], pol[k + 1]); else ix.push(pol[0], pol[k + 1], pol[k]);
      }); });
    }
    // la orilla sale en escalones por la cuadrícula: se alisa sin encoger la prenda
    for (var it = 0; it < 8; it++) {
      var su = new Float32Array(pos.length), cu9 = new Uint16Array(pos.length / 3), fz = it % 2 ? -.53 : .5; for (x = 0; x < ix.length; x += 3) for (y = 0; y < 3; y++) { var va = ix[x + y], vb = ix[x + (y + 1) % 3]; for (var e9 = 0; e9 < 3; e9++) { su[va * 3 + e9] += pos[vb * 3 + e9]; su[vb * 3 + e9] += pos[va * 3 + e9]; } cu9[va]++; cu9[vb]++; }
      for (x = 0; x < cu9.length; x++) { var wz = red[x * 4 + 3] * fz; if (!wz || !cu9[x]) continue; for (y = 0; y < 3; y++) pos[x * 3 + y] += (su[x * 3 + y] / cu9[x] - pos[x * 3 + y]) * wz; }
    }
    var ge = armarMalla(pos, uv, la, co, ix, null, can), no = ge.attributes.normal, q, w9, m9, a9, b9, c9;
    for (q = 0; q < no.count; q++) { w9 = red[q * 4 + 3]; if (!w9) continue; m9 = Math.hypot(red[q * 4], red[q * 4 + 1], red[q * 4 + 2]) || 1; a9 = no.getX(q) * (1 - w9) + red[q * 4] / m9 * w9; b9 = no.getY(q) * (1 - w9) + red[q * 4 + 1] / m9 * w9; c9 = no.getZ(q) * (1 - w9) + red[q * 4 + 2] / m9 * w9; m9 = Math.hypot(a9, b9, c9) || 1; no.setXYZ(q, a9 / m9, b9 / m9, c9 / m9); }
    if (op.fajada) for (q = 0; q < no.count; q++) { a9 = no.getX(q); c9 = no.getZ(q); b9 = no.getY(q); if (b9 < 0) { b9 *= .3; m9 = Math.hypot(a9, b9, c9) || 1; no.setXYZ(q, a9 / m9, b9 / m9, c9 / m9); } }      // la tela que entra al pantalón cae suave, sin franja de sombra
    for (it = 0; it < 3; it++) { var na = no.array, sn = na.slice(); for (x = 0; x < ix.length; x += 3) for (y = 0; y < 3; y++) { va = ix[x + y]; vb = ix[x + (y + 1) % 3]; for (e9 = 0; e9 < 3; e9++) { sn[va * 3 + e9] += na[vb * 3 + e9]; sn[vb * 3 + e9] += na[va * 3 + e9]; } } for (q = 0; q < no.count; q++) if (red[q * 4 + 3]) { m9 = Math.hypot(sn[q * 3], sn[q * 3 + 1], sn[q * 3 + 2]) || 1; no.setXYZ(q, sn[q * 3] / m9, sn[q * 3 + 1] / m9, sn[q * 3 + 2] / m9); } }
    return ge;
  }

  /* Pantalón: un tubo por pierna que arriba se abre y se une con el otro en la cadera.
     q.filas trae, por renglón de la foto, la orilla de fuera y de dentro de cada pierna. */
  function geometriaPiernas(fi, caja, op) {
    var N = fi.n, G = 80, pos = [], uv = [], la = [], co = [], ix = [], pares = [], ESB = .95, i, k, l, cX = caja.x + fi.centro * caja.w, de = function (u) { return cX + (caja.x + u * caja.w - cX) * ESB; };
    var fondoC = Math.min(.118, .6 * (de(fi.f[1][Math.round(fi.tiro * .5)]) - de(fi.f[0][Math.round(fi.tiro * .5)])) / 2 + .004), filas = [], xt = [];
    for (i = 0; i < N; i++) filas.push([i, 1, 0]); filas.push([N - 1, .955, 0], [N - 1, .94, .035]);      // la bastilla dobla hacia adentro
    for (l = 0; l < 2; l++) {
      var s = l ? 1 : -1, base = pos.length / 3;
      filas.forEach(function (F, r) {
        var y = F[0], v = fi.v[y], Y = caja.y + (1 - v) * caja.h + F[2], fu = de(fi.f[l][y]), dn = y < fi.tiro ? cX : de(fi.d[l][y]), w = Math.max(.004, Math.abs(fu - dn)) / 2, ax = (fu + dn) / 2, t = (y - fi.tiro) / N;
        var bp = Math.max(w * 2 * .37, op.tobillo * suave(.2, .7, t)), cad = fondoC * (.86 + .14 * suave(0, fi.tiro * .6, y)), b = y < fi.tiro ? cad : bp + (cad * .8 - bp) * (1 - suave(0, .24, t)), k1 = y < fi.tiro ? Math.sqrt(suave(0, .62, (fi.tiro - y) / fi.tiro)) : 0, nalga = 1 + .14 * suave(.3, .7, y / fi.tiro) * (1 - suave(0, .22, t)), sale = y < fi.tiro ? Math.abs(fu - cX) : 0;
        var P = [], arco = [0], g;
        for (k = 0; k <= G; k++) {
          var an = k / G * Math.PI * 2, c = Math.cos(an), n = Math.sin(an), pot = function (z, e) { return Math.sign(z) * Math.pow(Math.abs(z), e); };
          var X = ax - s * w * pot(c, .92), Z = b * (y < fi.tiro ? .8 + .2 * k1 : 1) * pot(n, .92);              // vuelta completa de la pierna, desde la entrepierna
          if (k1) { var am = k / G * Math.PI, X2 = cX + s * sale * pot(Math.sin(am), .86), Z2 = b * pot(Math.cos(am), .86); X += (X2 - X) * k1; Z += (Z2 - Z) * k1; }
          if (Z < 0) Z *= nalga; P.push([X, Z]); if (k) arco.push(arco[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
        }
        var md = arco[G / 2], to = arco[G], uf = fi.f[l][y], ud = y < fi.tiro ? fi.centro : fi.d[l][y];
        for (k = 0; k <= G; k++) {
          var q = P[k], a = k <= G / 2 ? arco[k] / md : (to - arco[k]) / (to - md), U = ud + (uf - ud) * (y < fi.tiro ? a * .96 : .03 + a * .93), x0 = q[0], z0 = q[1];
          if (F[1] < 1) { x0 = ax + (x0 - ax) * F[1]; z0 *= F[1]; }
          if (op.deforma) { g = op.deforma(x0, Y, z0); x0 = g[0]; z0 = g[1]; }
          pos.push(x0, Y, z0 - .012 * suave(-.1, .6, t)); uv.push(U, 1 - v); var ld = Math.max(-1, Math.min(1, q[1] / Math.max(.012, b * .5))); la.push(ld);
          var ao = 1 - .3 * (1 - suave(0, .75, a)) * suave(-.12, .02, t) * (1 - suave(.05, .5, t)); if (F[1] < 1) ao = .4; co.push(ao, ao, ao);
        }
        if (r) for (k = 0; k < G; k++) { var A = base + (r - 1) * (G + 1) + k, B = A + G + 1; if (l) ix.push(A, B, A + 1, A + 1, B, B + 1); else ix.push(A, A + 1, B, A + 1, B + 1, B); }
        if (y >= fi.tiro) pares.push([base + r * (G + 1), base + r * (G + 1) + G]);
      });
      xt.push(base);
    }
    for (i = 0; i <= fi.tiro && i < N; i++) [0, G].forEach(function (k) { pares.push([xt[0] + i * (G + 1) + k, xt[1] + i * (G + 1) + k]); });      // costura del centro, adelante y atrás
    return armarMalla(pos, uv, la, co, ix, pares);
  }
  function anchoCintura(fi, c) { return { cx: c.x + fi.centro * c.w, a: (fi.f[1][3] - fi.f[0][3]) / 2 * c.w * .95, b: Math.min(.118, .6 * (fi.f[1][Math.round(fi.tiro * .5)] - fi.f[0][Math.round(fi.tiro * .5)]) / 2 * c.w * .95 + .004) * .86 }; }
  // Mete un punto dentro de un óvalo: así lo de abajo nunca atraviesa lo de encima
  function cenir(X, z, cx, a, b, k) { var m = Math.hypot((X - cx) / a, z / b); if (m <= 1 || k <= 0) return [X, z]; var f = 1 + (1 / m - 1) * k; return [cx + (X - cx) * f, z * f]; }
  // Orillas de cada pierna en la foto, alisadas: aquí se quitan los piquitos del recorte
  function filasPiernas(px, w, h, corto) {
    var N = 190, y, i, L = [], c0 = 0, n0 = 0;
    for (y = 0; y < h; y++) { var t = tramos(px, w, y); L.push(t.length ? t : null); if (t.length && y > h * .08 && y < h * .3) { c0 += (t[0][0] + t[t.length - 1][1]) / 2; n0++; } }
    var cx = n0 ? c0 / n0 : w / 2, anc = function (t) { return t[t.length - 1][1] - t[0][0]; }, lleno = L.slice(Math.round(h * .1), Math.round(h * .3)).filter(Boolean).map(anc), ref = lleno.length ? mediana(lleno) : w, y0 = 0, y1 = h - 1;
    while (y0 < h * .12 && !(L[y0] && anc(L[y0]) > ref * .62)) y0++;
    var dos = function (t) { return t && t[0][0] < cx && t[t.length - 1][1] > cx; }; while (y1 > h * .7 && !(dos(L[y1]) && t2(L[y1]))) y1--;
    function t2(t) { var a = t.filter(function (q) { return q[0] < cx; }), b = t.filter(function (q) { return q[1] > cx; }); return a.length && b.length && (t.length > 1 ? a[0][1] - a[0][0] > ref * .14 && b[b.length - 1][1] - b[b.length - 1][0] > ref * .14 : anc(t) > ref * .45); }
    if (y1 <= h * .7) y1 = h - 2;
    var hueco = function (t) { for (var i = 0; t && i < t.length - 1; i++) { var m = (t[i][1] + t[i + 1][0]) / 2; if (Math.abs(m - cx) < ref * .24 && t[i + 1][0] - t[i][1] > 1) return [t[i][1], t[i + 1][0]]; } return null; };
    var ti = -1, falta = 0; for (y = y1; y > y0 + (y1 - y0) * .2; y--) { if (hueco(L[y])) { ti = y; falta = 0; } else if (++falta > h * .05) break; } var claro = ti > 0 && ti < y0 + (y1 - y0) * (corto ? .82 : .62); if (!claro) ti = Math.round(y0 + (y1 - y0) * (corto ? .58 : .34));
    var f = [[], []], d = [[], []], v = [], ult = null, hh = y1 - y0;
    for (i = 0; i < N; i++) {
      y = y0 + hh * i / (N - 1); v.push((y + .5) / h); t = L[Math.round(y)] || ult || [[cx - ref / 2, cx + ref / 2]]; ult = t; f[0].push(t[0][0] / w); f[1].push(t[t.length - 1][1] / w); var g = y > ti ? hueco(t) : null; d[0].push(g ? g[0] / w : NaN); d[1].push(g ? g[1] / w : NaN);
    }
    var tr = Math.round((ti - y0) / hh * (N - 1)), lisa = function (a, s) { var o = a.slice(), b, k, i, m = []; for (i = 0; i < N; i++) { b = []; for (k = -6; k <= 6; k++) b.push(a[Math.min(N - 1, Math.max(0, i + k))]); b.sort(function (p, q) { return p - q; }); o[i] = b[6]; } for (i = 0; i < N; i++) { var q = 0, z = 0; for (k = -3 * s; k <= 3 * s; k++) { var e = Math.exp(-k * k / (2 * s * s)), j = i + k; j = j < 0 ? -j : j >= N ? 2 * N - 2 - j : j; q += e * o[j]; z += e; } m.push(q / z); } return m; };
    var c = cx / w; [0, 1].forEach(function (l) { var u = c; for (i = 0; i < N; i++) { if (i <= tr) d[l][i] = c; else if (isNaN(d[l][i])) d[l][i] = claro ? u : c + (l ? 1 : -1) * .012 * suave(0, .25, (i - tr) / N); u = d[l][i]; } d[l] = lisa(d[l], 3); f[l] = lisa(f[l], 4); for (i = tr; i < N; i++) d[l][i] = l ? Math.max(d[l][i], c - .02) : Math.min(d[l][i], c + .02); });
    return { n: N, f: f, d: d, v: v, tiro: Math.max(8, tr), centro: c };
  }

  function tramos(px, w, y) { var o = [], a = -1, x; for (x = 0; x <= w; x++) { var v = x < w && px[(y * w + x) * 4 + 3] > 127; if (v && a < 0) a = x; if (!v && a >= 0) { if (x - a > w * .02) o.push([a, x]); a = -1; } } return o; }
  function mediana(a) { a = a.slice().sort(function (p, q) { return p - q; }); return a[a.length >> 1]; }
  function patas(px, w, h) { var t = tramos(px, w, Math.round(h * .965)); if (t.length < 2) return null; return [t[0], t[t.length - 1]].map(function (q) { return (q[0] + q[1]) / 2 / w; }); }
  // Afina las medidas con la foto: ancho real del torso (sin mangas), bastilla y puños
  function sanear(m0, px, w, h, p) {
    var m = Object.assign({}, m0), q = m.punos, y, t; if (p.zona === 'piernas') return m;
    if (p.zona === 'entero' && /peto|overol|tirante/i.test(p.nombre)) { delete m.punos; delete m.cuello; return m; }          // sin mangas ni cuello que abrir
    if (q) { var a = q[0][0] < .3 && q[0][1] > .25 ? q[0] : null, b = q[1][0] > .7 && q[1][1] > .25 ? q[1] : null; if (!a && !b) delete m.punos; else m.punos = [a || [1 - b[0], b[1], b[2]], b || [1 - a[0], a[1], a[2]]]; }
    var cx = w / 2, L = [], bast = 1; for (y = Math.round(h * .4); y < h; y++) { t = tramos(px, w, y).filter(function (k) { return k[0] <= cx && k[1] >= cx; })[0]; if (t) L.push([y / h, t[0] / w, t[1] / w]); } if (L.length) bast = L[L.length - 1][0]; m.bastilla = bast;
    if ((!m.corta || (q && Math.max(q[0][1], q[1][1]) > .5)) && p.tipo !== 'chaleco' && m.x1 - m.x0 > .7 && L.length) {          // mangas largas pegadas: el ancho bueno es el de abajo, ya sin mangas
      var max = Math.max.apply(null, L.map(function (k) { return k[2] - k[1]; })), z = L.filter(function (k) { return k[0] < bast - .015 && k[2] - k[1] < max * .86; }), ym = L.filter(function (k) { return k[2] - k[1] > max * .985; }).pop()[0], abajo = z.filter(function (k) { return k[0] > Math.max(.55, ym); });      // debajo de donde la manga y el cuerpo van juntos
      if (abajo.length > h * .012) { m.x0 = mediana(abajo.map(function (k) { return k[1]; })); m.x1 = mediana(abajo.map(function (k) { return k[2]; })); m.pegada = abajo[0][0];
        var cc = m.cuello ? (m.cuello[0] + m.cuello[1]) / 2 : .5, di = cc - m.x0, dd = m.x1 - cc; if (di > dd * 1.2) m.x0 = cc - dd * 1.02; else if (dd > di * 1.2) m.x1 = cc + di * 1.02;      // si una manga siguió pegada, manda el otro costado
        var ys = Math.min(h - 1, Math.round((m.pegada + .015) * h)), ts = tramos(px, w, ys), ic = ts.findIndex(function (k) { return k[0] <= cx && k[1] >= cx; }); if (ic > 0 && ic < ts.length - 1) m.sale = [(ts[ic - 1][1] + ts[ic][0]) / 2 / w, (ts[ic][1] + ts[ic + 1][0]) / 2 / w]; } else if (m.x1 - m.x0 > .86) { m.x0 = .17; m.x1 = .83; m.pegada = bast; }
      if (m.pegada < .45) delete m.pegada;
      if (m.pegada) { var ar = L.filter(function (k) { return k[0] > m.pegada - .07 && k[0] < m.pegada - .012; }); if (ar.length) { var l0 = mediana(ar.map(function (k) { return k[1]; })), l1 = mediana(ar.map(function (k) { return k[2]; })); if (m.x0 - l0 > .05 && l1 - m.x1 > .05) { m.punos = [[(l0 + m.x0) / 2, m.pegada, m.x0 - l0], [(l1 + m.x1) / 2, m.pegada, l1 - m.x1]]; delete m.corta;
        [0, 1].forEach(function (l) { var fin = null, v = 0; for (var y = Math.round((m.pegada + .012) * h); y < h && v < 6; y++) { var k = tramos(px, w, y).filter(function (t) { return l ? t[0] > cx : t[1] < cx; }), z = k[l ? k.length - 1 : 0]; if (z && z[1] - z[0] > w * .04) { fin = [y, z]; v = 0; } else v++; } if (fin && fin[0] / h > m.pegada + .02) { var a = tramos(px, w, Math.max(0, fin[0] - Math.round(h * .015))).filter(function (t) { return l ? t[0] > cx : t[1] < cx; }), u = a[l ? a.length - 1 : 0] || fin[1]; m.punos[l] = [(u[0] + u[1]) / 2 / w, (fin[0] + 1) / h, (u[1] - u[0]) / w]; } }); } } if (m.corta) delete m.corta; }
    }
    return m;
  }
  var memoria = new Map();
  // Prepara fotos, máscaras y volumen de una prenda en un color (se guarda para no repetirlo)
  function preparar(p, color) {
    var que = color.vestir || color, k = que.frente; if (memoria.has(k)) return memoria.get(k);
    var pr = Promise.all([fotoPrenda(k), que.espalda ? fotoPrenda(que.espalda).catch(function () { return null; }) : null]).then(function (im) {
      var f0 = im[0], ha = Math.min(BASE, f0.naturalHeight), wa = Math.max(1, Math.round(f0.naturalWidth * ha / f0.naturalHeight)), med = lienzo(wa, ha), xq = med.getContext('2d', { willReadFrequently: true }); xq.imageSmoothingQuality = 'high'; xq.drawImage(f0, 0, 0, wa, ha);      // las medidas se toman en chico
      var h = Math.min(ALTO, f0.naturalHeight), w = Math.max(1, Math.round(f0.naturalWidth * h / f0.naturalHeight)), f = lienzo(w, h), xf = f.getContext('2d'); xf.imageSmoothingQuality = 'high'; xf.drawImage(f0, 0, 0, w, h);
      var m, c = lienzo(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(f, 0, 0);
      var px = xq.getImageData(0, 0, wa, ha).data, r = { w: w, h: h }, e = p.medidas && p.medidas.escote, y;
      m = r.m = sanear(color.medidas, px, wa, ha, p); r.bastilla = m.bastilla || 1; r.patas = p.zona === 'piernas' || p.zona === 'entero' ? patas(px, wa, ha) : null;
      var cm = lienzo(w, h), xm = cm.getContext('2d', { willReadFrequently: true }); xm.drawImage(f, 0, 0); xm.globalCompositeOperation = 'source-in'; xm.fillStyle = '#fff'; xm.fillRect(0, 0, w, h);
      var solida = lienzo(w, h); solida.getContext('2d').drawImage(cm, 0, 0);
      if (e && m.cuello && p.medidas.cuello !== 'alto' && p.zona !== 'piernas') { xm.globalCompositeOperation = 'destination-out'; trazoEscote(xm, w, h, m, e, 1.05); xm.fill(); r.abierto = true; }
      var sobreNegro = function (q) { var n = lienzo(w, h), z = n.getContext('2d'); z.fillStyle = '#000'; z.fillRect(0, 0, w, h); z.drawImage(q, 0, 0); return n; };
      r.mFrente = dosMascaras(solida, cm, w, h); r.mEspalda = sobreNegro(solida); r.solida = solida; r.abre = cm; r.tFrente = extender(limpiarOrilla(c));
      var ce = lienzo(w, h), xe = ce.getContext('2d');
      if (im[1]) {                             // la espalda se ajusta renglón por renglón a la silueta del frente
        var t = lienzo(w, h), xt = t.getContext('2d'); xt.imageSmoothingQuality = 'high'; xt.translate(w, 0); xt.scale(-1, 1); xt.drawImage(im[1], 0, 0, w, h);
        var tm = lienzo(wa, ha), xm2 = tm.getContext('2d', { willReadFrequently: true }); xm2.imageSmoothingQuality = 'high'; xm2.drawImage(t, 0, 0, wa, ha);
        var parejo = function (V) { return V.map(function (a, i) { if (a < 0) return a; var q = 0, n = 0; for (var k = -5; k < 6; k++) { var b = V[i + k]; if (b >= 0 && Math.abs(b - a) < 6) { q += b * (6 - Math.abs(k)); n += 6 - Math.abs(k); } } return q / n; }); }, A = extremos(xm2.getImageData(0, 0, wa, ha).data, wa, ha).map(parejo), B = extremos(px, wa, ha).map(parejo), kx = w / wa, ky = h / ha, en = function (V, y) { var q = Math.min(ha - 1, Math.max(0, (y + .5) / ky - .5)), i = Math.floor(q), a = V[i], b = V[Math.min(ha - 1, i + 1)]; return (a < 0 || b < 0 ? a : a + (b - a) * (q - i)) * kx; };
        for (y = 0; y < h; y++) { var a0 = en(A[0], y), a1 = en(A[1], y), b0 = en(B[0], y), b1 = en(B[1], y); if (a1 - a0 > 3 && b1 - b0 > 3) xe.drawImage(t, a0, y, a1 - a0, 1, b0, y, b1 - b0, 1.6); }
      } else {                                 // sin foto de espalda: la misma tela, sin repetir botones ni estampado del centro
        xe.drawImage(f, 0, 0); if (p.zona !== 'piernas') { var a = m.x0 * w, b = m.x1 * w, q = (b - a) * .3; for (y = 0; y < 2; y++) { xe.save(); xe.beginPath(); xe.rect(y ? (a + b) / 2 : a + q, 0, (b - a) / 2 - q + .5, h); xe.clip(); if (y) xe.drawImage(f, a + q * .15, h * .1, q * .85, h * .9, (a + b) / 2, h * .1, (b - a) / 2 - q, h * .9); else xe.drawImage(f, b - q, h * .1, q * .85, h * .9, a + q, h * .1, (b - a) / 2 - q, h * .9); xe.restore(); } }
      }
      if (!im[1] && e && m.cuello && p.zona !== 'piernas') {      // sin foto de espalda: el hueco del cuello (con su etiqueta) se cubre con la misma tela
        var ec = (m.cuello[0] + m.cuello[1]) / 2 * w, eh = e[0] * w * 1.25, ed = Math.min(h * .105, e[1] * h * 1.25), de = ed + h * .02; xe.save(); xe.globalCompositeOperation = 'source-atop'; xe.beginPath(); xe.rect(ec - eh, 0, eh * 2, ed); xe.clip(); xe.drawImage(f, m.x0 * w + (m.x1 - m.x0) * w * .06, de, eh * .8, ed * .8, ec - eh, 0, eh * 2, ed); xe.restore();
      }
      r.tEspalda = extender(limpiarOrilla(ce)); if (p.zona === 'piernas') { r.filas = filasPiernas(px, wa, ha, p.tipo === 'bermuda' || p.tipo === 'short'); var fi = r.filas; r.patas = [0, 1].map(function (l) { return (fi.f[l][fi.n - 1] + fi.d[l][fi.n - 1]) / 2; }); }
      else { r.vol = volumen(px, wa, ha, m, p.zona, p.tipo); r.mAlfa = bocas(r, w, h); }
      // renglón del hombro: donde la prenda ya casi tiene el ancho del torso
      var L = extremos(px, wa, ha), meta = (m.x1 - m.x0) * wa * .78; r.hombro = .16; for (y = 0; y < ha * .5; y++) if (L[1][y] - L[0][y] > meta) { r.hombro = y / ha; break; }
      r.color = color.paleta && color.paleta[0] ? color.paleta[0][0] : '#888'; r.estampado = color.estampado || 0;
      return r;
    });
    memoria.set(k, pr); pr.catch(function () { memoria.delete(k); });
    if (memoria.size > (CHICO ? 8 : 16)) memoria.delete(memoria.keys().next().value);
    return pr;
  }
  function textura(c, color) { var t = new T.CanvasTexture(c); if (color) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; return t; }

  // Hilo y caída de cada tela [clase, fuerza, caída]: el tejido de punto ya se ve en la foto; la tela lisa lo necesita de cerca
  function trama(p) {
    var n = (p.nombre + ' ' + (p.tela || '')).toLowerCase(); if (/tejid|lana|felpa|polar|borreg|acolch|nylon|tricot|pana/.test(n) || /sueter|cardigan|chaleco|sudadera|chamarra|abrigo/.test(p.tipo)) return [0, 0, 0];
    if (/mezclilla|jeans/.test(n)) return [2, .22, .35]; if (p.zona === 'piernas' || p.tipo === 'saco') return [2, .3, .8]; return [1, /lino|oxford/.test(n) ? .3 : .16, p.zona === 'torso' ? .25 : 0];
  }
  // Cómo devuelve la luz cada tela: la lana y la felpa tienen pelusa, el nylon brilla, la mezclilla es mate
  function acabado(p, r) {
    var n = (p.nombre + ' ' + (p.tela || '')).toLowerCase(), pelo = new T.Color(r.color).lerp(new T.Color('#fff'), .35);
    if (/acolch|nylon|rompeviento|impermeable|cortaviento|plumas/.test(n)) return { roughness: .52, sheen: 0 };
    if (/lana|tricot|felpa|polar|borreg|pana|franela|acr[ií]lico|afelpad/.test(n) || /sueter|cardigan|chaleco|sudadera/.test(p.tipo)) return { roughness: .96, sheen: .55, sheenRoughness: .5, sheenColor: pelo };
    if (/mezclilla|jeans/.test(n)) return { roughness: .95, sheen: .12, sheenRoughness: .8, sheenColor: pelo };
    if (/seda|sat[ií]n|smoking|etiqueta/.test(n)) return { roughness: .6, sheen: .2, sheenRoughness: .35, sheenColor: pelo };
    return { roughness: .86, sheen: .22, sheenRoughness: .7, sheenColor: pelo };
  }

  function ubicar(p, r, cu) {                   // tamaño y lugar de la prenda sobre el cuerpo
    var m = r.m, a = r.w / r.h, anchoF = (m.x1 - m.x0) * a, S, top, cx;
    if (p.zona === 'piernas') {
      var corto = p.tipo === 'bermuda' || p.tipo === 'short', porAncho = cu.cintura / anchoF, porAlto = cu.pierna * (corto ? .52 : 1);
      S = corto ? Math.sqrt(porAncho * porAlto) : Math.min(porAlto * 1.01, Math.max(porAlto * .985, porAncho)); top = CINTURA + .02; cx = (m.x0 + m.x1) / 2;
    } else {
      var L = (LARGOS[p.tipo] || .72) * cu.largo, An = p.zona === 'capa' ? cu.capa : cu.torso; if (p.zona === 'entero') L = 1.5 - cu.piso - .1;
      S = Math.min(L * 1.14, Math.max(L * .88, Math.sqrt(L * An / anchoF)));
      if (p.tipo === 'chaleco') S = Math.min(L * 1.1, Math.max(L * .9, An * .9 / anchoF));
      var t = p.medidas && p.medidas.cuello; top = t === 'camisa' ? 1.548 : t === 'v' ? 1.527 : 1.53;
      if (p.tipo === 'chaleco') top += .016;            // el hombro del chaleco va encima del de la camisa
      if (t === 'alto') top = Math.min(1.72, HOMBRO + r.hombro * S);
      if (p.zona === 'entero') S = top - cu.piso - .045;   // llega justo al tobillo
      cx = m.cuello ? (m.cuello[0] + m.cuello[1]) / 2 : .5; cx = p.tipo === 'chaleco' ? (m.x0 + m.x1) / 2 : (cx + (m.x0 + m.x1) / 2) / 2;
    }
    // los chalecos se fotografían doblados y angostos: se abren hasta cubrir el costado del cuerpo
    var ex = p.tipo === 'chaleco' ? Math.min(1.24, Math.max(1, cu.torso * .97 / (anchoF * S))) : 1;
    return { x: -cx * a * S * ex, y: top - S, w: a * S * ex, h: S };
  }

  /* ---------- Cuerpo ---------- */
  function tubo(anillos, n, mat) {              // anillos: [x, y, z, rx, rz]
    var c = [0, 1, 2, 3, 4].map(function (j) { return anillos.map(function (a) { return a[j]; }); }), pasos = (anillos.length - 1) * 8, pos = [], uv = [], ix = [], i, k;
    var spline = function (a, t) { var q = Math.min(a.length - 2, Math.floor(t)), u = t - q, p0 = a[Math.max(0, q - 1)], p1 = a[q], p2 = a[q + 1], p3 = a[Math.min(a.length - 1, q + 2)]; return .5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u); };
    for (i = 0; i <= pasos; i++) for (k = 0; k <= n; k++) { var t = i / 8, g = k / n * Math.PI * 2, v = c.map(function (a) { return spline(a, t); }); pos.push(v[0] + Math.cos(g) * v[3], v[1], v[2] + Math.sin(g) * v[4]); uv.push(k / n * 4 * (c[3][0] > .1 ? 2 : 1), v[1] * 7); }
    for (i = 0; i < pasos; i++) for (k = 0; k < n; k++) { var a = i * (n + 1) + k, b = a + n + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    var g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g2.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g2.setIndex(ix); g2.computeVertexNormals();
    var me = new T.Mesh(g2, mat); me.castShadow = true; me.receiveShadow = true; return me;
  }

  function crear(caja, opciones) {
    opciones = opciones || {};
    return three().then(function () {
      var ren = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!opciones.fotos }); ren.setPixelRatio(CHICO ? Math.min(2, devicePixelRatio || 1) : Math.min(2.5, Math.max(2, devicePixelRatio || 1))); ren.toneMapping = T.NeutralToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap;
      var tela = ren.domElement; tela.setAttribute('aria-hidden', 'true'); tela.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; if (getComputedStyle(caja).position === 'static') caja.style.position = 'relative'; caja.appendChild(tela);
      var esc = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, .5, 20), luces = new T.Group(); esc.add(luces);
      esc.add(new T.HemisphereLight('#fffdf8', '#a3968a', .34));
      var sol = new T.DirectionalLight('#fffaf0', 1.6); sol.position.set(-1.5, 3.1, 2.7); sol.castShadow = true; sol.shadow.mapSize.set(CHICO ? 1024 : 2048, CHICO ? 1024 : 2048); sol.shadow.camera.left = -1; sol.shadow.camera.right = 1; sol.shadow.camera.top = 1.4; sol.shadow.camera.bottom = -1.3; sol.shadow.camera.far = 8; sol.shadow.bias = -.0012; sol.shadow.normalBias = .02; sol.shadow.radius = 5; luces.add(sol, sol.target); sol.target.position.set(0, .9, 0);
      // cielo: una luz floja que cambia de lugar en cada toma; el promedio deja la sombra suave de los pliegues, las axilas y la entrepierna
      var cielo = new T.DirectionalLight('#fff6ea', .62); cielo.castShadow = true; cielo.shadow.mapSize.set(1024, 1024); ['left', 'bottom'].forEach(function (k) { cielo.shadow.camera[k] = -1.25; }); cielo.shadow.camera.right = cielo.shadow.camera.top = 1.25; cielo.shadow.camera.far = 8; cielo.shadow.bias = -.0015; cielo.shadow.normalBias = .025; cielo.shadow.radius = 3; luces.add(cielo, cielo.target); cielo.target.position.set(0, .9, 0); cielo.position.set(.6, 3.6, 2.2);
      var borde = new T.DirectionalLight('#ffd9a0', .7); borde.position.set(2.4, 1.6, -1.6); luces.add(borde);
      // cuarto de luces: ventana grande a la izquierda, rebote cálido a la derecha y luz de techo; da brillos y sombras suaves
      var cuarto = new T.Scene(), caras = new T.BoxGeometry(1, 1, 1), panel = function (color, k, x, y, z, a, b, c) { var q = new T.Mesh(caras, new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k) })); q.position.set(x, y, z); q.scale.set(a, b, c); cuarto.add(q); };
      cuarto.add(new T.Mesh(new T.BoxGeometry(10, 8, 10), new T.MeshBasicMaterial({ color: '#474340', side: T.BackSide })));
      panel('#fffbf4', 9, -4.6, 1.2, 2, .1, 4.4, 3.4); panel('#fff0dc', 3.2, 4.7, .6, 1.4, .1, 3.4, 2.4); panel('#ffffff', 5, 0, 3.8, 1, 4, .1, 2.6); panel('#ffe2b8', 2.4, 1.5, 1, -4.7, 1.2, 4, .1);
      var pm = new T.PMREMGenerator(ren), amb = pm.fromScene(cuarto, .035); esc.environment = amb.texture; esc.environmentIntensity = .62; pm.dispose(); caras.dispose();
      var lino = texLino(), mad = texMadera(), mLino = conCapas(new T.MeshStandardMaterial({ map: lino, bumpMap: lino, bumpScale: .25, roughness: .95 })), mPierna = conCapas(new T.MeshStandardMaterial({ map: lino, bumpMap: lino, bumpScale: .25, roughness: .95 })), mMad = conCapas(new T.MeshStandardMaterial({ map: mad, roughness: .42 })), mLaton = new T.MeshStandardMaterial({ color: '#b98a3e', metalness: .75, roughness: .38 });
      var mBase = new T.MeshStandardMaterial({ map: mad, roughness: .5, color: '#b89a86' });
      var cuerpo = new T.Group(), brazos = new T.Group(), ropa = new T.Group(); esc.add(cuerpo, brazos, ropa);
      var grupo = opciones.grupo || 'caballero', cu, puesto = [], giro = 0, meta = 0, zoom = 1, zoomMeta = 1, vivo = true, turno = 0, pedido = false;

      function malla(g, m) { var q = new T.Mesh(g, m); q.castShadow = true; q.receiveShadow = true; return q; }
      function vaciar(g) { g.children.slice().forEach(function (o) { g.remove(o); o.traverse(function (q) { if (q.geometry) q.geometry.dispose(); }); }); }

      function armarCuerpo() {
        vaciar(cuerpo); cu = CUERPOS[grupo] || CUERPOS.caballero; var k = cu.ancho, py = function (y) { return cu.piso + y * (1 - cu.piso / .95); };
        cuerpo.add(tubo([[0, .8, 0, .06, .05], [0, .83, 0, .13, .1], [0, .9, 0, .168, .118], [0, .98, 0, .165, .115], [0, 1.09, 0, .142, .1], [0, 1.2, .004, .152, .11], [0, 1.3, .008, .166, .12], [0, 1.37, .004, .172, .112], [0, 1.425, -.004, .158, .086], [0, 1.462, -.01, .112, .068], [0, 1.492, -.012, .07, .06], [0, 1.53, -.008, .058, .058], [0, 1.6, 0, .056, .057]].map(function (a) { a[3] *= a[1] > 1.48 ? 1 : k; a[4] *= a[1] > 1.48 ? 1 : k; return a; }), 40, mLino));
        cuerpo.lados = [];
        [-1, 1].forEach(function (s) {
          var lado = new T.Group(); lado.userData.x = s * .088 * k; cuerpo.lados.push(lado); cuerpo.add(lado);
          lado.add(tubo([[s * .086, .06, -.01, .034, .038], [s * .086, .14, -.012, .038, .042], [s * .086, .3, -.018, .054, .058], [s * .086, .44, -.006, .055, .058], [s * .086, .52, .002, .058, .062], [s * .085, .7, .002, .074, .08], [s * .082, .86, 0, .087, .098]].map(function (a) { return [a[0] * k, py(a[1]), a[2], a[3] * k, a[4] * k]; }), 22, mPierna));
          var g = new T.SphereGeometry(1, 26, 18), p = g.attributes.position, i; for (i = 0; i < p.count; i++) { var z = p.getZ(i), y = p.getY(i); p.setXYZ(i, p.getX(i) * .043 * (1 - .18 * Math.max(0, -z)) * k, y < 0 ? y * .028 : y * (.05 - .026 * z) + (z < -.35 ? .012 : 0), z * .118); } g.computeVertexNormals();
          var pie = malla(g, mMad); pie.position.set(s * .09 * k, cu.piso + .03, .04); pie.rotation.y = s * .12; lado.add(pie);
        });
        var tapa = malla(new T.LatheGeometry([[0, .094], [.012, .092], [.017, .08], [.012, .066], [.009, .055], [.02, .046], [.045, .036], [.058, .022], [.061, .008], [.061, 0], [0, 0]].map(function (v) { return new T.Vector2(v[0], v[1]); }).reverse(), 40), mMad); tapa.position.y = 1.598; cuerpo.add(tapa); cuerpo.tapa = tapa;
        var aro = malla(new T.TorusGeometry(.0585, .0035, 8, 40), mLaton); aro.rotation.x = Math.PI / 2; aro.position.y = 1.597; cuerpo.add(aro); cuerpo.aro = aro;
        var base = malla(new T.LatheGeometry([[0, 0], [.32, 0], [.325, -.012], [.31, -.024], [.325, -.034], [.35, -.045], [.352, -.07], [0, -.07]].map(function (v) { return new T.Vector2(v[0], v[1]); }).reverse(), 72), mBase); base.position.y = cu.piso; cuerpo.add(base);
        var an = malla(new T.TorusGeometry(.322, .004, 8, 80), mLaton); an.rotation.x = Math.PI / 2; an.position.y = cu.piso - .006; cuerpo.add(an);
        // sombra suave donde pisa
        var c = lienzo(256, 256), x = c.getContext('2d'), gr = x.createRadialGradient(128, 128, 30, 128, 128, 126); gr.addColorStop(0, 'rgba(0,0,0,.75)'); gr.addColorStop(.62, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
        var so = new T.Mesh(new T.PlaneGeometry(1.15, 1.15), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false })); so.rotation.x = -Math.PI / 2; so.position.y = cu.piso - .071; cuerpo.add(so);
      }

      function mano(s, x, y, dx, dy, lz) {          // mano de madera articulada, en la dirección de la manga
        var g = new T.Group(), e = cu.ancho, i; var palma = malla(new T.SphereGeometry(1, 20, 16), mMad); palma.scale.set(.017, .047, .036); palma.position.y = -.046; g.add(palma);
        var mu = malla(new T.SphereGeometry(.021, 16, 12), mMad); mu.position.y = -.002; g.add(mu);
        for (i = 0; i < 4; i++) { var de = new T.Group(); de.position.set(0, -.082, (i - 1.5) * -.0162); var l = [.03, .035, .033, .026][i], f1 = malla(new T.CapsuleGeometry(.0082, l, 5, 10), mMad); f1.position.y = -l / 2 - .003; de.add(f1); var d2 = new T.Group(); d2.position.y = -l - .009; d2.rotation.z = -s * .35; var f2 = malla(new T.CapsuleGeometry(.0074, l * .72, 5, 10), mMad); f2.position.y = -l * .36 - .004; d2.add(f2); de.add(d2); de.rotation.z = -s * (.16 + i * .05); g.add(de); }
        var pu = new T.Group(); pu.position.set(-s * .006, -.03, .03); var p1 = malla(new T.CapsuleGeometry(.0092, .036, 5, 10), mMad); p1.position.y = -.02; pu.add(p1); pu.rotation.x = -.55; pu.rotation.z = -s * .2; g.add(pu);
        g.position.set(x, y, adelante(lz || x, y)); g.rotation.z = Math.atan2(dx, -dy) * .8; g.rotation.x = -.18; g.scale.setScalar(e > 1.1 ? .95 : 1); return g;
      }
      // Brazos: siguen la manga de la prenda más larga; sin manga caen naturales
      function armarBrazos() {
        vaciar(brazos); if (puesto.some(function (q) { return q.peto; })) return;          // con peto el busto va sin brazos
        var con = puesto.filter(function (q) { return q.punos; }).sort(function (a, b) { return (a.corta ? 1 : 0) - (b.corta ? 1 : 0) || (b.z === 'capa' ? 1 : 0) - (a.z === 'capa' ? 1 : 0); })[0];
        [-1, 1].forEach(function (s, l) {
          var k = cu.ancho, hx = s * .172 * k, hy = 1.405, larga = con && !con.corta, x = s * .3 * k, y = .87, ex = s * .245 * k, ey = 1.13;
          if (con) { var p = con.punos[l]; if (larga) { x = p[0]; y = p[1]; ex = hx + (x - hx) * .5 + s * .008; ey = (hy + y) / 2; } else { var dx = p[0] - hx, dy = p[1] - hy, n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n; if (dy > -.5) { dy = -.5; dx = s * .86; } ex = hx + dx * .28; ey = hy + dy * .28; x = ex + dx * .2 + s * .0; y = ey - .25; } }
          var vx = x - ex, vy = y - ey, m = Math.hypot(vx, vy) || 1; vx /= m; vy /= m;
          var an = function (t, r, rz) { var a = t < .5 ? [hx + (ex - hx) * t * 2, hy + (ey - hy) * t * 2] : [ex + (x - ex) * (t * 2 - 1), ey + (y - ey) * (t * 2 - 1)]; return [a[0], a[1], adelante(larga ? .34 : a[0], a[1]) - .004, r * k, (rz || r) * k]; };
          var A = larga ? [an(.84, .026), an(.93, .025), an(1, .023)] : [an(0, .05, .056), an(.1, .052, .056), an(.3, .046, .048), an(.5, .04, .042), an(.62, .039, .041), an(.82, .031), an(1, .023)];
          if (larga) { x += vx * .006; y += vy * .006; } else { var ho = malla(new T.SphereGeometry(.0535 * k, 24, 16), mLino); ho.position.set(hx, hy, -.004); ho.scale.set(.96, 1, 1.04); brazos.add(ho); }
          brazos.add(tubo(A.reverse(), 18, mLino)); brazos.add(mano(s, x, y, vx, vy, larga ? .34 : 0));
        });
      }

      function quitarRopa() { puesto.forEach(function (q) { q.mallas.forEach(function (m) { ropa.remove(m); m.geometry.dispose(); m.material.map.dispose(); var td = m.material.userData.capas.tDetras.value; if (td) td.dispose(); if (m.material.alphaMap) m.material.alphaMap.dispose(); m.material.dispose(); if (m.customDepthMaterial) m.customDepthMaterial.dispose(); }); q.mascara.dispose(); q.mascaraE.dispose(); }); puesto = []; }

      function vestir(que, op) {                 // que: {torso|capa|piernas|entero: {p, color}}
        op = op || {}; var mio = ++turno, zonas = ['piernas', 'entero', 'torso', 'capa'].filter(function (z) { return que[z] && que[z].color && que[z].color.medidas; });
        return Promise.all(zonas.map(function (z) { return preparar(que[z].p, que[z].color); })).then(function (rs) {
          if (mio !== turno || !vivo) return false; quitarRopa(); var fajada = !!op.fajada && zonas.indexOf('piernas') >= 0 && zonas.indexOf('torso') >= 0, dat = {};
          zonas.forEach(function (z, i) {
            var p = que[z].p, r = rs[i], c = ubicar(p, r, cu), m = r.m, q = { z: z, p: p, r: r, caja: c, mascara: textura(r.mFrente), mascaraE: textura(r.mEspalda) };
            q.lados = [c.x + m.x0 * c.w, c.x + m.x1 * c.w]; q.corta = !!m.corta; q.hem = c.y + c.h * (1 - r.bastilla); q.top = c.y + c.h;
            q.peto = z === 'entero' && /peto|overol|tirante/i.test(p.nombre); if (m.punos && p.tipo !== 'chaleco' && !q.peto) q.punos = m.punos.map(function (u) { return [c.x + u[0] * c.w, c.y + c.h * (1 - u[1])]; });
            dat[z] = q; puesto.push(q);
          });
          var fondoDe = function (q, Y) {          // qué tan hondo es el cuerpo de una prenda a esa altura
            var v = q.r.vol, m = q.r.m, i = Math.round((m.x0 + m.x1) / 2 * v.C) + v.P, j = Math.round((q.caja.y + q.caja.h - Y) / q.caja.h * v.R) + v.P, am = Math.sqrt(Math.max(0, v.S[Math.min(v.H - 1, Math.max(0, j)) * v.W + i])) * q.caja.h / v.R; return am / Math.sqrt(1 + Math.pow(am / .165, 2));
          };
          var fondoEn = function (q, X, Y) {      // lo mismo en cualquier punto (la prenda termina en cero en su orilla)
            var v = q.r.vol, x = (X - q.caja.x) / q.caja.w * v.C + v.P - .5, y = (q.caja.y + q.caja.h - Y) / q.caja.h * v.R + v.P - .5, i = Math.floor(x), j = Math.floor(y), e = q.caja.h / v.R; if (i < 1 || j < 1 || i > v.W - 3 || j > v.H - 3) return 0; var S = v.S, W = v.W, k = j * W + i, gx = (S[k + 1] - S[k - 1]) / 4, gy = (S[k + W] - S[k - W]) / 4, g = Math.hypot(gx, gy), rad = Math.sqrt(S[k] + g * g) || 1e-6, s = Math.min(1, g / rad), am = rad * e;
            return am / Math.sqrt(1 + Math.pow(am / .165, 2)) * Math.sqrt(Math.max(0, 1 - s * s)) + (HOL[q.z] || 0);
          };
          var sinSolapa = function (q) { var u = q.p.medidas || {}; return !u.escote || (u.cuello !== 'v' && u.cuello !== 'camisa'); };      // cuello redondo o alto: el de la camisa queda por dentro
          var HOL = { piernas: .002, entero: .004, torso: .008, capa: .02 };
          puesto.forEach(function (q) {
            var op2 = { holgura: HOL[q.z], tobillo: .054 * cu.ancho }, vol = q.r.vol;
            if (q.z === 'piernas') {                // lo que queda bajo la camisa o el suéter se ciñe para no atravesarlos
              var O = dat.capa || (!fajada && dat.torso); if (O) { var yo = O.hem + .035, ao = (O.lados[1] - O.lados[0]) / 2 * .95, bo = Math.max(.07, (fondoDe(O, yo) + HOL[O.z]) * .9), xo = (O.lados[0] + O.lados[1]) / 2; op2.deforma = function (X, Y, z) { return cenir(X, z, xo, ao, bo, suave(O.hem - .11, O.hem - .005, Y)); }; }
            } else {
              var W1 = vol.C + 1, me = lienzo(W1, vol.R + 1), xm = me.getContext('2d', { willReadFrequently: true }); xm.drawImage(q.r.mEspalda, 0, 0, vol.C, vol.R); var px = xm.getImageData(0, 0, W1, vol.R + 1).data;
              op2.usa = function (a, b) { for (var j = -2; j < 3; j++) for (var i = -2; i < 3; i++) { var u = a + i, v = b + j; if (u >= 0 && v >= 0 && u < vol.C && v < vol.R && px[(v * W1 + u) * 4] > 8) return true; } return false; };
            }
            // la manga entera va al frente pareja, sin torcerse; el cuerpo y las piernas no se mueven
            if (vol && q.punos) op2.brazo = function (X, Y, pz, ini) { var me9 = (q.lados[1] - q.lados[0]) / 2, xq = Math.abs(X - (q.lados[0] + q.lados[1]) / 2), w0 = suave(me9 * .8, me9 * 1.15, xq), w9 = pz >= 0 ? w0 + ((pz === 1 ? 0 : 1) - w0) * ini : q.r.m.pegada ? w0 : suave(me9 - .02, me9 + .05, xq); return w9 * adelante(.34, Y); };
            if (fajada && q.z === 'torso') { op2.fajada = true; var ci = anchoCintura(dat.piernas.r.filas, dat.piernas.caja), mt = (q.lados[1] - q.lados[0]) / 2 * 1.1, xm0 = (q.lados[0] + q.lados[1]) / 2; op2.deforma = function (X, Y, z, pz) {
              var ra = vol.raya[Math.round((q.caja.y + q.caja.h - Y) / q.caja.h * vol.R)], ci2 = (X - q.caja.x) / q.caja.w * vol.C, manga = pz >= 0 ? pz !== 1 : ra ? ci2 < ra[0] || ci2 > ra[1] : Math.abs(X - xm0) > mt; return manga ? [X, z] : cenir(X, z, ci.cx, ci.a * .96, ci.b * .97, suave(CINTURA + .13, CINTURA + .03, Y)); }; }
            // debajo de otra prenda, el cuello de la camisa se abotona: se ciñe al cuello del maniquí en lugar de abrirse
            if (q.z === 'torso' && dat.capa && q.r.m.cuello) {
              var K0 = dat.capa, altaK = sinSolapa(K0), antes = op2.deforma, hc = (q.r.m.cuello[1] - q.r.m.cuello[0]) / 2 * q.caja.w, xc = q.caja.x + (q.r.m.cuello[0] + q.r.m.cuello[1]) / 2 * q.caja.w;
              // la camisa va por dentro: se mete bajo el chaleco o el suéter en lugar de recortarse, y así no se abre al girar
              var antes0 = antes, V0 = K0.r.vol, techoK = [], tx, ty; for (tx = 0; tx < V0.C; tx++) { for (ty = 0; ty < V0.R && V0.D[(ty + V0.P) * V0.W + tx + V0.P] < .5; ty++); techoK.push(K0.caja.y + K0.caja.h * (1 - ty / V0.R)); }
              antes = function (X, Y, z, pz) {
                var v = antes0 ? antes0(X, Y, z, pz) : [X, z], i = Math.floor((v[0] - K0.caja.x) / K0.caja.w * V0.C), dc = Math.abs(v[0] - xc), libre = altaK ? 0 : suave(1.39, 1.44, Y) * (1 - suave(.085, .115, dc)); if (pz === 1 && !K0.punos && Y < K0.hem + .012) return [xc + (v[0] - xc) * .8, v[1] * .5, K0.hem + .012]; if (i < 2 || i > V0.C - 3 || libre >= 1 || Y < K0.hem) return v;
                var zk = Math.max(0, fondoEn(K0, v[0], Y) * .96 - .005); if (!K0.punos) zk = zk + (Math.max(zk, Math.abs(v[1])) - zk) * suave(.1, .16, dc); var z2 = Math.sign(v[1]) * Math.min(Math.abs(v[1]), zk), Y2 = dc > .085 ? Math.min(Y, techoK[i] - .008) : Y; return [v[0], z2 + (v[1] - z2) * libre, Y2];
              };
              var RC = .0685, fc = Math.min(1, RC / hc);
              op2.deforma = function (X, Y, z, pz) {
                var v = antes(X, Y, z, pz); X = v[0]; z = v[1]; if (v.length > 2) Y = v[2];
                var k = suave(1.45, 1.485, Y) * (1 - suave(hc * 1.15, hc * 1.8, Math.abs(X - xc))); if (k <= 0) return [X, z, Y];
                var X2 = X + k * (Math.max(-RC, Math.min(RC, (X - xc) * fc)) - X), zc = Math.sqrt(Math.max(0, RC * RC - X2 * X2)); return [X2, z < 0 ? z + k * (-zc - z) : z + k * (Math.min(zc * 1.12, Math.max(z, zc)) - z), Y];
              };
            }
            var ma = conCapas(new T.MeshPhysicalMaterial(Object.assign({ map: textura(q.r.tFrente, true), side: T.DoubleSide, vertexColors: true }, vol ? { alphaMap: textura(q.r.mAlfa), alphaTest: .5, alphaToCoverage: true } : {}, acabado(q.p, q.r))), true, 1 - .6 * Math.min(1, q.r.estampado), trama(q.p), textura(q.r.tEspalda, true), .2);
            var o = malla(vol ? geometria(vol, q.caja, op2) : geometriaPiernas(q.r.filas, q.caja, op2), ma); if (vol) o.customDepthMaterial = sombraDe(ma); ropa.add(o); q.mallas = [o];
          });
          // quién tapa a quién
          var capa = function (q) { return { mascara: q.mascara, x: q.caja.x, y: q.caja.y, w: q.caja.w, h: q.caja.h }; };
          puesto.forEach(function (q) {
            var enc = [], op = {}, K = dat.capa;
            var cerrada = !!K && sinSolapa(K);
            if (K && q !== K && q !== dat.piernas && !(q === dat.torso && K.punos && q.p.tipo !== 'playera' && !cerrada)) enc.push(capa(K)); if (K && K.punos && q === dat.torso && (cerrada || q.p.tipo === 'playera')) op.libre = [-.2, 1.3]; if (K && !K.punos && q === dat.torso && !cerrada) op.libre = [.115, 1.16];
            if (q === dat.torso) {
              var piso = -9; if (fajada) piso = CINTURA - .015;
              if (K) { piso = Math.max(piso, dat.piernas ? Math.min(K.hem + .015, CINTURA - .02) : K.hem - .035); if (K.punos) op.cuello = [0, .15, 1.12]; }
              op.torso = [q.lados[0] - .004, q.lados[1] + .004, piso, K && K.punos ? 1 : 0];
              if (K && K.punos) { var kc = (K.lados[0] + K.lados[1]) / 2, kh = (K.lados[1] - K.lados[0]) * .3; op.torso = [kc - kh, kc + kh, piso, 1]; }
            }
            if (q === dat.torso && op.torso[2] > -9) op.suelo = Math.min.apply(null, [op.torso[2]].concat((q.punos || []).map(function (u) { return u[1] - .012; })));      // ni las puntas de la camisa asoman por fuera del pantalón
            q.mallas.forEach(function (o) { ponerCapas(o.material, enc, op); });
          });
          var todas = puesto.slice().reverse().map(capa); if (todas.length > MAX) todas.length = MAX; ponerCapas(mLino, todas); ponerCapas(mMad, []);
          // las piernas del maniquí se acomodan a la bastilla del pantalón y solo se ven de ahí para abajo
          var ab = dat.piernas || dat.entero, tp = ab ? ab.caja.y + .05 : 9; ponerCapas(mPierna, [], { techo: ab && ab.r.patas ? tp : 9 }); if (!ab || !ab.r.patas) ponerCapas(mPierna, todas);
          cuerpo.lados.forEach(function (g, l) { g.position.x = ab && ab.r.patas ? ab.caja.x + (ab.r.filas ? ab.r.filas.centro + (ab.r.patas[l] - ab.r.filas.centro) * .95 : ab.r.patas[l]) * ab.caja.w - g.userData.x : 0; });
          var capucha = puesto.some(function (q) { return q.p.medidas && q.p.medidas.cuello === 'alto' && q.caja.y + q.caja.h > 1.6; }); cuerpo.tapa.visible = cuerpo.aro.visible = !capucha;
          armarBrazos(); pintar(); return true;
        });
      }

      /* ---------- Cámara: gira alrededor del maniquí; la luz va con ella ---------- */
      var ancho = 0, alto = 0;
      function medir() { var r = caja.getBoundingClientRect(); if (!r.width || !r.height) return; if (r.width === ancho && r.height === alto) return; ancho = r.width; alto = r.height; ren.setSize(ancho, alto, false); cam.aspect = ancho / alto; cam.updateProjectionMatrix(); pintar(); }
      function cuadro() {
        pedido = false; if (!vivo) return; giro += (meta - giro) * .16; zoom += (zoomMeta - zoom) * .16; var quieto = Math.abs(meta - giro) < .0006 && Math.abs(zoomMeta - zoom) < .0006; if (quieto) { giro = meta; zoom = zoomMeta; }
        var lo = cu.piso - .1, hi = 1.74, al = hi - lo, t = Math.tan(cam.fov * Math.PI / 360), d = Math.max(al / 2 / t, .56 / t / cam.aspect) * 1.03 / zoom, cy = (lo + hi) / 2 + (zoom - 1) * .3;
        cam.position.set(Math.sin(giro) * d, cy + .16 / zoom, Math.cos(giro) * d); cam.lookAt(0, cy, 0); luces.rotation.y = giro; esc.environmentRotation.y = giro; toma = quieto && !sucio ? toma + 1 : 0; sucio = false; tirar(toma); if (!quieto || toma < TOMAS - 1) pedir();
      }
      function pedir() { if (!pedido && vivo) { pedido = true; requestAnimationFrame(cuadro); } }
      function pintar() { sucio = true; pedir(); }
      // Cada toma se dibuja aparte y se promedia con las anteriores: orillas lisas, tejido nítido y sombras blandas
      var TOMAS = CHICO ? 14 : 40, toma = 0, sucio = true, una = null, suma = null, plano = new T.Mesh(new T.PlaneGeometry(2, 2)), escP = new T.Scene(), camP = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); plano.frustumCulled = false; escP.add(plano);
      var VS = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', mSuma = new T.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: VS, fragmentShader: 'varying vec2 vU;uniform sampler2D t;void main(){gl_FragColor=min(texture2D(t,vU),vec4(24.));}', depthTest: false, depthWrite: false, toneMapped: false, transparent: true, blending: T.CustomBlending, blendSrc: T.ConstantAlphaFactor, blendDst: T.OneMinusConstantAlphaFactor });
      var mSale = new T.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: VS, fragmentShader: 'varying vec2 vU;uniform sampler2D t;void main(){vec4 c=texture2D(t,vU);gl_FragColor=vec4(c.rgb/max(c.a,.0001),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*c.a,c.a);}', depthTest: false, depthWrite: false, blending: T.NoBlending });
      function lienzos() {
        var v = ren.getDrawingBufferSize(new T.Vector2()); if (una && una.width === v.x && una.height === v.y) return; if (una) { una.dispose(); suma.dispose(); }
        una = new T.WebGLRenderTarget(v.x, v.y, { type: T.HalfFloatType, samples: 4 }); suma = new T.WebGLRenderTarget(v.x, v.y, { type: T.HalfFloatType, depthBuffer: false });
      }
      function tirar(n) {
        lienzos(); var a = (n * .754877666) % 1, b = (n * .569840291) % 1, c = n * 2.39996323;
        if (n) { cam.setViewOffset(ancho, alto, a - .5, b - .5, ancho, alto); var e = Math.sqrt((n + .5) / TOMAS); sol.position.set(-1.5 + Math.cos(c) * e * .38, 3.1 + Math.sin(c) * e * .3, 2.7 + Math.cos(c + 1) * e * .3); var al = Math.acos(1 - .97 * ((n + .5) / TOMAS)), fi = c; cielo.position.set(Math.sin(al) * Math.cos(fi) * 4, .9 + Math.cos(al) * 4, Math.sin(al) * Math.sin(fi) * 4); }
        else { cam.clearViewOffset(); sol.position.set(-1.5, 3.1, 2.7); cielo.position.set(.6, 3.6, 2.2); }
        ren.setRenderTarget(una); ren.setClearColor(0, 0); ren.clear(); ren.render(esc, cam);
        plano.material = mSuma; mSuma.uniforms.t.value = una.texture; mSuma.blendAlpha = 1 / (n + 1); ren.autoClear = false; ren.setRenderTarget(suma); ren.render(escP, camP);
        plano.material = mSale; mSale.uniforms.t.value = suma.texture; ren.setRenderTarget(null); ren.render(escP, camP); ren.autoClear = true;
      }
      var ob = new ResizeObserver(medir); ob.observe(caja);
      var ax = null; tela.style.touchAction = 'pan-y'; tela.style.cursor = 'grab';
      tela.addEventListener('pointerdown', function (e) { ax = e.clientX; tela.setPointerCapture(e.pointerId); });
      tela.addEventListener('pointermove', function (e) { if (ax === null) return; meta -= (e.clientX - ax) * .011; ax = e.clientX; pintar(); });
      ['pointerup', 'pointercancel'].forEach(function (n) { tela.addEventListener(n, function () { ax = null; }); });

      armarCuerpo(); armarBrazos(); medir();
      return {
        vestir: vestir,
        grupo: function (g) { if (g === grupo) return; grupo = g; ++turno; quitarRopa(); ponerCapas(mLino, []); ponerCapas(mPierna, []); armarCuerpo(); armarBrazos(); pintar(); },
        girar: function (g) { meta += g; pintar(); }, frente: function () { meta = Math.round(giro / (2 * Math.PI)) * 2 * Math.PI; pintar(); }, poner: function (g) { meta = giro = g; pintar(); },
        acercar: function (z) { zoomMeta = Math.min(2.6, Math.max(1, z === undefined ? (zoomMeta > 1.05 ? 1 : 2) : z)); pintar(); return zoomMeta > 1.05; },
        foto: function () { giro = meta; zoom = zoomMeta; for (var i = 0; i < TOMAS; i++) cuadro(); return tela.toDataURL('image/webp', .9); },
        destruir: function () { vivo = false; ob.disconnect(); quitarRopa(); if (una) { una.dispose(); suma.dispose(); } amb.dispose(); ren.dispose(); tela.remove(); }
      };
    });
  }

  function puede() { try { var c = document.createElement('canvas'); return !!(window.WebGL2RenderingContext && c.getContext('webgl2')); } catch (e) { return false; } }
  window.Maniqui = { crear: crear, puede: puede };
})();
