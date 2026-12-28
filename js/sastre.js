/* ==========================================================================
   El Sastre: consejero de la casa.
   Trabaja con reglas de sastrería (color, estampado, formalidad y clima) sobre
   el inventario real de la tienda. No inventa prendas, precios ni existencias.
   Corre en el navegador: no manda a ningún lado lo que escribe el cliente.
   ========================================================================== */
(function () {
  'use strict';
  function normal(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

  /* ---------- Color (OKLCH: distancias parecidas a como las ve el ojo) ---------- */
  var memo = {};
  function lch(hex) {
    if (memo[hex]) return memo[hex];
    var c = [1, 3, 5].map(function (i) { var v = parseInt(hex.substr(i, 2), 16) / 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    var l = Math.cbrt(.4122214708 * c[0] + .5363325363 * c[1] + .0514459929 * c[2]), m = Math.cbrt(.2119034982 * c[0] + .6806995451 * c[1] + .1073969566 * c[2]), s = Math.cbrt(.0883024619 * c[0] + .2817188376 * c[1] + .6299787005 * c[2]);
    var L = .2104542553 * l + .793617785 * m - .0040720468 * s, a = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, b = .0259040371 * l + .7827717662 * m - .808675766 * s;
    return (memo[hex] = { L: L, a: a, b: b, C: Math.hypot(a, b), h: (Math.atan2(b, a) * 180 / Math.PI + 360) % 360 });
  }
  function tonoBase(c) {                       // el tono de una prenda: primero lo que dice la foto; si no, el nombre del color
    var q = c.paleta && c.paleta[0]; if (q) return q[0];
    return (window.COLORES || {})[normal(c.nombre)] || '#8b8d90';
  }
  function familia(x) {
    if (x.C < .032) return x.L > .86 ? 'blanco' : x.L < .32 ? 'negro' : 'gris';
    if (x.h > 225 && x.h < 300 && x.L < .37) return 'marino';
    if (x.h > 35 && x.h < 105 && x.C < .1) return x.L > .72 ? 'beige' : 'cafe';
    if (x.h < 20 || x.h > 345) return x.L < .4 ? 'vino' : x.L > .72 ? 'rosa' : 'rojo';
    if (x.h < 45) return x.L < .38 ? 'vino' : 'rojo'; if (x.h < 75) return 'naranja'; if (x.h < 112) return 'amarillo'; if (x.h < 175) return x.C < .09 && x.L < .6 ? 'olivo' : 'verde'; if (x.h < 215) return 'turquesa'; if (x.h < 290) return x.L > .72 ? 'cielo' : 'azul'; return 'morado';
  }
  var NEUTROS = { blanco: 1, negro: 1, gris: 1, marino: 1, beige: 1, cafe: 1 };
  var DECIR = { blanco: 'blanco', negro: 'negro', gris: 'gris', marino: 'azul marino', beige: 'beige', cafe: 'café', vino: 'vino', rosa: 'rosa', rojo: 'rojo', naranja: 'naranja', amarillo: 'amarillo', olivo: 'olivo', verde: 'verde', turquesa: 'turquesa', cielo: 'azul cielo', azul: 'azul', morado: 'morado' };
  // Parejas que la sastrería da por buenas (o por malas) desde siempre
  var CLASICAS = { 'blanco|marino': .1, 'beige|marino': .1, 'cafe|cielo': .1, 'cafe|marino': .06, 'gris|vino': .1, 'cielo|marino': .1, 'cielo|gris': .08, 'beige|olivo': .1, 'marino|vino': .08, 'cafe|olivo': .05, 'marino|rosa': .08, 'gris|rosa': .08, 'beige|azul': .06, 'beige|vino': .07, 'blanco|gris': .05, 'marino|mostaza': .06, 'negro|vino': .05, 'cafe|negro': -.28, 'marino|negro': -.3, 'gris|cafe': -.1, 'cafe|gris': -.1, 'rojo|verde': -.2, 'rojo|rosa': -.1, 'morado|verde': -.12 };
  function par(ha, hb) {
    var a = lch(ha), b = lch(hb), fa = familia(a), fb = familia(b), dL = Math.abs(a.L - b.L), v, por;
    var na = NEUTROS[fa], nb = NEUTROS[fb], dh = Math.abs(a.h - b.h); if (dh > 180) dh = 360 - dh;
    if (na && nb) { v = fa === fb ? (dL < .06 ? .62 : .56 + Math.min(.2, dL)) : .62 + Math.min(.28, dL * .5); por = dL > .3 ? 'contraste' : 'neutros'; }
    else if (na || nb) { v = .76 + Math.min(.12, dL * .25); por = 'neutro'; }
    else if (dh < 28) { v = dL > .14 ? .78 : .5; por = 'tono'; }
    else if (dh < 62) { v = .66; por = 'vecinos'; }
    else if (dh > 148) { v = Math.min(a.C, b.C) < .09 ? .74 : .46; por = 'opuestos'; }
    else { v = Math.min(a.C, b.C) < .06 ? .62 : .42; por = 'libre'; }
    return { v: v + (CLASICAS[fa + '|' + fb] || CLASICAS[fb + '|' + fa] || 0), por: por, fa: fa, fb: fb };
  }
  function estampada(c) { return (c.estampado || 0) > .42 || ((c.paleta || [])[1] && c.paleta[1][1] > .22); }

  /* ---------- Reglas de conjunto ---------- */
  function precio(p) { return window.Tienda.precios(p).hoy; }
  function rebaja(p) { return window.Tienda.precios(p).baja; }
  function disponible(p) { return !(p.existencias === 0 && p.entrega !== 'pedido'); }
  function buscarColor(c, pide) {              // qué tanto se parece un color al que pidió el cliente (0 a 1)
    var n = normal(c.nombre), k = normal(pide); if (n === k || n.split(/[\s/]+/).indexOf(k) > -1 || n.indexOf(k) === 0) return 1;
    var h = (window.COLORES || {})[k]; if (!h) return 0; var a = lch(h), b = lch(tonoBase(c)), fa = familia(a), fb = familia(b);
    var d = Math.hypot((a.L - b.L) * .8, a.a - b.a, a.b - b.b); return fa === fb && d < .2 ? .9 - d : d < .075 ? .7 : 0;
  }
  function puntosPrenda(p, c, q) {
    var v = 0, f = q.formal;
    v -= Math.abs((p.formal === undefined ? 2 : p.formal) - f) * .26; if (f >= 4 && (p.formal || 0) < 3) v -= .6;
    if (q.clima === 'frio') v += p.clima === 'frio' ? .2 : p.clima === 'calor' ? -.35 : 0;
    if (q.clima === 'calor') v += p.clima === 'calor' ? .22 : p.clima === 'frio' ? -.6 : 0;
    if (q.colores.length) v += Math.max.apply(null, q.colores.map(function (k) { return buscarColor(c, k); })) * .8;
    if (q.no.some(function (k) { return buscarColor(c, k) > .5; })) v -= 3;
    if (q.tipos.indexOf(p.tipo) > -1) v += 1.2;
    if (rebaja(p)) v += q.ofertas ? .5 : .05; if (c.medidas) v += p.zona === 'piernas' ? 1 : .45;     // de preferencia, lo que el maniquí puede mostrar
    if (disponible(p)) v += .02;
    if (/smoking|esmoquin|etiqueta|paloma/.test(normal(p.nombre)) && f < 5) v -= .7;
    if (f >= 4 && p.zona === 'torso' && p.depto === 'caballero' && !q.colores.length) {   // en lo formal manda la camisa clara
      var x = lch(tonoBase(c)); v += x.L > .85 ? .3 : x.L > .72 && x.C < .09 ? .2 : x.C > .1 || x.L < .5 ? (f >= 5 ? -.7 : -.35) : 0;
    }
    if (f >= 5 && /cardigan|sueter|sudadera|chamarra/.test(p.tipo) && q.tipos.indexOf(p.tipo) < 0) v -= 1.2;   // a una gala se va de saco o chaleco
    return v + Math.random() * .16;
  }
  function candidatas(zona, q, n) {
    var L = [];
    (window.PRODUCTOS || []).forEach(function (p) {
      if (p.zona !== zona || p.depto !== q.depto || !disponible(p) || (q.max && precio(p) > q.max) || q.vistos[p.id] || (q.marca && p.marca !== q.marca)) return;
      if (q.talla && p.tallas && p.tallas.length && !p.tallas.some(function (t) { return normal(t) === normal(q.talla); })) return;
      var mejores = p.colores.filter(function (c) { return c.frente; }).map(function (c) { return { p: p, c: c, h: tonoBase(c), v: puntosPrenda(p, c, q), e: estampada(c) }; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 3);
      L.push.apply(L, mejores);
    });
    return L.sort(function (a, b) { return b.v - a.v; }).slice(0, n);
  }
  function conjuntos(q, n) {
    var tor = candidatas('torso', q, 46), cap = candidatas('capa', q, 34), pie = candidatas('piernas', q, 30), T0 = q.fijo;
    if (T0) { var x = { p: T0.p, c: T0.c, h: tonoBase(T0.c), v: 2, e: estampada(T0.c) }; if (T0.p.zona === 'torso') tor = [x]; else if (T0.p.zona === 'capa') cap = [x]; else if (T0.p.zona === 'piernas') pie = [x]; }
    var fc = T0 && T0.p.zona === 'capa', quiereCapa = fc || q.clima === 'frio' || cap.some(function (c) { return q.tipos.indexOf(c.p.tipo) > -1; }), sinCapa = !fc && (q.clima === 'calor' || q.sinCapa);
    // el pantalón se propone solo si va con la ocasión; si no hay uno adecuado se aconseja el color
    if (!(T0 && T0.p.zona === 'piernas')) pie = pie.filter(function (b) { return Math.abs((b.p.formal || 2) - q.formal) <= (q.depto === 'caballero' ? 1 : 2); });
    var caps = sinCapa ? [null] : quiereCapa ? (cap.length ? cap : [null]) : [null].concat(cap.slice(0, 14)), pies = pie.length ? pie : [null], R = [];
    tor.forEach(function (t) {
      caps.forEach(function (c) {
        var a = c && par(t.h, c.h); if (c && t.e && c.e) return; if (c && a.v < .5) return;
        var base = t.v + (c ? c.v * .8 + a.v * 1.3 - .35 : .55);
        pies.forEach(function (b) {
          var d = b && par(t.h, b.h), e = b && c && par(c.h, b.h), tot = precio(t.p) + (c ? precio(c.p) : 0) + (b ? precio(b.p) : 0); if (q.total && tot > q.total) return;
          var v = base + (b ? b.v * .7 + d.v * 1.2 + (e ? e.v * .8 - .5 : 0) - ((b.e ? 1 : 0) + (t.e ? 1 : 0) + (c && c.e ? 1 : 0) > 1 ? .8 : 0) : 0);
          R.push({ v: v, torso: t, capa: c, piernas: b, ptc: a, ptp: d, total: tot });
        });
      });
    });
    if (q.barato) R.sort(function (a, b) { return a.total - b.total || b.v - a.v; }); else R.sort(function (a, b) { return b.v - a.v; });
    var out = [], us = {}, ut = {};
    R.some(function (r) {                      // que las propuestas sean distintas entre sí
      var k = [r.torso, r.capa].filter(function (x) { return x && !(T0 && x.p === T0.p); }); if (k.some(function (x) { return us[x.p.id]; })) return false;
      var tc = r.torso.p.tipo + (r.capa ? r.capa.p.tipo : '') + familia(lch(r.torso.h)); if (ut[tc] && R.length > 40) return false; ut[tc] = 1;
      k.forEach(function (x) { us[x.p.id] = 1; }); if (r.piernas && out.filter(function (o) { return o.piernas && o.piernas.p === r.piernas.p; }).length > 1 && pies.length > 4) return false;
      out.push(r); return out.length >= n;
    });
    return out.map(function (r) { r.razon = razonar(r, q); r.toque = toque(r, q); return r; });
  }
  // El toque final: corbata o moño que vaya con la camisa y con lo de encima
  function toque(r, q) {
    var t = r.torso, c = r.capa; if (q.formal < 4 || t.p.tipo !== 'camisa' || (c && /zip|mock|tortuga|cuello alto|acolch/.test(normal(c.p.nombre)))) return null;   // con cuello cerrado no lleva corbata
    var gala = q.formal >= 5 || /smoking|esmoquin|paloma/.test(normal(t.p.nombre)), chico = q.depto !== 'caballero', L = [], us = q.toques || (q.toques = {});
    (window.PRODUCTOS || []).forEach(function (p) {
      var n = normal(p.nombre), inf = /infantil/.test(n); if (!disponible(p) || (p.tipo !== 'corbata' && p.tipo !== 'moño') || /escolar|uniforme/.test(n) || (chico ? !inf : inf)) return;
      p.colores.forEach(function (k) {
        if (!k.frente) return; var h = tonoBase(k), e = estampada(k), a = par(t.h, h), b = c && par(c.h, h), dl = lch(t.h).L - lch(h).L; if (e && (t.e || (c && c.e))) return;
        var v = a.v + (b ? b.v * .8 : 0) + (dl > .18 ? .25 : dl > 0 ? 0 : -.35) - (lch(h).C > .17 ? .2 : 0) + (p.tipo === 'moño' ? (gala ? .3 : -.2) : 0) - (us[p.id + k.nombre] ? .6 : 0) + Math.random() * .12;
        if (q.colores.length && buscarColor(k, q.colores[0]) > .6) v += .12; L.push({ p: p, c: k, v: v });
      });
    });
    L.sort(function (a, b) { return b.v - a.v; }); if (L[0]) us[L[0].p.id + L[0].c.nombre] = 1; return L[0] || null;
  }

  /* ---------- Por qué combina ---------- */
  function deColor(x) { return String(x.c.nombre || DECIR[familia(lch(x.h))]).toLowerCase(); }
  function pantalonPara(h, formal) {
    var f = familia(lch(h));
    if (formal >= 4) return { negro: 'gris oxford', marino: 'gris o beige', cafe: 'beige o azul marino', beige: 'azul marino o café', gris: 'azul marino o negro' }[f] || 'azul marino o gris oxford';
    return { azul: 'caqui o gris', marino: 'caqui o de mezclilla clara', cielo: 'azul marino o caqui', negro: 'gris o de mezclilla', olivo: 'caqui o de mezclilla oscura', verde: 'caqui o azul marino', cafe: 'de mezclilla o beige', beige: 'azul marino o de mezclilla', vino: 'gris o azul marino', rojo: 'azul marino o de mezclilla', rosa: 'azul marino o gris', morado: 'gris', amarillo: 'azul marino o de mezclilla', naranja: 'azul marino o de mezclilla' }[f] || 'de mezclilla oscura o caqui';
  }
  function razonar(r, q) {
    var s = [], a = r.ptc, t = r.torso, c = r.capa, b = r.piernas;
    if (a) {
      if (a.por === 'contraste') s.push('El ' + deColor(c) + ' y el ' + deColor(t) + ' hacen un contraste limpio de claro y oscuro.');
      else if (a.por === 'neutro') { var n = NEUTROS[a.fa] ? t : c, o = n === t ? c : t; s.push('El ' + deColor(n) + ' es neutro y deja que luzca el ' + deColor(o) + '.'); }
      else if (a.por === 'neutros') s.push(deColor(c) === deColor(t) ? 'Todo en ' + deColor(t) + ': sobrio y fácil de llevar.' : 'Dos tonos sobrios que no compiten entre sí: ' + deColor(c) + ' con ' + deColor(t) + '.');
      else if (a.por === 'tono') s.push('Mismo color en dos intensidades, de lo claro a lo oscuro.');
      else if (a.por === 'vecinos') s.push('Son colores vecinos, por eso se ven naturales juntos.');
      else s.push('Son colores opuestos, pero apagados: resaltan sin gritar.');
    } else if (b) {
      var d = r.ptp; s.push(d.por === 'contraste' || d.por === 'neutros' ? 'El ' + deColor(t) + ' arriba y el ' + deColor(b) + ' abajo quedan equilibrados.' : d.por === 'neutro' ? 'Un solo color protagonista; lo demás acompaña en tono neutro.' : 'Los tonos de arriba y abajo se hablan entre sí.');
    } else s.push(t.e ? 'La camisa ya trae dibujo, así que lo demás va liso.' : 'Un color liso como el ' + deColor(t) + ' va con casi todo.');
    if (t.e && (c || b)) s.push('El estampado va solo en la camisa y lo demás liso.'); else if (c && c.e) s.push('El dibujo lo lleva la prenda de encima; por dentro, liso.');
    if (!b) s.push('Acompáñelo con un pantalón ' + pantalonPara((c || t).h, q.formal) + ' que ya tenga.');
    if (t.p.clima === 'calor' && q.clima === 'calor') s.push('Es fresco para el calor.');
    return s.join(' ');
  }

  /* ---------- Entender lo que escribe el cliente ---------- */
  var OCASIONES = [[/bod(a|as)\b|gala|etiqueta|graduaci|xv|quince|smoking|esmoquin|ceremonia/, 5, 'una ocasión de gala'], [/oficina|trabaj|junta|entrevista|negocio|ejecutiv|formal|vestir\b|elegante/, 4, 'algo formal'], [/bautizo|comunion|misa|iglesia|cena|aniversario|cita|comida|cumple|fiesta|reunion|navidad|ano nuevo|posada/, 3, 'una reunión'], [/campo|rancho|vaquer|jug(ar|uet)|parque|deport|entren|golf/, 1, 'andar cómodo'], [/diario|casual|escuela|paseo|fin de semana|comod|sencill|informal|domingo|viaje/, 2, 'diario'], [/playa|vacacion|tropical/, 3, 'la playa']];
  var TIPOS = [[/guayaber/, 'guayabera'], [/\bpolos?\b/, 'polo'], [/playera|camiseta/, 'playera'], [/camisa/, 'camisa'], [/sueter|sweater/, 'sueter'], [/cardigan/, 'cardigan'], [/chaleco/, 'chaleco'], [/chamarra|abrigo|chaqueta/, 'chamarra'], [/sudadera/, 'sudadera'], [/\bsacos?\b|blazer/, 'saco'], [/pantalon|jeans|mezclilla/, 'pantalon'], [/bermuda|\bshorts?\b/, 'bermuda'], [/cinturon|cinto/, 'cinturon'], [/calcetin/, 'calcetines'], [/gorr[ao]/, 'gorro'], [/bufanda|guante/, 'bufanda'], [/pijama/, 'pijama'], [/boxer|calzon|ropa interior/, 'ropa interior'], [/corbata/, 'corbata'], [/\bmonos?\b|corbatin/, 'moño'], [/sombrero|texana/, 'sombrero'], [/zapato|bota|tenis|botin/, 'zapato'], [/cartera/, 'cartera'], [/tirante/, 'tirantes']];
  var PLURAL = { camisa: 'camisas', guayabera: 'guayaberas', polo: 'polos', playera: 'playeras', sueter: 'suéteres', cardigan: 'cárdigans', chaleco: 'chalecos', chamarra: 'chamarras', sudadera: 'sudaderas', saco: 'sacos', pantalon: 'pantalones', bermuda: 'bermudas', cinturon: 'cinturones', calcetines: 'calcetines', gorro: 'gorros y gorras', bufanda: 'bufandas y guantes', pijama: 'pijamas', 'ropa interior': 'ropa interior', corbata: 'corbatas', 'moño': 'moños', sombrero: 'sombreros', zapato: 'zapatos', cartera: 'carteras', tirantes: 'tirantes' };
  var palabrasColor = null;
  function coloresEn(t) {
    if (!palabrasColor) palabrasColor = Object.keys(window.COLORES || {}).sort(function (a, b) { return b.length - a.length; });
    var s = ' ' + t.replace(/\b(roj|blanc|negr|amarill|morad)[ao]s?\b/g, '$1o').replace(/\b(azul|gris|cafe|verde|vino|beige)(es|s)\b/g, '$1') + ' ', si = [], no = [];
    palabrasColor.forEach(function (k) {
      if (k.length < 4 || k === 'agua' || k === 'noche' || k === 'miel' || k === 'oro' || k === 'nuez' || k === 'nata' || k === 'perla') return; var m = new RegExp('(\\b(?:sin|no|nada de|menos)\\s+(?:quiero\\s+|me gusta el\\s+|me gusta\\s+|en\\s+|de\\s+)?)?\\b' + k + '\\b').exec(s);
      if (m) { (m[1] ? no : si).push(k); s = s.replace(k, ' '); }
    });
    return { si: si, no: no };
  }
  function leer(txt, antes) {
    var t = normal(txt).replace(/[¿?¡!.,;:]+/g, ' '), q = { t: t }, m, co = coloresEn(t);
    if (/\b(bebe|recien nacido|meses)\b/.test(t)) q.depto = 'bebe';
    else if ((m = /(\d{1,2})\s*(anos|anitos)/.exec(t)) && +m[1] < 18) q.depto = +m[1] < 2 ? 'bebe' : +m[1] <= 9 ? 'nino' : 'juvenil';
    else if (/adolescente|muchacho|juvenil|\bjoven(cito)?\b/.test(t)) q.depto = 'juvenil';
    else if (/\bnin[o]s?\b|\bhijos?\b|\bnietos?\b|ahijado|sobrino|chamaco|escuela/.test(t)) q.depto = 'nino';
    else if (/hombre|caballero|senor|papa\b|esposo|novio|abuelo|adulto|para mi\s*$/.test(t)) q.depto = 'caballero';
    q.mujer = /\bmujer|\bdama|\bnina|vestido|falda|blusa|esposa|\bmama\b|\bnovia|senora|hija\b/.test(t) && !/novio|esposo/.test(t);
    OCASIONES.some(function (o) { if (o[0].test(t)) { q.formal = o[1]; q.ocasion = o[2]; if (/playa|vacacion/.test(t)) q.clima = 'calor'; return true; } return false; });
    if (/frio|invierno|abrig|calient|navidad|posada/.test(t)) q.clima = 'frio'; if (/calor|verano|fresc|primavera/.test(t)) q.clima = 'calor';
    q.colores = co.si; q.no = co.no; q.tipos = TIPOS.filter(function (x) { return x[0].test(t); }).map(function (x) { return x[1]; });
    if ((m = /(?:menos de|hasta|maximo|max|no mas de|abajo de|debajo de|presupuesto(?: de)?|tengo|\$)\s*\$?\s*(\d[\d ]{2,6})/.exec(txt.toLowerCase().replace(/(\d)[,.](\d{3})/g, '$1$2')) || /(\d{3,5})\s*pesos/.exec(normal(txt).replace(/(\d)[,.](\d{3})/g, '$1$2')))) q.tope = +m[1].replace(/\s/g, '');
    if ((m = /talla\s+([a-z0-9]{1,4})\b/.exec(t))) q.talla = m[1].toUpperCase();
    (window.MARCAS || []).forEach(function (b) { if (new RegExp('\\b' + normal(b.nombre).replace(/[^a-z0-9]+/g, '\\W+') + '\\b').test(normal(txt)) || (b.id === 'uxmal' && /uxmal/.test(t))) q.marca = b.id; });
    q.mas = /mas barat|economic|mas accesible|menos car|barato/.test(t) ? 'barato' : /mas formal|mas elegante/.test(t) ? 'formal' : /mas casual|menos formal|mas sencill/.test(t) ? 'casual' : /\b(otr[ao]s?|mas opciones|diferente|no me gust|cambia)\b/.test(t) ? 'otra' : '';
    q.pideConjunto = /combin|conjunto|vestir|vist[eo]|outfit|que me pongo|ponerme|llevar puesto|look|sugi|recomiend|aconsej|ayud/.test(t);
    return q;
  }

  /* ---------- Conversación ---------- */
  var CHIPS = ['Para la oficina', 'Para una boda', 'Para mi hijo de 6 años', '¿Qué hay en oferta?'];
  function Sastre() { this.m = { depto: 'caballero', formal: 2, clima: '', colores: [], no: [], tipos: [], max: 0, total: 0, talla: '', marca: '', vistos: {}, ocasion: '' }; this.ultimo = null; }
  Sastre.prototype.responder = function (txt, puesto) {
    var T = window.Tienda, q = leer(txt), t = q.t, m = this.m, yo = this, P = window.PRODUCTOS || [], C = window.TORTUGA || {};
    var wa = function (msj) { return T.linkWhatsApp(msj); };
    if (q.depto) m.depto = q.depto;
    if (q.mujer && !q.depto) return { texto: 'En la tienda manejamos ropa de caballero, de niño y accesorios; no ropa de dama ni de niña. Con gusto le ayudo a vestir a un caballero o a un niño.', chips: ['Algo para mi esposo', 'Para mi hijo de 6 años'] };
    if (/^\s*(hola|buen[oa]s|que tal|buen dia)\b/.test(t) && t.trim().split(/\s+/).length < 5) return { texto: 'Buen día. Dígame para quién es, a dónde va y si tiene algún color en mente, y le armo un conjunto con lo que hay en la tienda.', chips: CHIPS };
    if (/^\s*(muchas )?gracias/.test(t)) return { texto: 'Para servirle. Si se decide, mande el conjunto por WhatsApp y en la tienda le confirman talla y disponibilidad.' };
    if (/quien eres|eres (un )?(robot|bot|ia|humano|persona)|inteligencia artificial/.test(t)) return { texto: 'Soy el consejero de la página: un programa con reglas de color y sastrería que conoce el inventario de la tienda. Para hablar con una persona, escríbanos por WhatsApp.', enlace: [wa('Hola, quiero que me ayuden a escoger ropa.'), 'Hablar con la tienda'] };
    if (/horario|abren|cierran|ubicaci|direccion|donde estan|telefono/.test(t)) return { texto: (C.direccion ? 'Estamos en ' + C.direccion + '. ' : '') + 'El horario y el mapa están en la página de contacto.', enlace: ['contacto.html', 'Ver horario y mapa'] };
    if (/entrega|envi(o|an|ar)|recog|pick ?up|pedido|apart/.test(t)) {
      var ks = Object.keys(T.ENTREGAS).filter(function (k) { return P.some(function (p) { return p.entrega === k; }); });
      return { texto: ks.length ? ks.map(function (k) { return T.ENTREGAS[k].corto + ': ' + T.ENTREGAS[k].texto; }).join(' ') + ' En cada prenda viene cuál le toca.' : 'La disponibilidad y la entrega se confirman por WhatsApp: mándenos la prenda y le decimos si está en tienda o se pide.', enlace: [wa('Hola, quiero preguntar por la entrega de una prenda.'), 'Preguntar por WhatsApp'] };
    }
    if (/que marcas|cuales marcas|marcas (tienen|manejan|hay)/.test(t)) return { texto: 'Manejamos ' + (window.MARCAS || []).map(function (b) { return b.nombre; }).join(', ').replace(/, ([^,]*)$/, ' y $1') + '.', enlace: ['catalogo.html', 'Ver el catálogo por marca'] };
    if (q.marca && !P.some(function (p) { return p.marca === q.marca; })) { var b = T.marca(q.marca); return { texto: 'Sí manejamos ' + b.nombre + ', pero sus prendas todavía no están en la página. Pregunte por modelos y precios.', enlace: [wa('Hola, quiero ver lo que tienen de ' + b.nombre + '.'), 'Preguntar por ' + b.nombre] }; }

    if (/oferta|descuento|rebaj|promoci/.test(t)) {
      var of = P.filter(function (p) { return T.precios(p).baja && (!q.depto || p.depto === q.depto) && (!q.tipos.length || q.tipos.indexOf(p.tipo) > -1); }).sort(function (a, b) { return T.precios(b).baja - T.precios(a).baja; });
      var ac = window.OFERTAS || [];
      if (!of.length) return { texto: ac.length ? ac.map(function (o) { return o.titulo + (o.texto ? ': ' + o.texto : ''); }).join('. ') : 'Por ahora no hay rebajas marcadas en la página. Si me dice su presupuesto, le busco lo más conveniente.', chips: ['Algo de menos de $800'] };
      var va = {}, el = of.filter(function (p) { var k = p.tipo + p.depto; va[k] = (va[k] || 0) + 1; return va[k] < 3; }).slice(0, 6);
      return { texto: (ac.length ? ac.map(function (o) { return o.titulo; }).join('. ') + '. ' : '') + 'Hay ' + of.length + (of.length === 1 ? ' prenda rebajada' : ' prendas rebajadas') + (q.depto ? ' en ' + T.depto(q.depto).nombre.toLowerCase() : '') + '. Estas son de las que más bajaron:', prendas: el, enlace: ['catalogo.html?oferta=1' + (q.depto ? '&depto=' + q.depto : ''), 'Ver todas las rebajas'], chips: ['Ármeme un conjunto con ofertas'].filter(function () { return !/conjunto/.test(t); }) };
    }

    // ¿Qué combina con tal color?
    if (/(combina|va|queda|usar|pongo).*\bcon\b/.test(t) && q.colores.length && !q.tipos.length && !q.ocasion) {
      var h = (window.COLORES || {})[q.colores[0]], f = familia(lch(h)), op = ['blanco', 'gris', 'marino', 'beige', 'cafe', 'vino', 'cielo', 'olivo', 'negro', 'mostaza', 'rosa'].filter(function (k) { return k !== f && k !== q.colores[0]; }).map(function (k) { return [k, par(h, window.COLORES[k]).v]; }).sort(function (a, b) { return b[1] - a[1]; });
      var bien = op.slice(0, 4).map(function (x) { return DECIR[x[0]] || x[0]; }), mal = op[op.length - 1]; m.colores = [q.colores[0]]; m.vistos = {};
      var cj = conjuntos(Object.assign({}, m, { formal: q.formal || m.formal, tipos: [] }), 2); this.recordar(cj);
      return { texto: 'Con ' + q.colores[0] + ' quedan bien ' + bien.join(', ').replace(/, ([^,]*)$/, ' y $1') + '.' + (mal[1] < .55 ? ' Yo evitaría el ' + (DECIR[mal[0]] || mal[0]) + (Math.abs(lch(h).L - lch(window.COLORES[mal[0]]).L) < .2 && NEUTROS[mal[0]] ? ': se confunden sin llegar a contrastar.' : ': compiten entre sí.') : '') + (cj.length ? ' Por ejemplo:' : ''), conjuntos: cj, chips: ['Más formal', 'Otra opción'] };
    }

    // Accesorios y prendas que no van en el maniquí, o búsqueda directa de una prenda
    var fuera = q.tipos.filter(function (x) { return ['camisa', 'guayabera', 'polo', 'playera', 'sueter', 'cardigan', 'chaleco', 'chamarra', 'sudadera', 'saco', 'pantalon', 'bermuda'].indexOf(x) < 0; });
    if (q.tipos.length && (fuera.length || (!q.pideConjunto && !q.ocasion))) {
      var ti = fuera.length ? fuera : q.tipos, max = q.tope || 0;
      var en = P.filter(function (p) { return ti.indexOf(p.tipo) > -1 && disponible(p) && (fuera.length ? true : p.depto === m.depto) && (!q.marca || p.marca === q.marca) && (!max || T.precios(p).hoy <= max) && (!q.talla || p.tallas.some(function (x) { return normal(x) === normal(q.talla); })) && (!q.colores.length || p.colores.some(function (c) { return buscarColor(c, q.colores[0]) > .6; })); });
      var nom = ti.map(function (x) { return PLURAL[x] || x; }).join(' y ');
      m.tipos = q.tipos; if (q.colores.length) m.colores = q.colores;
      if (!en.length) return { texto: 'No encontré ' + nom + (q.colores.length ? ' en ' + q.colores[0] : '') + (max ? ' de menos de ' + T.precio(max) : '') + (q.talla ? ' talla ' + q.talla : '') + ' en la página' + (fuera.length ? '. En la tienda puede haber más accesorios de los que ve aquí; pregunte y le dicen.' : ' para ' + T.depto(m.depto).nombre.toLowerCase() + '. Pruebe con otro color o presupuesto, o pregunte en la tienda.'), enlace: [wa('Hola, busco ' + nom + (q.colores.length ? ' en color ' + q.colores[0] : '') + '.'), 'Preguntar en la tienda'] };
      var k0 = q.colores[0], cual = {}, va = {};                  // de cada prenda, el color que más se parece al que pidió
      en.forEach(function (p) { var m0 = p.colores.map(function (c) { return [k0 ? buscarColor(c, k0) : 0, c]; }).sort(function (a, b) { return b[0] - a[0]; })[0] || [0]; cual[p.id] = m0[1]; va[p.id] = m0[0] + (k0 && normal(p.nombre).indexOf(k0) > -1 ? 1 : 0) + Math.random() * .15; });
      if (k0 && en.some(function (p) { return va[p.id] > .95; })) en = en.filter(function (p) { return va[p.id] > .95; });
      en.sort(function (a, b) { return q.mas === 'barato' ? T.precios(a).hoy - T.precios(b).hoy : va[b.id] - va[a.id]; });
      return { texto: 'Hay ' + en.length + ' ' + (en.length === 1 ? ({ calcetines: 'opción', cinturon: 'cinturón', sueter: 'suéter', cardigan: 'cárdigan', pantalon: 'pantalón', tirantes: 'opción' }[ti[0]] || ti[0]) : nom) + (fuera.length ? '' : ' para ' + T.depto(m.depto).nombre.toLowerCase()) + (q.colores.length ? ' en ' + q.colores[0] : '') + (max ? ' de menos de ' + T.precio(max) : '') + '. Le enseño ' + (en.length > 6 ? 'algunas' : 'lo que hay') + ':', prendas: en.slice(0, 6), color: q.colores[0], cual: cual,
        enlace: ['catalogo.html?' + (fuera.length ? 'q=' : 'depto=' + m.depto + '&q=') + encodeURIComponent((ti[0] === 'gorro' ? 'gorr' : ti[0]) + (q.colores.length ? ' ' + q.colores[0] : '')), 'Verlas en el catálogo'], chips: fuera.length ? [] : ['Ármeme un conjunto con ' + (ti[0] === 'camisa' || ti[0] === 'guayabera' || ti[0] === 'playera' || ti[0] === 'chamarra' || ti[0] === 'sudadera' || ti[0] === 'bermuda' ? 'una ' : 'un ') + ti[0], 'Más barato'] };
    }

    // Conjuntos
    var entendio = q.depto || q.ocasion || q.clima || q.colores.length || q.no.length || q.tipos.length || q.tope || q.mas || q.pideConjunto || q.talla || q.marca;
    if (!entendio) return { texto: 'No le entendí bien. Dígame para quién es la ropa, la ocasión o un color; por ejemplo: «algo azul para una comida» o «suéter para niño de menos de $700».', chips: CHIPS };
    var nuevo = q.ocasion || (q.depto && !q.mas) || q.tipos.length;
    if (nuevo && !q.mas) { m.vistos = {}; m.colores = []; m.tipos = []; m.no = []; m.max = m.total = 0; m.barato = false; if (q.ocasion) m.clima = ''; }
    if (q.formal) { m.formal = q.formal; m.ocasion = q.ocasion; } else if (nuevo && !q.mas) { m.formal = 2; m.ocasion = ''; }
    if (q.clima) m.clima = q.clima; if (q.colores.length) { m.colores = q.colores; } if (q.no.length) { m.no = m.no.concat(q.no); m.colores = m.colores.filter(function (k) { return q.no.indexOf(k) < 0; }); }
    if (q.tipos.length) m.tipos = q.tipos; if (q.talla) m.talla = q.talla; else if (nuevo) m.talla = ''; m.marca = q.marca || (nuevo ? '' : m.marca); m.ofertas = /oferta/.test(t);
    if (q.tope) { m.total = q.tope; }
    if (q.mas === 'barato') { m.barato = true; if (this.ultimo) m.total = Math.max(300, Math.round(Math.min.apply(null, this.ultimo.map(function (x) { return x.total; })) * .98)); }
    if (q.mas === 'formal') m.formal = Math.min(5, m.formal + 1); if (q.mas === 'casual') m.formal = Math.max(1, m.formal - 1);
    m.fijo = null;
    if (/con (esto|eso|esta|este|lo que|la que|el que)|lo que (trae|tiene|lleva)|ya puse/.test(t) && puesto) m.fijo = puesto.torso || puesto.capa || puesto.piernas || null;
    if (m.depto !== 'caballero' && m.formal > 4) m.formal = 4;
    var r = conjuntos(m, 3), aviso = '';
    if (!r.length && Object.keys(m.vistos).length) { m.vistos = {}; r = conjuntos(m, 3); }
    if (!r.length && m.talla) { m.talla = ''; r = conjuntos(m, 3); aviso = 'No encontré conjunto completo en esa talla; revise tallas con la tienda. '; }
    if (!r.length) { var mt = m.total; m.total = 0; return { texto: mt ? 'Con ' + T.precio(mt) + ' no alcanzo a armar un conjunto. ¿Subimos un poco el presupuesto o busco una sola prenda?' : 'Con esas señas no encontré nada en el inventario. Pruebe quitando el color o la talla.', chips: mt ? ['Hasta ' + T.precio(Math.ceil(mt * 1.6 / 100) * 100), 'Playeras'] : ['Cualquier color'] }; }
    if (m.colores.length && !r.some(function (x) { return [x.torso, x.capa, x.piernas].some(function (y) { return y && buscarColor(y.c, m.colores[0]) > .5; }); })) aviso += 'No hay en ' + m.colores[0] + ' para lo que busca; le propongo lo más cercano. ';
    this.recordar(r);
    var quien = { caballero: 'caballero', nino: 'niño', juvenil: 'muchacho', bebe: 'bebé' }[m.depto];
    return { texto: aviso + (q.mas === 'barato' ? 'Esto sale más económico:' : q.mas === 'otra' ? 'Aquí van otras:' : (m.ocasion && !q.mas ? 'Para ' + m.ocasion + ', ' : 'Para ' + quien + ', ') + (r.length > 1 ? 'le propongo ' + ['', '', 'dos', 'tres'][r.length] + ' conjuntos.' : 'le propongo este conjunto.')), conjuntos: r, depto: m.depto, chips: [m.formal < 4 ? 'Más formal' : 'Más casual', 'Más barato', 'Otra opción'] };
  };
  Sastre.prototype.recordar = function (r) { var v = this.m.vistos; r.forEach(function (x) { v[x.torso.p.id] = 1; if (x.capa) v[x.capa.p.id] = 1; }); if (r.length) this.ultimo = r; };

  // Para la ficha: prendas que le quedan a esta
  function combinaCon(p, c, n) {
    if (!p.zona || p.zona === 'entero') return [];
    var r = conjuntos({ depto: p.depto, formal: p.formal === undefined ? 2 : p.formal, clima: p.zona === 'capa' ? 'frio' : p.clima, colores: [], no: [], tipos: [], vistos: {}, fijo: { p: p, c: c } }, 4), v = {}, out = [];
    v[p.id] = 1; ['piernas', 'capa', 'torso'].forEach(function (z) { r.forEach(function (x) { if (x[z] && !v[x[z].p.id] && out.filter(function (o) { return o.p.zona === z; }).length < 2) { v[x[z].p.id] = 1; out.push(x[z]); } }); });
    return out.slice(0, n || 4);
  }
  window.Sastre = { nuevo: function () { return new Sastre(); }, combinaCon: combinaCon, par: par, familia: function (h) { return familia(lch(h)); }, tonoBase: tonoBase, normal: normal, leer: leer, CHIPS: CHIPS };
})();
