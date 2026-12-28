/* ==========================================================================
   El maniquí de la casa (three.js)
   Un busto antiguo de lino con manos y pies de madera. Cada prenda es la foto
   real recortada: se le da volumen, se le pone la espalda de su propia foto y
   se acomoda al cuerpo. Las capas se tapan entre sí como en la vida real.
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
  function conCapas(mat, interior, relieve, trama) {
    if (!VACIA) { VACIA = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); VACIA.needsUpdate = true; }
    var u = { cN: { value: 0 }, cCaja: { value: [new T.Vector4(), new T.Vector4(), new T.Vector4()] }, cTorso: { value: new T.Vector4(-9, 9, -9, 0) }, cCuello: { value: new T.Vector4(0, 9, 9, -9) }, cTecho: { value: 9 }, tRel: { value: relieve || 0 }, tTrama: { value: new T.Vector3().fromArray(trama || [0, 0, 0]) } };
    for (var i = 0; i < MAX; i++) u['cM' + i] = { value: VACIA };
    mat.userData.capas = u;
    mat.onBeforeCompile = function (s) {
      for (var k in u) s.uniforms[k] = u[k];
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo=(modelMatrix*vec4(position,1.)).xyz;');
      var q = ''; for (var j = 0; j < MAX; j++) q += 'if(cN>' + j + '){vec2 q=(vMundo.xy-cCaja[' + j + '].xy)/cCaja[' + j + '].zw;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec4 t=texture2D(cM' + j + ',q);if(t.g>.5||(vMundo.z<-.012&&t.r>.5))discard;}}\n';
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;uniform int cN;uniform vec4 cCaja[3];uniform vec4 cTorso;uniform vec4 cCuello;uniform float cTecho;uniform sampler2D cM0;uniform sampler2D cM1;uniform sampler2D cM2;')
        .replace('#include <map_fragment>', 'if(vMundo.y>cTecho||vMundo.y<cCuello.w)discard;\n' +
          // cTorso: costados y piso del torso (lo fajado o cubierto); si w=1 también se quitan las mangas. cCuello: bajo una prenda con mangas solo asoma el cuello
          'bool enT=vMundo.x>cTorso.x&&vMundo.x<cTorso.y;if(enT&&vMundo.y<cTorso.z)discard;if(!enT&&cTorso.w>.5)discard;if(abs(vMundo.x-cCuello.x)>cCuello.y&&vMundo.y>cCuello.z)discard;\n' + q + '#include <map_fragment>' + (interior ? '\nif(!gl_FrontFacing)diffuseColor.rgb*=.42;' : ''));
      // orilla lisa sin comerse la costura cuando la tela se ve de canto
      if (relieve) s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', 'float orilla=clamp(fwidth(diffuseColor.a),.02,.3);diffuseColor.a=smoothstep(.34,.34+orilla,diffuseColor.a);if(diffuseColor.a<.01)discard;');
      if (relieve) s.fragmentShader = s.fragmentShader.replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + RELIEVE).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=relieveTela(normal);');
    };
    return mat;
  }
  // La foto misma dice dónde está el hilo y dónde el pliegue: de ahí sale un relieve que reacciona a la luz al girar.
  // Dos escalas: el tejido (un par de puntos de la foto) y los dobleces (una decena).
  // Encima va la trama del hilo (tTrama: clase, fuerza, caída), que solo aparece de cerca: 1 tafetán, 2 sarga.
  var RELIEVE = 'uniform float tRel;uniform vec3 tTrama;float azar(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}' +
    'float ruido(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(azar(i),azar(i+vec2(1.,0.)),f.x),mix(azar(i+vec2(0.,1.)),azar(i+vec2(1.,1.)),f.x),f.y);}' +
    'float hilo(vec2 p){if(tTrama.x<1.5){vec2 q=p/.0022;vec2 c=floor(q),f=fract(q)-.5;float s=mod(c.x+c.y,2.);return (s<.5?cos(f.x*3.14)*.7+.3*cos(f.y*3.14):cos(f.y*3.14)*.7+.3*cos(f.x*3.14))*(.8+.4*azar(s<.5?vec2(c.x,1.):vec2(2.,c.y)));}float d=(p.x+p.y*1.15)/.0026;return (.5+.5*sin(d*6.283))*(.75+.5*ruido(p/.0016));}' +
    'float caida(vec2 p){vec2 q=vec2(p.x*17.+p.y*2.2,p.y*3.4);return ruido(q)*.65+ruido(q*vec2(1.9,2.3)+7.)*.35;}float luz(vec2 u,float l){return sqrt(dot(textureLod(map,u,l).rgb,vec3(.3,.5,.2))+.002);}\n' +
    'vec3 relieveTela(vec3 n){vec2 t=1./vec2(textureSize(map,0)),f=fwidth(vMapUv),e=max(t*1.1,f*.75);float l=max(0.,log2(max(f.x/t.x,f.y/t.y)));' +
    'vec2 a=vec2(luz(vMapUv+vec2(e.x,0.),l)-luz(vMapUv-vec2(e.x,0.),l),luz(vMapUv+vec2(0.,e.y),l)-luz(vMapUv-vec2(0.,e.y),l));' +
    'vec2 g=t*9.;float m=max(3.,l);vec2 b=vec2(luz(vMapUv+vec2(g.x,0.),m)-luz(vMapUv-vec2(g.x,0.),m),luz(vMapUv+vec2(0.,g.y),m)-luz(vMapUv-vec2(0.,g.y),m));' +
    'vec2 h=clamp(a*2.6,-.42,.42)+clamp(b*1.5,-.3,.3);vec3 x=(viewMatrix*vec4(1.,0.,0.,0.)).xyz,y=(viewMatrix*vec4(0.,1.,0.,0.)).xyz,d=x*h.x+y*h.y;'+
    'd*=tRel;if(tTrama.y>0.){vec2 p=vMundo.xy;float w=max(fwidth(p.x),fwidth(p.y)),k=tTrama.y*(1.-smoothstep(.0005,.0013,w)),s=.0004;if(k>0.)d+=(x*(hilo(p+vec2(s,0.))-hilo(p-vec2(s,0.)))+y*(hilo(p+vec2(0.,s))-hilo(p-vec2(0.,s))))*k;}' +
    'if(tTrama.z>0.){vec2 p=vMundo.xy+vec2(vMundo.z>0.?0.:3.,0.);float s=.004;d+=(x*(caida(p+vec2(s,0.))-caida(p-vec2(s,0.)))+y*(caida(p+vec2(0.,s))-caida(p-vec2(0.,s))))*tTrama.z;}d-=n*dot(d,n);return normalize(n-d);}\n';
  function ponerCapas(mat, capas, op) {
    var u = mat.userData.capas; op = op || {}; u.cN.value = Math.min(MAX, capas.length);
    capas.slice(0, MAX).forEach(function (c, i) { u['cM' + i].value = c.mascara; u.cCaja.value[i].set(c.x, c.y, c.w, c.h); });
    u.cTorso.value.set.apply(u.cTorso.value, op.torso || [-9, 9, -9, 0]); u.cCuello.value.set.apply(u.cCuello.value, (op.cuello || [0, 9, 9]).concat(op.suelo === undefined ? -9 : op.suelo)); u.cTecho.value = op.techo === undefined ? 9 : op.techo;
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
  function trazoEscote(x, w, h, m, e, holgura) {
    var cx = (m.cuello[0] + m.cuello[1]) / 2 * w, hw = e[0] * w * holgura, d = e[1] * h * holgura, i, t; x.beginPath(); x.moveTo(cx - hw, -4);
    for (i = 0; i <= 24; i++) { t = i / 24; x.lineTo(cx - hw * (1 - Math.pow(t, e[2])), d * t); } for (i = 24; i >= 0; i--) { t = i / 24; x.lineTo(cx + hw * (1 - Math.pow(t, e[2])), d * t); } x.lineTo(cx + hw, -4); x.closePath();
  }

  function volumen(px, w, h, m, zona, tipo) {
    var R = 116, C = Math.max(20, Math.round(R * w / h)), P = 14, W = C + 2 * P, H = R + 2 * P, N = W * H, d = new Uint8Array(N), x, y, k, i, j;
    var cob = new Float32Array(N), sw = w / C, sh = h / R, u, z0;
    for (y = 0; y < R; y++) for (x = 0; x < C; x++) { z0 = 0; for (j = 0; j < 3; j++) for (i = 0; i < 3; i++) { u = Math.floor((y + (j + .5) / 3) * sh) * w + Math.floor((x + (i + .5) / 3) * sw); if (px[u * 4 + 3] > 127) z0++; } cob[(y + P) * W + x + P] = z0 / 9; if (z0 > 4) d[(y + P) * W + x + P] = 1; }
    var o = d.slice(), arriba = function (cx) { for (var q = P; q < R + P; q++) if (o[q * W + cx + P]) return q; return -1; }, abajo = function (cx) { for (var q = R + P - 1; q >= P; q--) if (o[q * W + cx + P]) return q; return -1; };
    // bocas abiertas (cuello, puños, bastilla): se prolongan para que queden redondas y no cerradas
    var x0 = Math.round(m.x0 * C), x1 = Math.round(m.x1 * C);
    if (zona === 'piernas') { for (x = 0; x < C; x++) { i = arriba(x); if (i >= 0 && i < P + R * .1) for (y = 0; y < i; y++) d[y * W + x + P] = 1; i = abajo(x); if (i > P + R * .945) for (y = i; y < H; y++) d[y * W + x + P] = 1; } }
    else {
      for (x = Math.max(0, x0); x < Math.min(C, x1); x++) { i = abajo(x); if (i > P + R * .7) for (y = i; y < H; y++) d[y * W + x + P] = 1; }
      if (m.cuello) for (x = Math.floor(m.cuello[0] * C); x <= m.cuello[1] * C; x++) { i = arriba(x); if (i >= 0 && i < P + R * .3) for (y = 0; y < i; y++) d[y * W + x + P] = 1; }
      if (m.punos && tipo !== 'chaleco') m.punos.forEach(function (p, l) {
        var cx = p[0] * C + P, cy = p[1] * R + P, hx = (l ? .8 : .2) * C + P, hy = .12 * R + P, dx = cx - hx, dy = cy - hy, n = Math.hypot(dx, dy) || 1, r = Math.max(4, p[2] * C * .62), q = []; dx /= n; dy /= n;
        for (y = Math.max(0, Math.floor(cy - r)); y < Math.min(H, cy + r); y++) for (x = Math.max(0, Math.floor(cx - r)); x < Math.min(W, cx + r); x++) if (o[y * W + x] && cob[y * W + x] > .9) q.push([x, y]);
        for (k = 1; k < P; k++) q.forEach(function (v) { var a = Math.round(v[0] + dx * k), b = Math.round(v[1] + dy * k); if (a > 0 && a < W && b > 0 && b < H) d[b * W + a] = 1; });
      });
    }
    // Mangas pegadas al cuerpo en la foto: se marca el pliegue entre manga y torso para que cada una tenga su propio volumen
    var pliegue = new Float32Array(N).fill(1);
    if (zona !== 'piernas' && m.pegada) [m.x0, m.x1].forEach(function (q, l) {
      var yf = Math.min(R - 1, Math.round((m.pegada + .02) * R)), ya = Math.round(R * .3); for (y = ya; y < yf; y++) { var t = (yf - y) / (yf - ya), cx = q * C + (l ? -1 : 1) * t * t * C * .045 + P, k = suave(0, .6, 1 - t); for (x = Math.floor(cx - 5); x < cx + 6; x++) pliegue[(y + P) * W + x] = Math.min(pliegue[(y + P) * W + x], 1 - .9 * k * Math.exp(-Math.pow((x + .5 - cx) / 1.7, 2))); if (t < .86) d[(y + P) * W + Math.round(cx - .5)] = 0; }
    });
    // Tela inflada: se resuelve una membrana sobre la silueta; en un tubo de radio a da justo a² - x²
    var f = new Float32Array(N), v, om = 1.92, it;
    for (it = 0; it < 210; it++) for (y = 0; y < H; y++) for (i = y * W + 1, x = 1; x < W - 1; x++, i++) if (d[i]) { v = ((y ? f[i - W] : f[i + W]) + (y < H - 1 ? f[i + W] : f[i - W]) + f[i - 1] + f[i + 1] + 1) / 4; f[i] += om * (v - f[i]); }
    var borrar = function (S, veces) { var Q = new Float32Array(N), n; for (n = 0; n < veces; n++) { for (y = 0; y < H; y++) for (x = 0; x < W; x++) { v = 0; for (j = -1; j < 2; j++) for (i = -1; i < 2; i++) v += S[Math.min(H - 1, Math.max(0, y + j)) * W + Math.min(W - 1, Math.max(0, x + i))] * (i ? 1 : 2) * (j ? 1 : 2); Q[y * W + x] = v / 16; } var z = S; S = Q; Q = z; } return S; };
    for (i = 0; i < N; i++) { f[i] *= 2 * pliegue[i]; }
    var ext = function (q) { return q >= 0 && q < N && d[q] && !o[q]; };       // junto a una boca abierta la tela no cierra: ahí termina en bastilla
    // en la boca la silueta sigue derecha: cada renglón añadido copia la cobertura del vecino, así los costados cierran hasta la mera bastilla
    for (i = W; i < N; i++) if (d[i] && (!o[i] || ext(i + W)) && d[i - W]) cob[i] = Math.max(cob[i], cob[i - W]);
    for (i = N - W - 1; i >= 0; i--) if (d[i] && (!o[i] || ext(i - W)) && d[i + W]) cob[i] = Math.max(cob[i], cob[i + W]);
    var S = borrar(f, 3), D = borrar(cob, 2);      // la orilla cierra justo donde termina la tela
    for (i = 0; i < N; i++) S[i] *= Math.min(1, Math.max(0, (D[i] - .45) * 5));   // las dos caras se juntan antes de la orilla, como una costura
    return { S: S, D: D, W: W, H: H, P: P, C: C, R: R };
  }

  function geometria(vol, caja, lado, op) {
    var C = vol.C, R = vol.R, W = vol.W, H = vol.H, P = vol.P, S = vol.S, D = vol.D, esc = caja.h / R, pos = [], uv = [], co = [], ix = [], x, y, nx = C + 1, ny = R + 1;
    var h = function (a, b) { return S[Math.min(H - 1, Math.max(0, b)) * W + Math.min(W - 1, Math.max(0, a))]; };
    var hd = function (a, b) { return D[Math.min(H - 1, Math.max(0, b)) * W + Math.min(W - 1, Math.max(0, a))]; };
    for (y = 0; y < ny; y++) for (x = 0; x < nx; x++) {
      var a = x + P, b = y + P, c = (h(a, b) + h(a - 1, b) + h(a, b - 1) + h(a - 1, b - 1)) / 4;
      var gx = (h(a, b) + h(a, b - 1) - h(a - 1, b) - h(a - 1, b - 1)) / 2, gy = (h(a, b) + h(a - 1, b) - h(a, b - 1) - h(a - 1, b - 1)) / 2, g = Math.hypot(gx, gy) / 2, rad = Math.sqrt(c + g * g) || 1e-6, s = Math.min(1, g / rad);
      var am = rad * esc, prof = am / Math.sqrt(1 + Math.pow(am / .165, 2)), z = c > 0 ? prof * Math.cos(s * Math.PI / 2) : 0;
      var ab = c > 0 && g > 1e-5 ? rad * .4 * (Math.sin(s * Math.PI / 2) - s) / (2 * g) : 0;     // la tela se reparte sobre el volumen: así el estampado no se estira en los costados
      // la orilla de la malla se corre hasta la silueta exacta: ahí se juntan el frente y la espalda, sin rendijas
      var xo = x, yo = y, q1 = hd(a, b), q2 = hd(a - 1, b), q3 = hd(a, b - 1), q4 = hd(a - 1, b - 1), dv = (q1 + q2 + q3 + q4) / 4;
      if (dv < .5) { z = 0; c = 0; ab = 0; var dx = (q1 + q3 - q2 - q4) / 2, dy = (q1 + q2 - q3 - q4) / 2, dn = Math.hypot(dx, dy); if (dn > .04) { var co2 = Math.min(1.8, (.5 - dv) / dn); xo = x + dx / dn * co2; yo = y + dy / dn * co2; } }
      var X = caja.x + (xo - gx * ab * 1) / C * caja.w, Y = caja.y + caja.h - (yo - gy * ab) / R * caja.h;
      if (op.deforma) { var q = op.deforma(X, Y, z); X = q[0]; z = q[1]; }
      var ho = c > 0 ? op.holgura * Math.min(1, z / .02) : 0;
      var cose = -.0004;                    // apenas separadas en la costura: la de enfrente siempre queda enfrente
      pos.push(X, Y, (lado > 0 ? z + ho - cose : -(z * .9 + ho - cose)) + adelante(X, Y) + op.fondo); uv.push(xo / C, 1 - yo / R); var ao = c > 0 ? .7 + .3 * suave(0, .055, z) : .7; co.push(ao, ao, ao);
    }
    for (y = 0; y < R; y++) for (x = 0; x < C; x++) {
      if (!op.usa(x, y)) continue; var i = y * nx + x; if (lado > 0) ix.push(i, i + nx, i + 1, i + 1, i + nx, i + nx + 1); else ix.push(i, i + 1, i + nx, i + 1, i + nx + 1, i + nx);
    }
    var ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); ge.setAttribute('color', new T.Float32BufferAttribute(co, 3)); ge.setIndex(ix); ge.computeVertexNormals(); return ge;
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
      if (abajo.length > h * .012) { m.x0 = mediana(abajo.map(function (k) { return k[1]; })); m.x1 = mediana(abajo.map(function (k) { return k[2]; })); m.pegada = abajo[0][0]; } else if (m.x1 - m.x0 > .86) { m.x0 = .17; m.x1 = .83; m.pegada = bast; }
      if (m.pegada < .45) delete m.pegada;
      if (m.pegada) { var ar = L.filter(function (k) { return k[0] > m.pegada - .07 && k[0] < m.pegada - .012; }); if (ar.length) { var l0 = mediana(ar.map(function (k) { return k[1]; })), l1 = mediana(ar.map(function (k) { return k[2]; })); if (m.x0 - l0 > .05 && l1 - m.x1 > .05) { m.punos = [[(l0 + m.x0) / 2, m.pegada, m.x0 - l0], [(l1 + m.x1) / 2, m.pegada, l1 - m.x1]]; delete m.corta; } } if (m.corta) delete m.corta; }
    }
    return m;
  }
  var memoria = new Map();
  // Prepara fotos, máscaras y volumen de una prenda en un color (se guarda para no repetirlo)
  function preparar(p, color) {
    var k = color.frente; if (memoria.has(k)) return memoria.get(k);
    var pr = Promise.all([fotoPrenda(color.frente), color.espalda ? fotoPrenda(color.espalda).catch(function () { return null; }) : null]).then(function (im) {
      var f0 = im[0], ha = Math.min(BASE, f0.naturalHeight), wa = Math.max(1, Math.round(f0.naturalWidth * ha / f0.naturalHeight)), med = lienzo(wa, ha), xq = med.getContext('2d', { willReadFrequently: true }); xq.imageSmoothingQuality = 'high'; xq.drawImage(f0, 0, 0, wa, ha);      // las medidas se toman en chico
      var h = Math.min(ALTO, f0.naturalHeight), w = Math.max(1, Math.round(f0.naturalWidth * h / f0.naturalHeight)), f = lienzo(w, h), xf = f.getContext('2d'); xf.imageSmoothingQuality = 'high'; xf.drawImage(f0, 0, 0, w, h);
      var m, c = lienzo(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(f, 0, 0);
      var px = xq.getImageData(0, 0, wa, ha).data, r = { w: w, h: h }, e = p.medidas && p.medidas.escote, y;
      m = r.m = sanear(color.medidas, px, wa, ha, p); r.bastilla = m.bastilla || 1; r.patas = p.zona === 'piernas' || p.zona === 'entero' ? patas(px, wa, ha) : null;
      var cm = lienzo(w, h), xm = cm.getContext('2d', { willReadFrequently: true }); xm.drawImage(f, 0, 0); xm.globalCompositeOperation = 'source-in'; xm.fillStyle = '#fff'; xm.fillRect(0, 0, w, h);
      var solida = lienzo(w, h); solida.getContext('2d').drawImage(cm, 0, 0);
      if (e && m.cuello && p.medidas.cuello !== 'alto' && p.zona !== 'piernas') { xm.globalCompositeOperation = 'destination-out'; trazoEscote(xm, w, h, m, e, 1.05); xm.fill(); r.abierto = true; }
      var sobreNegro = function (q) { var n = lienzo(w, h), z = n.getContext('2d'); z.fillStyle = '#000'; z.fillRect(0, 0, w, h); z.drawImage(q, 0, 0); return n; };
      r.mFrente = dosMascaras(solida, cm, w, h); r.mEspalda = sobreNegro(solida); r.tFrente = extender(limpiarOrilla(c));
      var ce = lienzo(w, h), xe = ce.getContext('2d');
      if (im[1]) {                             // la espalda se ajusta renglón por renglón a la silueta del frente
        var t = lienzo(w, h), xt = t.getContext('2d'); xt.imageSmoothingQuality = 'high'; xt.translate(w, 0); xt.scale(-1, 1); xt.drawImage(im[1], 0, 0, w, h);
        var tm = lienzo(wa, ha), xm2 = tm.getContext('2d', { willReadFrequently: true }); xm2.imageSmoothingQuality = 'high'; xm2.drawImage(t, 0, 0, wa, ha);
        var A = extremos(xm2.getImageData(0, 0, wa, ha).data, wa, ha), B = extremos(px, wa, ha), kx = w / wa, ky = h / ha, en = function (V, y) { var q = Math.min(ha - 1, Math.max(0, (y + .5) / ky - .5)), i = Math.floor(q), a = V[i], b = V[Math.min(ha - 1, i + 1)]; return (a < 0 || b < 0 ? a : a + (b - a) * (q - i)) * kx; };
        for (y = 0; y < h; y++) { var a0 = en(A[0], y), a1 = en(A[1], y), b0 = en(B[0], y), b1 = en(B[1], y); if (a1 - a0 > 3 && b1 - b0 > 3) xe.drawImage(t, a0, y, a1 - a0, 1, b0, y, b1 - b0, 1.6); }
      } else {                                 // sin foto de espalda: la misma tela, sin repetir botones ni estampado del centro
        xe.drawImage(f, 0, 0); if (p.zona !== 'piernas') { var a = m.x0 * w, b = m.x1 * w, q = (b - a) * .3; for (y = 0; y < 2; y++) { xe.save(); xe.beginPath(); xe.rect(y ? (a + b) / 2 : a + q, 0, (b - a) / 2 - q + .5, h); xe.clip(); if (y) xe.drawImage(f, a + q * .15, h * .1, q * .85, h * .9, (a + b) / 2, h * .1, (b - a) / 2 - q, h * .9); else xe.drawImage(f, b - q, h * .1, q * .85, h * .9, a + q, h * .1, (b - a) / 2 - q, h * .9); xe.restore(); } }
      }
      if (!im[1] && e && m.cuello && p.zona !== 'piernas') {      // sin foto de espalda: el hueco del cuello (con su etiqueta) se cubre con la misma tela
        var ec = (m.cuello[0] + m.cuello[1]) / 2 * w, eh = e[0] * w * 1.25, ed = Math.min(h * .105, e[1] * h * 1.25), de = ed + h * .02; xe.save(); xe.globalCompositeOperation = 'source-atop'; xe.beginPath(); xe.rect(ec - eh, 0, eh * 2, ed); xe.clip(); xe.drawImage(f, m.x0 * w + (m.x1 - m.x0) * w * .06, de, eh * .8, ed * .8, ec - eh, 0, eh * 2, ed); xe.restore();
      }
      r.tEspalda = extender(limpiarOrilla(ce)); r.vol = volumen(px, wa, ha, m, p.zona, p.tipo);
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
      S = corto ? Math.sqrt(porAncho * porAlto) : Math.min(porAlto * 1.0, Math.max(porAlto * .93, porAncho)); top = CINTURA + .02; cx = (m.x0 + m.x1) / 2;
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
      var ren = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!opciones.fotos }); ren.setPixelRatio(CHICO ? Math.min(2, devicePixelRatio || 1) : 2); ren.toneMapping = T.NeutralToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap;
      var tela = ren.domElement; tela.setAttribute('aria-hidden', 'true'); tela.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; if (getComputedStyle(caja).position === 'static') caja.style.position = 'relative'; caja.appendChild(tela);
      var esc = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, .5, 20), luces = new T.Group(); esc.add(luces);
      esc.add(new T.HemisphereLight('#fffdf8', '#a3968a', .8));
      var sol = new T.DirectionalLight('#fffaf0', 1.6); sol.position.set(-1.5, 3.1, 2.7); sol.castShadow = true; sol.shadow.mapSize.set(CHICO ? 1024 : 2048, CHICO ? 1024 : 2048); sol.shadow.camera.left = -1; sol.shadow.camera.right = 1; sol.shadow.camera.top = 1.4; sol.shadow.camera.bottom = -1.3; sol.shadow.camera.far = 8; sol.shadow.bias = -.0012; sol.shadow.normalBias = .02; sol.shadow.radius = 5; luces.add(sol, sol.target); sol.target.position.set(0, .9, 0);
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

      function mano(s, x, y, dx, dy) {          // mano de madera articulada, en la dirección de la manga
        var g = new T.Group(), e = cu.ancho, i; var palma = malla(new T.SphereGeometry(1, 20, 16), mMad); palma.scale.set(.017, .047, .036); palma.position.y = -.046; g.add(palma);
        var mu = malla(new T.SphereGeometry(.021, 16, 12), mMad); mu.position.y = -.002; g.add(mu);
        for (i = 0; i < 4; i++) { var de = new T.Group(); de.position.set(0, -.082, (i - 1.5) * -.0162); var l = [.03, .035, .033, .026][i], f1 = malla(new T.CapsuleGeometry(.0082, l, 5, 10), mMad); f1.position.y = -l / 2 - .003; de.add(f1); var d2 = new T.Group(); d2.position.y = -l - .009; d2.rotation.z = -s * .35; var f2 = malla(new T.CapsuleGeometry(.0074, l * .72, 5, 10), mMad); f2.position.y = -l * .36 - .004; d2.add(f2); de.add(d2); de.rotation.z = -s * (.16 + i * .05); g.add(de); }
        var pu = new T.Group(); pu.position.set(-s * .006, -.03, .03); var p1 = malla(new T.CapsuleGeometry(.0092, .036, 5, 10), mMad); p1.position.y = -.02; pu.add(p1); pu.rotation.x = -.55; pu.rotation.z = -s * .2; g.add(pu);
        g.position.set(x, y, adelante(x, y)); g.rotation.z = Math.atan2(dx, -dy) * .8; g.rotation.x = -.18; g.scale.setScalar(e > 1.1 ? .95 : 1); return g;
      }
      // Brazos: siguen la manga de la prenda más larga; sin manga caen naturales
      function armarBrazos() {
        vaciar(brazos); if (puesto.some(function (q) { return q.peto; })) return;          // con peto el busto va sin brazos
        var con = puesto.filter(function (q) { return q.punos; }).sort(function (a, b) { return (a.corta ? 1 : 0) - (b.corta ? 1 : 0) || (b.z === 'capa' ? 1 : 0) - (a.z === 'capa' ? 1 : 0); })[0];
        [-1, 1].forEach(function (s, l) {
          var k = cu.ancho, hx = s * .172 * k, hy = 1.405, larga = con && !con.corta, x = s * .3 * k, y = .87, ex = s * .245 * k, ey = 1.13;
          if (con) { var p = con.punos[l]; if (larga) { x = p[0]; y = p[1]; ex = hx + (x - hx) * .5 + s * .008; ey = (hy + y) / 2; } else { var dx = p[0] - hx, dy = p[1] - hy, n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n; if (dy > -.5) { dy = -.5; dx = s * .86; } ex = hx + dx * .28; ey = hy + dy * .28; x = ex + dx * .2 + s * .0; y = ey - .25; } }
          var vx = x - ex, vy = y - ey, m = Math.hypot(vx, vy) || 1; vx /= m; vy /= m;
          var an = function (t, r, rz) { var a = t < .5 ? [hx + (ex - hx) * t * 2, hy + (ey - hy) * t * 2] : [ex + (x - ex) * (t * 2 - 1), ey + (y - ey) * (t * 2 - 1)]; return [a[0], a[1], adelante(a[0], a[1]) - .004, r * k, (rz || r) * k]; };
          var A = larga ? [an(.84, .026), an(.93, .025), an(1, .023)] : [an(0, .05, .056), an(.1, .052, .056), an(.3, .046, .048), an(.5, .04, .042), an(.62, .039, .041), an(.82, .031), an(1, .023)];
          if (larga) { x += vx * .006; y += vy * .006; } else { var ho = malla(new T.SphereGeometry(.0535 * k, 24, 16), mLino); ho.position.set(hx, hy, -.004); ho.scale.set(.96, 1, 1.04); brazos.add(ho); }
          brazos.add(tubo(A.reverse(), 18, mLino)); brazos.add(mano(s, x, y, vx, vy));
        });
      }

      function quitarRopa() { puesto.forEach(function (q) { q.mallas.forEach(function (m) { ropa.remove(m); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); if (m.customDepthMaterial) m.customDepthMaterial.dispose(); }); q.mascara.dispose(); q.mascaraE.dispose(); }); puesto = []; }

      function vestir(que, op) {                 // que: {torso|capa|piernas|entero: {p, color}}
        op = op || {}; var mio = ++turno, zonas = ['piernas', 'entero', 'torso', 'capa'].filter(function (z) { return que[z] && que[z].color && que[z].color.medidas; });
        return Promise.all(zonas.map(function (z) { return preparar(que[z].p, que[z].color); })).then(function (rs) {
          if (mio !== turno || !vivo) return false; quitarRopa(); var fajada = !!op.fajada && que.piernas && que.torso, dat = {};
          zonas.forEach(function (z, i) {
            var p = que[z].p, r = rs[i], c = ubicar(p, r, cu), m = r.m, q = { z: z, p: p, r: r, caja: c, mascara: textura(r.mFrente), mascaraE: textura(r.mEspalda) };
            q.lados = [c.x + m.x0 * c.w, c.x + m.x1 * c.w]; q.corta = !!m.corta; q.hem = c.y + c.h * (1 - r.bastilla); q.top = c.y + c.h;
            q.peto = z === 'entero' && /peto|overol|tirante/i.test(p.nombre); if (m.punos && p.tipo !== 'chaleco' && !q.peto) q.punos = m.punos.map(function (u) { return [c.x + u[0] * c.w, c.y + c.h * (1 - u[1])]; });
            dat[z] = q; puesto.push(q);
          });
          var pi = dat.piernas, medio = pi ? (pi.lados[1] - pi.lados[0]) / 2 : .19;
          puesto.forEach(function (q) {
            var vol = q.r.vol, W = vol.W, P = vol.P, S = vol.S, px = null, cx = q.r.mEspalda, me = lienzo(vol.C + 1, vol.R + 1), xm = me.getContext('2d', { willReadFrequently: true }); xm.drawImage(cx, 0, 0, vol.C, vol.R); px = xm.getImageData(0, 0, vol.C + 1, vol.R + 1).data;
            var hay = function (a, b) { for (var j = -1; j < 2; j++) for (var i = -1; i < 2; i++) { var u = a + i, v = b + j; if (u >= 0 && v >= 0 && u < vol.C && v < vol.R && px[(v * (vol.C + 1) + u) * 4] > 8) return true; } return false; };
            var op2 = { usa: hay, holgura: { piernas: .002, entero: .004, torso: .008, capa: .02 }[q.z], fondo: 0 };
            if (fajada && q.z === 'torso') { var mt = (q.lados[1] - q.lados[0]) / 2; op2.deforma = function (X, Y, z) { if (Math.abs(X) > mt * 1.02) return [X, z]; var t = suave(CINTURA + .13, CINTURA + .005, Y) * .96, f = 1 + (medio * .97 / mt - 1) * t; return [X * f, z * (1 - .12 * t)]; }; }
            // debajo de otra prenda, el cuello de la camisa se abotona: se ciñe al cuello del maniquí en lugar de abrirse
            if (q.z === 'torso' && dat.capa && q.r.m.cuello) {
              var K0 = dat.capa, antes = op2.deforma, hc = (q.r.m.cuello[1] - q.r.m.cuello[0]) / 2 * q.caja.w, xc = q.caja.x + (q.r.m.cuello[0] + q.r.m.cuello[1]) / 2 * q.caja.w;
              var RC = .0685, fc = Math.min(1, RC / hc);
              op2.deforma = function (X, Y, z) {
                if (antes) { var v = antes(X, Y, z); X = v[0]; z = v[1]; }
                var k = K0.punos ? suave(1.41, 1.455, Y) : suave(1.45, 1.485, Y) * (1 - suave(hc * 1.15, hc * 1.8, Math.abs(X - xc))); if (k <= 0) return [X, z];
                var X2 = X + k * (Math.max(-RC, Math.min(RC, (X - xc) * fc)) - X), zc = Math.sqrt(Math.max(0, RC * RC - X2 * X2)); return [X2, z + k * (Math.min(zc * 1.12, Math.max(z, zc)) - z)];
              };
            }
            q.mallas = [1, -1].map(function (l) {
              var ma = conCapas(new T.MeshPhysicalMaterial(Object.assign({ map: textura(l > 0 ? q.r.tFrente : q.r.tEspalda, true), alphaMap: l > 0 ? q.mascara : q.mascaraE, alphaTest: .5, alphaToCoverage: true, side: T.DoubleSide, vertexColors: true }, acabado(q.p, q.r))), true, 1 - .6 * Math.min(1, q.r.estampado), trama(q.p));
              ma.alphaToCoverage = true; var g = geometria(vol, q.caja, l, op2), o = malla(g, ma); o.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, alphaMap: ma.alphaMap, alphaTest: .5, side: T.DoubleSide }); ropa.add(o); return o;
            });
          });
          // quién tapa a quién
          var capa = function (q) { return { mascara: q.mascara, x: q.caja.x, y: q.caja.y, w: q.caja.w, h: q.caja.h }; };
          puesto.forEach(function (q) {
            var enc = [], op = {}, K = dat.capa;
            if (K && q !== K) enc.push(capa(K));
            if (q === dat.torso) {
              var piso = -9; if (fajada) { enc.push(capa(dat.piernas)); piso = CINTURA - .02; }
              if (K) { piso = Math.max(piso, dat.piernas ? Math.min(K.hem + .015, CINTURA - .02) : K.hem - .035); if (K.punos) op.cuello = [0, .083, K.hem + .02]; }
              op.torso = [q.lados[0] - .004, q.lados[1] + .004, piso, K && K.punos ? 1 : 0];
              if (K && K.punos) op.torso = [Math.max(op.torso[0], K.lados[0] + .006), Math.min(op.torso[1], K.lados[1] - .006), piso, 1];
            }
            if (q === dat.torso && op.torso[2] > -9) op.suelo = Math.min.apply(null, [op.torso[2]].concat((q.punos || []).map(function (u) { return u[1] - .012; })));      // ni las puntas de la camisa asoman por fuera del pantalón
            if (q === dat.piernas && dat.torso && !fajada && !K) enc.push(capa(dat.torso));
            q.mallas.forEach(function (o) { ponerCapas(o.material, enc, op); });
          });
          var todas = puesto.slice().reverse().map(capa); if (todas.length > MAX) todas.length = MAX; ponerCapas(mLino, todas); ponerCapas(mMad, []);
          // las piernas del maniquí se acomodan a la bastilla del pantalón y solo se ven de ahí para abajo
          var ab = dat.piernas || dat.entero, tp = ab ? ab.caja.y + .05 : 9; ponerCapas(mPierna, [], { techo: ab && ab.r.patas ? tp : 9 }); if (!ab || !ab.r.patas) ponerCapas(mPierna, todas);
          cuerpo.lados.forEach(function (g, l) { g.position.x = ab && ab.r.patas ? ab.caja.x + ab.r.patas[l] * ab.caja.w - g.userData.x : 0; });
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
        cam.position.set(Math.sin(giro) * d, cy + .16 / zoom, Math.cos(giro) * d); cam.lookAt(0, cy, 0); luces.rotation.y = giro; esc.environmentRotation.y = giro; ren.render(esc, cam); if (!quieto) pintar();
      }
      function pintar() { if (!pedido && vivo) { pedido = true; requestAnimationFrame(cuadro); } }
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
        foto: function () { cuadro(); return tela.toDataURL('image/webp', .9); },
        destruir: function () { vivo = false; ob.disconnect(); quitarRopa(); amb.dispose(); ren.dispose(); tela.remove(); }
      };
    });
  }

  function puede() { try { var c = document.createElement('canvas'); return !!(window.WebGL2RenderingContext && c.getContext('webgl2')); } catch (e) { return false; } }
  window.Maniqui = { crear: crear, puede: puede };
})();
