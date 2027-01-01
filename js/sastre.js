/* ==========================================================================
   El Sastre: consejero de la casa.
   Sabe de ocasiones, color, dibujo, formalidad, clima, complexión y hechuras, y
   lo aplica sobre el inventario real de la tienda. No inventa prendas, precios
   ni existencias. Corre en el navegador: no manda a ningún lado lo que escribe
   el cliente. Las reglas y de dónde salen están en datos/estilo.md
   ========================================================================== */
(function () {
  'use strict';
  function normal(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function lista(a, y) { a = a.filter(Boolean); return a.length > 1 ? a.slice(0, -1).join(', ') + (y || ' y ') + a[a.length - 1] : a[0] || ''; }

  /* ---------- Color (OKLCH: distancias parecidas a como las ve el ojo) ---------- */
  var memo = {};
  function lch(hex) {
    if (memo[hex]) return memo[hex];
    var c = [1, 3, 5].map(function (i) { var v = parseInt(hex.substr(i, 2), 16) / 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    var l = Math.cbrt(.4122214708 * c[0] + .5363325363 * c[1] + .0514459929 * c[2]), m = Math.cbrt(.2119034982 * c[0] + .6806995451 * c[1] + .1073969566 * c[2]), s = Math.cbrt(.0883024619 * c[0] + .2817188376 * c[1] + .6299787005 * c[2]);
    var L = .2104542553 * l + .793617785 * m - .0040720468 * s, a = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, b = .0259040371 * l + .7827717662 * m - .808675766 * s;
    return (memo[hex] = { L: L, a: a, b: b, C: Math.hypot(a, b), h: (Math.atan2(b, a) * 180 / Math.PI + 360) % 360 });
  }
  function hexDe(nombre) { return (window.COLORES || {})[normal(nombre)]; }
  function tonoBase(c) {                       // el tono de una prenda: primero lo que dice la foto; si no, el nombre del color
    var q = c.paleta && c.paleta[0]; if (q) return q[0];
    return hexDe(c.nombre) || '#8b8d90';
  }
  // En la foto, el azul marino y el café oscuro casi salen negros: ahí manda el nombre del color
  function tono(c) {
    if (c._tono) return c._tono; var h = tonoBase(c), k = hexDe(c.nombre), x = lch(h), y = k && lch(k), r = h;
    if (y && familia(x) !== familia(y)) {
      if (x.L < .4 && y.L < .52) r = k;
      else if (x.L < .4 && y.C > .05) r = '#' + [1, 3, 5].map(function (i) { return ('0' + Math.round(parseInt(k.substr(i, 2), 16) * .5).toString(16)).slice(-2); }).join('');
      else if (NEUTROS[familia(y)] && NEUTROS[familia(x)] && y.C < .032 && x.C < .032) r = k;
    }
    return (c._tono = r);
  }
  function familia(x) {
    if (x.C < .032) return x.L > .86 ? 'blanco' : x.L < .32 ? 'negro' : 'gris';
    if (x.h > 225 && x.h < 300 && x.L < .37) return 'marino';
    if (x.h > 35 && x.h < 105 && x.C < .1) return x.L > .72 ? 'beige' : 'cafe';
    if (x.h < 20 || x.h > 345) return x.L < .4 ? 'vino' : x.L > .72 ? 'rosa' : 'rojo';
    if (x.h < 45) return x.L < .38 ? 'vino' : 'rojo'; if (x.h < 75) return 'naranja'; if (x.h < 112) return 'amarillo'; if (x.h < 175) return x.C < .09 && x.L < .6 ? 'olivo' : 'verde'; if (x.h < 215) return 'turquesa'; if (x.h < 290) return x.L > .72 ? 'cielo' : 'azul'; return 'morado';
  }
  function fam(h) { return familia(lch(h)); }
  var NEUTROS = { blanco: 1, negro: 1, gris: 1, marino: 1, beige: 1, cafe: 1 };
  var DECIR = { blanco: 'blanco', negro: 'negro', gris: 'gris', marino: 'azul marino', beige: 'beige', cafe: 'café', vino: 'vino', rosa: 'rosa', rojo: 'rojo', naranja: 'naranja', amarillo: 'amarillo', olivo: 'olivo', verde: 'verde', turquesa: 'turquesa', cielo: 'azul cielo', azul: 'azul', morado: 'morado' };
  // Parejas que la sastrería da por buenas (o por malas) entre camisa y prenda de encima
  var CLASICAS = { 'blanco|marino': .1, 'beige|marino': .1, 'cafe|cielo': .1, 'cafe|marino': .06, 'gris|vino': .1, 'cielo|marino': .1, 'cielo|gris': .08, 'beige|olivo': .1, 'marino|vino': .08, 'cafe|olivo': .05, 'marino|rosa': .08, 'gris|rosa': .08, 'azul|beige': .06, 'beige|vino': .07, 'blanco|gris': .05, 'blanco|negro': .05, 'blanco|vino': .07, 'blanco|verde': .05, 'amarillo|marino': .05, 'negro|vino': .05, 'cafe|negro': -.28, 'marino|negro': -.3, 'azul|negro': -.08, 'cafe|gris': -.1, 'rojo|verde': -.2, 'rojo|rosa': -.1, 'morado|verde': -.12, 'naranja|rosa': -.12, 'rojo|naranja': -.12 };
  // Lo mismo entre lo de arriba y el pantalón: aquí pesan otras costumbres (pantalón|camisa)
  var ABAJO = {
    marino: { blanco: .16, cielo: .13, rosa: .12, beige: .08, gris: .05, vino: .06, amarillo: .04, negro: -.32, marino: -.24, azul: -.12, cafe: .02 },
    gris: { blanco: .14, cielo: .12, vino: .12, rosa: .1, marino: .1, morado: .07, azul: .08, negro: .06, cafe: -.1, beige: -.03, gris: -.08 },
    negro: { blanco: .16, vino: .09, gris: .08, rosa: .06, rojo: .04, cielo: .03, morado: .04, marino: -.32, cafe: -.25, azul: -.06, negro: -.04 },
    beige: { marino: .16, cielo: .14, azul: .13, vino: .11, blanco: .1, olivo: .1, verde: .09, rosa: .05, cafe: .06, negro: .03, beige: -.22, amarillo: -.14 },
    cafe: { cielo: .14, beige: .12, blanco: .11, verde: .05, rosa: .04, negro: -.26, gris: -.1, cafe: -.12, marino: .01 },
    olivo: { blanco: .11, beige: .1, marino: .08, cielo: .05, negro: .03, verde: -.15 },
    azul: { blanco: .16, rosa: .08, cielo: .07, gris: .06, beige: .06, vino: .06, negro: -.05, marino: -.1, azul: -.14 },
    verde: { blanco: .12, beige: .1, marino: .04, rojo: -.2, rosa: -.08, verde: -.15 }
  };
  function par(ha, hb, bajo) {                 // qué tan bien se llevan dos tonos (0 a 1) y por qué. Con «bajo», el segundo es el pantalón
    var a = lch(ha), b = lch(hb), fa = familia(a), fb = familia(b), dL = Math.abs(a.L - b.L), v, por;
    var na = NEUTROS[fa], nb = NEUTROS[fb], dh = Math.abs(a.h - b.h); if (dh > 180) dh = 360 - dh;
    if (na && nb) { v = fa === fb ? (dL < .06 ? .62 : .56 + Math.min(.2, dL)) : .62 + Math.min(.28, dL * .5); por = dL > .3 ? 'contraste' : 'neutros'; }
    else if (na || nb) { v = .76 + Math.min(.12, dL * .25); por = 'neutro'; }
    else if (dh < 28) { v = dL > .14 ? .78 : .5; por = 'tono'; }
    else if (dh < 62) { v = .66; por = 'vecinos'; }
    else if (dh > 148) { v = Math.min(a.C, b.C) < .09 ? .74 : .46; por = 'opuestos'; }
    else { v = Math.min(a.C, b.C) < .06 ? .62 : .42; por = 'libre'; }
    var k = [fa, fb].sort().join('|');
    return { v: v + (bajo ? (ABAJO[fb] || {})[fa] || 0 : CLASICAS[k] || 0), por: por, fa: fa, fb: fb, dL: dL };
  }

  /* ---------- Conocer cada prenda: lo que dicen su nombre y su tela ---------- */
  function at(p) {
    if (p._at) return p._at;
    var n = normal(p.nombre), t = normal(p.tela || ''), a = {
      manga: /manga corta/.test(n) ? 'corta' : /manga larga/.test(n) ? 'larga' : p.tipo === 'polo' || p.tipo === 'playera' ? 'corta' : p.tipo === 'camisa' && p.formal >= 4 ? 'larga' : '',
      corte: (/slim/.exec(n) || /comfort/.exec(n) || /regular/.exec(n) || /americano/.exec(n) || /recto/.exec(n) || [''])[0],
      dibujo: /cuadr|gingham|vichy/.test(n) ? 'cuadros' : /raya|linea|franja/.test(n) ? 'rayas' : /estampad|figura|geometric|floral|rombo|argyle|jacquard|lacquard|intarsia|dino|coche|animal|tigre|osit|perr/.test(n) ? 'estampado' : /\blis[ao]|solido/.test(n) ? 'liso' : '',
      cuello: /tortuga|cuello alto/.test(n) ? 'alto' : /mock/.test(n) ? 'mock' : /cuello (en )?v\b|con cuello en v/.test(n) ? 'v' : /zip|cremallera|cierre/.test(n) ? 'cierre' : /cardigan|abierto|botones/.test(n) || p.tipo === 'cardigan' ? 'abierto' : /polo/.test(n) && p.zona === 'capa' ? 'polo' : /redondo/.test(n) ? 'redondo' : '',
      lino: /lino/.test(n + ' ' + t), lana: /lana|merino/.test(n + ' ' + t), algodon: /100% algodon/.test(t), pana: /pana\b/.test(n),
      clerical: /clerical/.test(n), smoking: /smoking|esmoquin|etiqueta|paloma/.test(n), vaquera: /vaquer|mezclilla|denim/.test(n), bd: /button down/.test(n),
      extra: /extra|big and tall|\btall\b/.test(n), sport: /jogger|\bpants\b|felpa|cargo|deportiv|chandal|cropped/.test(n), acolchada: /acolch|alpine/.test(n)
    };
    a.fuera = p.tipo === 'guayabera' || /chazarilla/.test(n);                       // se lleva por fuera del pantalón
    a.solo = p.zona === 'capa' && p.tipo === 'sueter' && /alto|mock|polo/.test(a.cuello) ;      // suéter que se luce sin camisa de cuello
    return (p._at = a);
  }
  function estampada(c, p) {
    var d = p ? at(p).dibujo : ''; if (d === 'liso') return false; if (d) return true;
    var P = c.paleta || [], x, y, k; if (!P[1]) return false; x = lch(P[0][0]); y = lch(P[1][0]); k = Math.hypot(x.L - y.L, x.a - y.a, x.b - y.b);      // dos tonos casi iguales son sombra, no dibujo
    return ((c.estampado || 0) > .42 && k > .12) || (P[1][1] > .22 && k > .16);
  }
  function precio(p) { return window.Tienda.precios(p).hoy; }
  function rebaja(p) { return window.Tienda.precios(p).baja; }
  function disponible(p) { return !(p.existencias === 0 && p.entrega !== 'pedido'); }
  function buscarColor(c, pide) {              // qué tanto se parece un color al que pidió el cliente (0 a 1)
    var n = normal(c.nombre), k = normal(pide); if (n === k || n.split(/[\s/]+/).indexOf(k) > -1 || n.indexOf(k) === 0) return 1;
    var h = hexDe(k); if (!h) return 0; var a = lch(h), b = lch(tono(c)), fa = familia(a), fb = familia(b);
    var d = Math.hypot((a.L - b.L) * .8, a.a - b.a, a.b - b.b); return fa === fb && d < .2 ? .9 - d : d < .075 ? .7 : 0;
  }
  function rechaza(c, L) { return mejorColor(c, L) > .5 || (L.indexOf('azul') > -1 && /azul|cielo|marino/.test(fam(tono(c)) + ' ' + (hexDe(c.nombre) ? fam(hexDe(c.nombre)) : ''))); }
  function mejorColor(c, L) { return L && L.length ? Math.max.apply(null, L.map(function (k) { return buscarColor(c, k); })) : 0; }

  /* ---------- Tallas: letras, nombres, cuello, cintura y edades ---------- */
  var LETRAS = { s: 's', ch: 's', chica: 's', m: 'm', mediana: 'm', l: 'l', g: 'l', grande: 'l', xl: 'xl', eg: 'xl', 'extra grande': 'xl', '1xl': 'xl', '2xl': '2xl', xxl: '2xl', '3xl': '3xl', xs: 'xs' };
  var CUELLO = { s: [14, 14.5], m: [15, 15.5], l: [16, 16.5], xl: [17, 17.5], '2xl': [18, 18.5] };
  function leQueda(p, q) {
    var T = p.tallas || []; if (!T.length) return true;
    if (q.edad && p.depto !== 'caballero') {
      if (p.depto === 'bebe') return q.edad < 1 ? T.some(function (t) { return /^(6|9|12) meses/.test(t); }) : T.some(function (t) { return t === q.edad + ' años' || (q.edad === 1 && /1[28] meses/.test(t)); });
      return T.some(function (t) { return +t === q.edad || (q.edad % 2 && +t === q.edad + 1); });
    }
    if (!q.talla) return true; var k = normal(q.talla), l = LETRAS[k];
    if (T.some(function (t) { return normal(t) === k || LETRAS[normal(t)] === (l || k); })) return true;
    if (l) return p.zona === 'piernas' || (CUELLO[l] ? T.some(function (t) { var n = parseFloat(t); return /^\d/.test(t) && !/xl/i.test(t) && CUELLO[l].indexOf(n) > -1; }) : false);
    var n = +k; if (p.depto !== 'caballero' || !n) return false;
    return n >= 28 ? p.zona !== 'piernas' || T.some(function (t) { return parseInt(t, 10) === n; }) : p.zona === 'piernas' || !/^\d/.test(T[0]) || T.some(function (t) { return parseFloat(t) === n; });
  }

  /* ---------- Ocasiones: qué pide cada una ----------
     f formalidad (1 a 5) · tor y cap: tipos que van (+) o no (-) · col, pan, enc: familias de color de camisa, pantalón y prenda de encima
     dib: qué tanto se toleran los dibujos · claro: conviene camisa clara · regla: lo que se le explica al cliente */
  var CLARAS = { blanco: .3, cielo: .24, rosa: .1, beige: .08 };
  var OCASIONES = [
    { id: 'luto', re: /funeral|velorio|\bluto\b|sepelio|entierro|pesame|novenario/, f: 4, nom: 'un velorio', col: { blanco: .3, gris: .2, negro: .22, cielo: -.3, rojo: -1, rosa: -1, amarillo: -1, naranja: -1, verde: -1, morado: -.6, turquesa: -1, azul: -.5, beige: -.3, vino: -.6, cafe: -.4 }, pan: { negro: .35, gris: .2, marino: .12, beige: -.8, cafe: -.4 }, enc: { negro: .35, gris: .2, marino: .15, vino: -.6, rojo: -1, verde: -.8, cafe: -.4, beige: -.6 }, dib: -1.2, regla: 'Lo respetuoso es negro, gris o azul marino, sin dibujos ni colores vivos.' },
    { id: 'gala', re: /etiqueta rigurosa|\bgala\b|smoking|esmoquin|black tie|corbata negra|\bfrac\b|de etiqueta/, f: 5, nom: 'una gala', smoking: 1, tor: { guayabera: -3, polo: -3, playera: -3 }, cap: { sueter: -3, cardigan: -3, sudadera: -3, chamarra: -3 }, col: { blanco: .6 }, pan: { negro: .7, marino: -.1, gris: -.3, beige: -1, cafe: -1 }, enc: { negro: .3 }, dib: -1.5, regla: 'Etiqueta pide smoking negro, camisa blanca de esmoquin y moño negro; la corbata larga aquí no va.' },
    { id: 'bodadia', re: /bod(a|as)\b.*(playa|jardin|hacienda|campo|de dia|civil|manana|calor|tarde|mar\b)|(playa|jardin|hacienda|de dia).*bod(a|as)\b/, f: 3.4, nom: 'una boda de día', clima: 'calor', tor: { guayabera: .75, camisa: .05, polo: -2, playera: -3 }, lino: .35, larga: .15, col: { blanco: .25, beige: .2, cielo: .18, rosa: .05, negro: -.6 }, pan: { beige: .4, marino: .15, gris: .08, negro: -.35 }, sinCapa: 1, dib: -.7, jean: -2, regla: 'De día y con calor manda la guayabera de lino, de preferencia clara y de manga larga, con pantalón de vestir beige o azul marino.' },
    { id: 'boda', re: /bod(a|as)\b|\bvodas?\b|casamiento|matrimonio/, f: 4, nom: 'una boda', tor: { guayabera: -.1, polo: -2, playera: -3 }, cap: { chaleco: .25, saco: .5, sueter: -1.1, cardigan: -.7, sudadera: -3, chamarra: -2 }, col: CLARAS, pan: { marino: .22, gris: .2, negro: .15, beige: -.15, cafe: -.1 }, dib: -.55, jean: -2, regla: 'De invitado va bien traje azul marino o gris con camisa clara y lisa. El smoking, solo si la invitación dice etiqueta.' },
    { id: 'xv', re: /\bxv\b|\bquince(anera|s)?\b(?! (pesos|dias))|graduaci/, f: 4, nom: 'la fiesta', tor: { polo: -2, playera: -3, guayabera: -.2 }, cap: { chaleco: .25, saco: .5, sueter: -.9, cardigan: -.5, sudadera: -3, chamarra: -2 }, col: CLARAS, pan: { marino: .22, gris: .2, negro: .2, beige: -.1 }, dib: -.45, jean: -2, regla: 'Suelen ser de noche y formales: traje oscuro, camisa clara y corbata.' },
    { id: 'entrevista', re: /entrevista|primer dia de trabajo|pedir trabajo/, f: 4, nom: 'una entrevista', tor: { guayabera: -1, polo: -1.2, playera: -3 }, cap: { chaleco: .05, saco: .4, sudadera: -3, chamarra: -2 }, col: { blanco: .35, cielo: .32, rojo: -.8, naranja: -.8, amarillo: -.6, negro: -.4, morado: -.4 }, pan: { marino: .3, gris: .28, negro: .05, beige: -.1 }, dib: -.7, jean: -2, regla: 'Azul marino o gris con camisa blanca o azul cielo dan confianza. Mejor pecar de sobrio.' },
    { id: 'oficinacasual', re: /(oficina|trabajo|viernes).*casual|casual.*(oficina|trabajo)|business casual|smart casual|casual elegante|semi ?formal/, f: 3, nom: 'la oficina, en plan casual', tor: { camisa: .25, polo: .1, playera: -2 }, cap: { sueter: .15, cardigan: .1, chaleco: .1, sudadera: -1.5 }, pan: { beige: .2, marino: .15, gris: .1 }, jean: -.4, regla: 'Camisa o polo con pantalón de gabardina o de vestir, sin corbata.' },
    { id: 'oficina', re: /oficina|trabaj|\bjunta\b|negocio|ejecutiv|\bformal(es)?\b|\bvestir bien\b|elegante|corporativ|godin/, f: 4, nom: 'la oficina', tor: { guayabera: -.7, polo: -.8, playera: -3 }, cap: { chaleco: .12, saco: .3, sueter: -.05, sudadera: -3, chamarra: -1.5 }, col: { blanco: .2, cielo: .22, rosa: .1, rojo: -.4, naranja: -.5, amarillo: -.25, negro: -.2 }, pan: { marino: .2, gris: .2, negro: .08, beige: .06 }, dib: -.15, jean: -2, regla: 'Camisa clara, pantalón de vestir oscuro y, si hay dibujo, que sea raya fina o cuadro pequeño.' },
    { id: 'sacramento', re: /bautizo|bautismo|comunion|confirmacion|presentacion de (3|tres)|\bmisa\b|iglesia|padrino/, f: 3.6, nom: 'la ceremonia', tor: { camisa: .3, guayabera: .2, polo: -.9, playera: -3 }, cap: { saco: .5, chaleco: .25, sudadera: -3, chamarra: -1.2 }, col: { blanco: .35, cielo: .25, beige: .18, rosa: .1, negro: -.7, rojo: -.4 }, pan: { beige: .22, marino: .22, gris: .12, negro: -.25 }, enc: { marino: .2, beige: .2, gris: .1, negro: -.3 }, lino: .15, dib: -.6, jean: -1.2, regla: 'Para la iglesia, tonos claros: blanco, azul cielo o beige. El negro se deja para la noche.' },
    { id: 'patrias', re: /patrias|septiembre|el grito|noche mexicana|mexicano/, f: 3, nom: 'la noche mexicana', tor: { guayabera: .8, camisa: 0, polo: -.6, playera: -2 }, col: { blanco: .35, verde: .15, vino: .15, rojo: .15 }, regla: 'La guayabera blanca es la reina de esa noche; el verde o el rojo, en un detalle.' },
    { id: 'vaquero', re: /palenque|charr|rodeo|jaripeo|\bferia\b|vaquer|rancho|banda\b|norten|cabalgata|coleadero/, f: 1.2, nom: 'el palenque o el rancho', vaquera: 1, tor: { camisa: .3, guayabera: -.8, polo: -.6, playera: -.8 }, cap: { chaleco: .1, chamarra: .2, sudadera: -1.5, cardigan: -1.5, sueter: -.7 }, dib: .15, jean: .7, regla: 'Camisa vaquera fajada, pantalón vaquero y botas.' },
    { id: 'fiestas', re: /navidad|nochebuena|posada|ano nuevo|fin de ano|cena de fin/, f: 3, nom: 'las fiestas de diciembre', clima: 'frio', tor: { playera: -1.5 }, cap: { sueter: .2, cardigan: .2, chaleco: .15, saco: .2 }, enc: { vino: .3, verde: .2, rojo: .15, marino: .12 }, col: { blanco: .15, vino: .12, cielo: .08 }, jean: -.3, regla: 'Vino, verde oscuro y azul marino son los colores de la temporada.' },
    { id: 'cita', re: /\bcitas?\b|\bcena\b|restaurante|aniversario|romantic|san valentin|14 de febrero|teatro|cine/, f: 3, nom: 'la cita', tor: { camisa: .3, polo: -.1, playera: -1, guayabera: -.1 }, cap: { sueter: .1, saco: .3, cardigan: .1, sudadera: -1.5 }, col: { blanco: .12, vino: .15, negro: .12, marino: .1, cielo: .08 }, pan: { marino: .15, gris: .12, negro: .15 }, dib: -.1, jean: .1, regla: 'De noche convienen los tonos profundos: vino, azul marino, gris o negro.' },
    { id: 'antro', re: /antro|\bbar\b|concierto|salir de noche|\bbaile\b/, f: 2.4, nom: 'salir de noche', tor: { camisa: .3, guayabera: -.8 }, col: { negro: .25, vino: .15, blanco: .1, marino: .1 }, pan: { negro: .3, marino: .1, beige: -.2 }, jean: .2, regla: 'De noche, tonos oscuros y corte ajustado.' },
    { id: 'reunion', re: /comida|cumple|fiesta|reunion|familia|domingo|convivio|desayuno|carne asada|asado|dia del padre/, f: 2.6, nom: 'la reunión', tor: { guayabera: .15, polo: .15, camisa: .15, playera: -.6 }, pan: { beige: .15, marino: .08 }, regla: 'Arreglado pero cómodo: polo, guayabera o camisa casual con pantalón de gabardina.' },
    { id: 'playa', re: /playa|vacacion|tropical|crucero|alberca|acapulco|cancun|vallarta|mazatlan/, f: 2.4, nom: 'la playa', clima: 'calor', tor: { guayabera: .35, polo: .25, camisa: 0 }, corta: .35, lino: .4, col: { blanco: .15, cielo: .12, beige: .1, turquesa: .1, negro: -.4 }, pan: { beige: .3, negro: -.4 }, sinCapa: 1, regla: 'Lino o algodón, manga corta y colores claros, que guardan menos calor.' },
    { id: 'golf', re: /\bgolf\b|club/, f: 2, nom: 'el club', tor: { polo: .8, camisa: -.2, guayabera: -.8, playera: -.8 }, pan: { beige: .25, marino: .1 }, jean: -1, regla: 'Polo fajada y pantalón de gabardina; la mezclilla no suele permitirse.' },
    { id: 'viaje', re: /viaj|carretera|avion|excursion|paseo/, f: 2, nom: 'el viaje', tor: { polo: .2, camisa: .1, playera: .1 }, cap: { sudadera: .2, sueter: .1 }, regla: 'Capas ligeras: algo fresco abajo y un suéter que se quite y se ponga.' },
    { id: 'escuela', re: /escuela|kinder|primaria|secundaria|prepa|universidad|festival/, f: 2, nom: 'la escuela', regla: 'Algo cómodo, resistente y fácil de lavar.' },
    { id: 'comodo', re: /campo|jug(ar|uet)|parque|deport|entren|gimnasio|comod|estar en casa/, f: 1.2, nom: 'andar cómodo', tor: { playera: .4, polo: .2 }, cap: { sudadera: .3 }, jean: .3, sport: 1, regla: 'Algodón y prendas sueltas.' },
    { id: 'diario', re: /diario|casual|fin de semana|sencill|informal|entre semana|ir al centro/, f: 2, nom: 'el diario', regla: 'Una prenda con color y lo demás neutro: así todo combina con todo.' }
  ];
  function ocasion(id) { return OCASIONES.filter(function (o) { return o.id === id; })[0] || null; }

  /* ---------- Puntos de una prenda para lo que se busca ---------- */
  function puntosPrenda(p, c, q) {
    var v = 0, f = q.formal, a = at(p), O = q.oc || {}, x = lch(tono(c)), fa = familia(x), z = p.zona, e = estampada(c, p), pd = (q.pide || {})[z] || {}, libre = !(pd.colores || []).length;
    v -= Math.abs((p.formal === undefined ? 2 : p.formal) - f) * .26; if (f >= 4 && (p.formal || 0) < 3 && z !== 'capa' && p.depto === 'caballero') v -= .6;
    if (q.clima === 'frio') v += p.clima === 'frio' ? .2 : p.clima === 'calor' ? -.35 : 0;
    if (q.clima === 'calor') v += p.clima === 'calor' ? .15 : p.clima === 'frio' && !a.lino ? -.6 : 0;
    if (q.clima === 'calor' && z !== 'piernas') v += (a.lino ? .15 : 0) + (a.manga === 'corta' && f < 3.6 ? .1 : 0) + (x.L < .35 ? -.15 : 0);
    if (q.clima === 'frio' && z === 'torso') v += a.manga === 'corta' ? -.4 : 0;
    if (q.no.length && rechaza(c, q.no)) v -= 4;
    if (pd.tipo) v += p.tipo === pd.tipo ? 1.4 : -.6; if (pd.colores && pd.colores.length) v += mejorColor(c, pd.colores) > .5 ? 1.2 * mejorColor(c, pd.colores) : -.8;
    if (rebaja(p)) v += q.ofertas ? .5 : .05; if (c.medidas) v += z === 'piernas' ? .8 : .4;     // de preferencia, lo que el maniquí puede mostrar
    // hechura pedida: manga, corte, dibujo, tela
    var P = q.atr || {}; if (z !== 'piernas') { if (P.manga && a.manga) v += a.manga === P.manga ? .5 : -1.2; if (P.dibujo) v += P.dibujo === 'liso' ? (e ? -1.2 : .3) : a.dibujo === P.dibujo ? 1 : z === 'torso' ? -.6 : -.3; }
    if (P.cuello && z === 'capa') v += a.cuello === P.cuello || (P.cuello === 'alto' && a.cuello === 'mock') ? 1 : -.8; if (a.acolchada && f >= 3) v -= .5;
    if (P.corte && a.corte) v += a.corte === P.corte ? .35 : -.25; if (P.lino) v += a.lino ? .7 : z === 'torso' ? -.3 : 0; if (P.algodon) v += a.algodon ? .25 : 0; if (P.vaquera) v += a.vaquera ? .9 : 0;
    // lo que pide la ocasión
    var tw = (z === 'torso' ? O.tor : z === 'capa' ? O.cap : null) || {}; if (!pd.tipo) v += tw[p.tipo] || 0;
    if (libre) { var W = (z === 'torso' ? O.col : z === 'capa' ? O.enc : O.pan) || {}, kn = hexDe(c.nombre); v += Math.min(W[fa] || 0, kn ? W[fam(kn)] || 0 : 9); }
    if (O.dib && e && z !== 'piernas') v += O.dib; if (p.depto !== 'caballero' && f >= 3.6 && z === 'torso') v += p.tipo === 'playera' ? -2 : p.tipo === 'camisa' ? .25 : 0; if (O.lino && a.lino) v += O.lino; if (O.larga && a.manga === 'larga') v += O.larga; if (O.corta && a.manga === 'corta') v += O.corta;
    if (z === 'piernas' && a.vaquera) v += O.jean || 0; if (O.vaquera) v += a.vaquera ? .7 : 0; else if (a.vaquera && z === 'torso' && f >= 2.6) v -= .5;
    if (z === 'piernas' && p.tipo === 'bermuda' && !pd.tipo && f >= 3) v -= p.depto === 'caballero' ? 2 : .7; if (z === 'piernas' && p.depto !== 'caballero' && f >= 3.4 && (a.lino || /chino/.test(normal(p.nombre)))) v += .3;
    if (a.sport && z === 'piernas' && f > 2.4) v -= .9; if (a.sport && f > 3) v -= .5;
    if (a.clerical) v -= 6;                                         // solo para sacerdotes
    if (O.smoking) v += a.smoking ? .8 : z === 'torso' ? -1.2 : 0; else if (a.smoking && f < 5) v -= 1.1;
    if (a.extra && !/xl/i.test(q.talla || '') && q.cuerpo !== 'robusto') v -= .5; if (a.bd && f >= 4) v -= .1;
    if (f >= 4 && z === 'torso' && p.depto === 'caballero' && libre && !O.col) v += x.L > .85 ? .3 : x.L > .72 && x.C < .09 ? .2 : x.C > .1 || x.L < .5 ? -.35 : 0;   // en lo formal manda la camisa clara
    if (f >= 4 && z === 'capa' && /alto|mock|cierre|polo|redondo/.test(a.cuello)) v -= .5;       // con cuello cerrado no luce la corbata
    // complexión y tono de piel: preferencias suaves, nunca prohibiciones
    var B = q.cuerpo; if (B === 'robusto') v += (x.L < .5 ? .12 : 0) + (a.dibujo === 'cuadros' ? -.25 : 0) + (a.corte === 'slim' ? -.4 : /regular|comfort|americano/.test(a.corte) ? .2 : 0) + (/redondo|alto/.test(a.cuello) ? -.15 : a.cuello === 'v' ? .15 : 0);
    if (B === 'delgado') v += (a.corte === 'slim' ? .25 : /comfort|americano/.test(a.corte) ? -.15 : 0) + (a.dibujo === 'cuadros' ? .12 : 0); if (B === 'bajo') v += (a.corte === 'slim' ? .15 : 0) + (a.dibujo === 'cuadros' ? -.12 : a.dibujo === 'rayas' ? .1 : 0); if (B === 'alto') v += a.dibujo === 'cuadros' ? .12 : 0;
    if (z === 'torso' && libre && q.piel) v += q.piel === 'moreno' ? ({ blanco: .15, cielo: .12, rosa: .1, turquesa: .1, amarillo: .06, vino: .08, cafe: -.15, olivo: -.08 }[fa] || 0) : q.piel === 'claro' ? ({ marino: .12, azul: .12, vino: .1, verde: .08, beige: -.12, amarillo: -.1 }[fa] || 0) : ({ marino: .1, azul: .1, cielo: .1, vino: .06, gris: -.08 }[fa] || 0);
    if (q.tono) v += q.tono === 'claro' ? (x.L - .6) * .8 : (.5 - x.L) * .8;
    return v + Math.random() * (q.fijoAzar === undefined ? .16 : q.fijoAzar);
  }
  function candidatas(zona, q, n) {
    var L = [], pd = (q.pide || {})[zona] || {};
    (window.PRODUCTOS || []).forEach(function (p) {
      if (p.zona !== zona || p.depto !== q.depto || !disponible(p) || (q.max && precio(p) > q.max) || q.vistos[p.id] || (q.marca && p.marca !== q.marca && zona !== 'piernas') || !leQueda(p, q)) return;
      if (pd.tipo && p.tipo !== pd.tipo && !(pd.tipo === 'sueter' && p.tipo === 'cardigan')) return; if (pd.vaquero && !at(p).vaquera) return;
      L.push.apply(L, p.colores.filter(function (c) { return c.frente; }).map(function (c) { return { p: p, c: c, h: tono(c), v: puntosPrenda(p, c, q), e: estampada(c, p), k: mejorColor(c, q.colores) }; }).sort(function (a, b) { return b.v + b.k - a.v - a.k; }).slice(0, 3));
    });
    return L.sort(function (a, b) { return b.v + b.k * .9 - a.v - a.k * .9; }).slice(0, n);
  }

  /* ---------- Lo que no se junta ---------- */
  function choca(t, c, b, q) {
    var v = 0, T = t && t.p && at(t.p), C = c && c.p && at(c.p), B = b && b.p && at(b.p), f = q.formal, cab = q.depto === 'caballero';
    if ((t && t.e ? 1 : 0) + (c && c.e ? 1 : 0) + (b && b.e ? 1 : 0) > 1) return 9;                             // un solo dibujo por conjunto
    if (T && C) {
      if (T.fuera) return 9;                                                                                 // la guayabera se luce sola
      if (C.solo && (t.p.tipo === 'camisa' || t.p.tipo === 'polo')) return 9;                                 // cuello alto no va sobre cuello de camisa
      if (T.smoking && !/saco|chaleco/.test(c.p.tipo)) return 9;
      if (T.manga === 'corta' && t.p.tipo === 'camisa') v += f >= 3 ? .6 : .25;
      if (cab && t.p.tipo === 'polo') v += c.p.tipo === 'chaleco' ? .5 : .25; if (cab && t.p.tipo === 'playera' && /chaleco|sueter|cardigan/.test(c.p.tipo)) v += .4;
      if (T.vaquera && c.p.tipo !== 'chamarra' && !C.vaquera) v += .5; if (T.vaquera && C.vaquera) v += .7;
    }
    if (T && T.smoking && b && b.h && fam(b.h) !== 'negro') v += 1;
    if (T && B) { if (T.vaquera && b.p.formal >= 4) v += .8; if (cab && t.p.formal >= 4 && b.p.formal <= 1) v += .7; if (t.p.tipo === 'playera' && b.p.formal >= 4) v += 1; }
    if (C && B) {
      if (c.p.tipo === 'saco' && B.sport) v += 1.2; if (c.p.tipo === 'saco' && b.p.formal >= 4 && C.lino === B.lino && normal(c.c.nombre) === normal(b.c.nombre)) v -= .9;   // mismo lino y mismo color: hacen traje
      if (cab && c.p.tipo === 'chamarra' && b.p.formal >= 4) v += .5;
    }
    return v;
  }
  function contraste(a, b, q) {                // alto o bajo contraste entre arriba y abajo, según la estatura
    var d = Math.abs(lch(a).L - lch(b).L); return q.cuerpo === 'bajo' ? -d * .9 : q.cuerpo === 'alto' ? d * .25 : 0;
  }
  function ajena(m) { return m ? { v: .5, h: m.hex, e: false, k: 0, mio: m } : null; }
  function conjuntos(q, n) {
    q.pide = q.pide || {}; q.colores = q.colores || []; q.no = q.no || []; q.vistos = q.vistos || {}; var F = q.fijos || {}, M = q.mio || {}, oc = q.oc || {}, d4 = q.depto === 'caballero';
    function fija(z) { return F[z] ? [{ p: F[z].p, c: F[z].c, h: tono(F[z].c), v: 2, e: estampada(F[z].c, F[z].p), k: 0 }] : M[z] ? [ajena(M[z])] : null; }
    var tor = fija('torso') || candidatas('torso', q, 46), cap = fija('capa') || candidatas('capa', q, 34), pie = fija('piernas') || candidatas('piernas', q, 34);
    var fc = F.capa || M.capa, pc = q.pide.capa, quiereCapa = fc || (pc && pc.tipo) || (q.clima === 'frio' && !q.sinCapa), guaya = q.pide.torso && q.pide.torso.tipo === 'guayabera';
    var sinCapa = !fc && !(pc && pc.tipo) && (q.clima === 'calor' || q.sinCapa || oc.sinCapa || guaya || (F.torso && at(F.torso.p).fuera));
    if (!F.piernas && !M.piernas && !(q.pide.piernas && (q.pide.piernas.tipo || (q.pide.piernas.colores || []).length))) pie = pie.filter(function (b) { return Math.abs((b.p.formal || 2) - q.formal) <= (d4 ? 1.65 : 2.6); });   // si no hay pantalón adecuado se aconseja el color
    if (d4 && q.clima === 'frio' && q.formal <= 3.2 && !F.torso && !M.torso && !q.pide.torso) tor = [null].concat(tor);      // suéter de cuello alto: se lleva solo
    var caps = sinCapa ? [null] : quiereCapa ? (cap.length ? cap : [null]) : [null].concat(cap.slice(0, 16)), pies = pie.length ? pie : [null], R = [], tf = !F.torso && !M.torso;
    if (q.soloTorso) { caps = [null]; pies = [null]; }
    tor.forEach(function (t) {
      caps.forEach(function (c) {
        if (!t && !(c && c.p && at(c.p).solo)) return; if (t && c && t.mio && c.mio) return;
        var a = t && c && par(t.h, c.h); if (a && a.v < .5 && !t.mio && !c.mio) return;
        var base = (t ? t.v : c.v * .35) + (c ? c.v * .8 + (a ? a.v * 1.3 : 1) - .35 : .55);
        pies.forEach(function (b) {
          var x = choca(t, c, b, q); if (x >= 9) return;
          var A = t || c, d = b && par(A.h, b.h, true), e = b && c && t && par(c.h, b.h, true), tot = [t, c, b].reduce(function (s, y) { return s + (y && y.p ? precio(y.p) : 0); }, 0); if (q.total && tot > q.total) return;
          var ks = [t, c, b].map(function (y) { return y ? y.k : 0; });
          var v = base - x + (b ? b.v * .7 + d.v * 1.35 + contraste(A.h, b.h, q) + (e ? e.v * .8 - .5 : 0) : 0) + (M.saco && t ? par(t.h, M.saco.hex, true).v * 1.4 : 0) + (M.corbata && t ? par(t.h, M.corbata.hex).v + (lch(t.h).L - lch(M.corbata.hex).L > .15 ? .4 : -.4) : 0);
          if (q.colores.length) v += Math.max(ks[0] * 1.15, ks[1] * 1.05, ks[2] * .85) - (ks.filter(function (k) { return k > .5; }).length > 1 ? .25 : 0);      // el color pedido en una prenda, no en todas
          if (q.zapato && b) v += { cafe: { negro: -.6, beige: .15, marino: .2, gris: .05, azul: .1 }, negro: { cafe: -.4, beige: -.15, negro: .1, gris: .15 } }[q.zapato] ? { cafe: { negro: -.6, beige: .15, marino: .2, gris: .05, azul: .1 }, negro: { cafe: -.4, beige: -.15, negro: .1, gris: .15 } }[q.zapato][fam(b.h)] || 0 : 0;
          R.push({ v: v, torso: t, capa: c, piernas: b, ptc: a, ptp: d, total: tot });
        });
      });
    });
    if (q.barato) R.sort(function (a, b) { return a.total - b.total || b.v - a.v; }); else R.sort(function (a, b) { return b.v - a.v; });
    var out = [], us = {}, ut = {};
    R.some(function (r) {                      // que las propuestas sean distintas entre sí
      var k = [r.torso, r.capa].filter(function (x) { return x && x.p && !(F[x.p.zona] && F[x.p.zona].p === x.p); }), clave = function (x) { return x.p.id + (x.p.tipo === 'saco' ? x.c.nombre : ''); }; if (!k.length && r.piernas && r.piernas.p) k = [r.piernas]; if (k.some(function (x) { return us[clave(x)]; })) return false;
      var A = r.torso || r.capa, tc = (A.p ? A.p.tipo : '') + (r.capa && r.capa.p ? r.capa.p.tipo : '') + fam(A.h) + (tf ? '' : r.piernas ? fam(r.piernas.h) : ''); if (ut[tc] && R.length > 40) return false; ut[tc] = 1;
      if (out.length && out.every(function (o) { return o.capa && o.capa.p; }) && r.capa && !quiereCapa && out.length === n - 1 && R.some(function (z) { return !z.capa; })) return false;      // al menos una sin nada encima
      if (r.piernas && r.piernas.p && !F.piernas && out.filter(function (o) { return o.piernas && (o.piernas.p === r.piernas.p || fam(o.piernas.h) === fam(r.piernas.h)); }).length > 1 && pies.length > 4) return false;
      k.forEach(function (x) { us[clave(x)] = 1; }); out.push(r); return out.length >= n;
    });
    return out.map(function (r) {
      ['torso', 'capa', 'piernas'].forEach(function (z) { if (r[z] && r[z].mio) { (r.mio = r.mio || {})[z] = r[z]; r[z] = null; } }); if (M.saco) (r.mio = r.mio || {}).saco = ajena(M.saco);
      r.toque = toque(r, q); r.titulo = titulo(r, q); r.razon = razonar(r, q); r.consejos = consejos(r, q); return r;
    });
  }

  /* ---------- El toque final: solo con lo que hay en la tienda ---------- */
  function toque(r, q) {
    var t = r.torso, c = r.capa, b = r.piernas, chico = q.depto !== 'caballero', L = [], us = q.toques || (q.toques = {}), A = c || t; if (!A) return null;
    var corb = t && t.p.tipo === 'camisa' && !at(t.p).bd && !at(t.p).fuera && q.formal >= 3.6 && !(c && /alto|mock|cierre|polo/.test(at(c.p).cuello)), frio = q.clima === 'frio';
    if (!corb && !frio) return null;
    (window.PRODUCTOS || []).forEach(function (p) {
      if (!disponible(p) || p.zona) return; var n = normal(p.nombre), inf = /infantil/.test(n), ti = p.tipo;
      if (/escolar|uniforme/.test(n)) return;
      if (chico) { if (ti === 'tirantes' ? !(inf && corb && !c) : ti === 'moño' ? !(inf && corb) : ti === 'gorro' || ti === 'bufanda' ? !(frio && q.formal < 3.6 && (q.depto === 'bebe' ? /beb/.test(n) : /nin/.test(n))) : true) return; }
      else if (ti === 'corbata' || ti === 'moño' ? !corb || inf : ti === 'bufanda' ? !frio || /nin|beb|guante/.test(n) : true) return;
      p.colores.forEach(function (k) {
        if (!k.frente) return; var h = tono(k), e = estampada(k, p), a = par(A.h, h), x = b && par(h, b.h, true); if (e && [t, c].some(function (y) { return y && y.e; })) return;
        var v = a.v + (x ? x.v * .4 : 0) - (lch(h).C > .17 ? .2 : 0) + (ti === 'bufanda' ? (fam(h) === fam(A.h) ? -.25 : .05) : 0) + (ti === 'moño' ? (q.formal >= 4 ? .1 : -.25) - (/blanco|marino|gris|negro|vino/.test(fam(h)) || (q.oc && q.oc.id === 'patrias') ? 0 : 1) : 0) - (us[p.id + k.nombre] ? .6 : 0) + Math.random() * .1;
        if (q.oc && q.oc.id === 'luto' && !/negro|gris|marino/.test(fam(h))) v -= 2; L.push({ p: p, c: k, h: h, v: v });
      });
    });
    L.sort(function (a, b) { return b.v - a.v; }); if (L[0]) us[L[0].p.id + L[0].c.nombre] = 1; return L[0] || null;
  }

  /* ---------- Decirlo en palabras ---------- */
  function deColor(x) { if (x.mio) return x.mio.color || DECIR[fam(x.h)]; var n = String(x.c.nombre || '').toLowerCase(); return !n || /varios|estampad|\d/.test(n) ? DECIR[fam(x.h)] : n; }
  var UNO = { camisa: 'la camisa', guayabera: 'la guayabera', polo: 'la polo', playera: 'la playera', sueter: 'el suéter', cardigan: 'el cárdigan', chaleco: 'el chaleco', chamarra: 'la chamarra', sudadera: 'la sudadera', saco: 'el saco', sobrecamisa: 'la sobrecamisa', pantalon: 'el pantalón', bermuda: 'la bermuda', traje: 'el traje', corbata: 'la corbata' };
  function cual(x) { return x.mio ? 'su ' + x.mio.nombre : UNO[x.p.tipo] || 'la prenda'; }
  function de(x) { return ('de ' + cual(x)).replace(/^de el /, 'del '); }
  function Mayus(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function titulo(r, q) {
    var c = r.capa, t = r.torso, b = r.piernas, S = r.mio && r.mio.saco; if (S) return 'Con ' + (S.mio.suyo ? 'su ' : '') + S.mio.nombre + ' ' + S.mio.color;
    if (c && c.p.tipo === 'saco') return b && at(c.p).lino === at(b.p).lino && normal(c.c.nombre) === normal(b.c.nombre) && b.p.formal >= 4 ? 'De traje' : 'Con saco';
    if (c) return !t && !(r.mio && r.mio.torso) ? 'Suéter solo, sin camisa' : 'Con ' + { sueter: 'suéter', cardigan: 'cárdigan', chaleco: 'chaleco', chamarra: 'chamarra', sudadera: 'sudadera', sobrecamisa: 'sobrecamisa' }[c.p.tipo];
    if (t && at(t.p).smoking && q.formal >= 5) return 'De etiqueta'; if (t) return { guayabera: 'De guayabera', polo: 'De polo', playera: 'De playera' }[t.p.tipo] || (at(t.p).vaquera ? 'Vaquero' : q.formal >= 3.6 ? 'De vestir' : 'Camisa casual'); return 'Pantalón';
  }
  function frase(q, k, L) { var n = q.frases || (q.frases = {}); n[k] = (n[k] || 0) + 1; return L[(n[k] - 1) % L.length]; }
  function razonar(r, q) {
    var s = [], t = r.torso || (r.mio && r.mio.torso), c = r.capa || (r.mio && r.mio.capa), b = r.piernas || (r.mio && r.mio.piernas), S = r.mio && r.mio.saco, A = t || c, d = r.ptp, a = r.ptc;
    if (S && t) { var ps = par(t.h, S.h, true); s.push(ps.dL > .3 ? 'El ' + deColor(t) + ' ' + de(t) + ' resalta sobre el ' + S.mio.color + ' del ' + S.mio.nombre + '.' : Mayus(cual(t)) + ' en ' + deColor(t) + ' acompaña al ' + S.mio.nombre + ' ' + S.mio.color + ' sin competir.'); }
    else if (r.titulo === 'De traje') s.push('Saco y ' + b.p.tipo.replace('pantalon', 'pantalón') + ' son de la misma tela y color, así que se llevan como traje.');
    else if (b && A && d) {
      if (d.fa === d.fb && d.dL < .12) s.push('De arriba a abajo en ' + (NEUTROS[d.fa] ? DECIR[d.fa] : 'el mismo tono') + ': alarga la figura y se ve sobrio.');
      else if (d.dL > .3) s.push('El ' + deColor(A) + ' ' + de(A) + ' y el ' + deColor(b) + ' ' + de(b) + frase(q, 'c', [' hacen un contraste limpio.', ' se separan bien: uno claro, otro oscuro.', ' se distinguen a primera vista.']));
      else if (d.por === 'neutro') s.push(NEUTROS[d.fb] ? Mayus(cual(A)) + ' lleva el color y el ' + deColor(b) + ' de abajo la deja lucir.' : 'El ' + deColor(b) + ' lleva el color y ' + cual(A) + ' lo acompaña.');
      else s.push('El ' + deColor(A) + ' y el ' + deColor(b) + ' son tonos tranquilos que no compiten.');
    }
    if (a && t && c && r.titulo !== 'De traje') s.push(a.fa === a.fb ? Mayus(cual(c)) + ' sigue el mismo tono de ' + cual(t) + '.' : a.dL > .3 ? Mayus(cual(c)) + ' en ' + deColor(c) + frase(q, 'e', [' enmarca ', ' da fondo a ', ' hace resaltar ']) + cual(t) + '.' : a.por === 'neutro' ? 'Entre ' + cual(c) + ' y ' + cual(t) + ' solo uno lleva color, así no compiten.' : Mayus(cual(c)) + ' en ' + deColor(c) + ' se lleva bien con ' + cual(t) + '.');
    if (r.torso && r.torso.e) s.push('El dibujo va solo en ' + cual(t) + '; lo demás, liso.'); else if (r.capa && r.capa.e) s.push('El dibujo lo lleva ' + cual(c) + '; por dentro, liso.');
    if (r.torso && at(r.torso.p).lino && q.clima === 'calor') s.push('El lino deja pasar el aire.'); else if (r.torso && r.torso.p.tipo !== 'playera' && q.clima === 'calor' && at(r.torso.p).algodon) s.push('El algodón es fresco para el calor.');
    if (!s.length && A) s.push('Un ' + deColor(A) + ' liso va con casi todo.');
    if (q.cuerpo === 'bajo' && d && d.dL < .3) s.push('Poco contraste entre arriba y abajo ayuda a verse más alto.'); if (q.cuerpo === 'robusto' && A && lch(A.h).L < .5) s.push('El tono oscuro estiliza.');
    return s.filter(Boolean).slice(0, 3).join(' ');
  }
  // Color de zapato según el pantalón
  function zapatos(h, f, tipo) {
    var k = fam(h), L = lch(h).L; if (tipo === 'vaquero') return 'botas, o tenis lisos si es para diario';
    if (f >= 5) return 'negros de agujeta, bien lustrados';
    if (f >= 3.4) return { negro: 'negros', marino: 'café oscuro o negros', gris: L < .5 ? 'negros o vino' : 'café o negros', beige: 'café claro o miel', cafe: 'café, un tono más oscuro que el pantalón', azul: 'café', olivo: 'café', verde: 'café' }[k] || 'café oscuro';
    return { negro: 'negros o tenis blancos', marino: 'café o tenis blancos', gris: 'café, o tenis blancos', beige: 'mocasines café o tenis blancos', cafe: 'botín café', azul: 'café o tenis blancos', olivo: 'café' }[k] || 'café o tenis lisos';
  }
  // Color de corbata según traje (o pantalón) y camisa
  function corbata(ht, hs, e, luto) {
    var c = fam(ht), s = hs ? fam(hs) : 'marino'; if (luto) return 'negra lisa';
    var x = { marino: 'vino o azul marino', gris: 'vino o azul marino', negro: 'negra, plata o vino', beige: 'café o azul marino', cafe: 'verde oscuro o vino', azul: 'azul marino o vino', olivo: 'café o vino' }[s] || 'azul marino o vino';
    if (c === 'rosa') x = s === 'marino' || s === 'azul' ? 'azul marino' : 'azul marino o gris'; else if (c === 'morado') x = 'morado oscuro o azul marino'; else if (c === 'vino' || c === 'rojo') x = 'negra o gris'; else if (c === 'negro') x = 'negra o plata'; else if (c === 'marino' || c === 'azul') x = 'plata o vino'; else if (c === 'verde' || c === 'olivo') x = 'azul marino o café'; else if (c === 'amarillo') x = 'azul marino';
    return x + (e ? ', lisa, porque la camisa ya trae dibujo' : ', lisa o con raya o punto discreto');
  }
  function sacoPara(b, q) {
    var k = b ? fam(b.h) : ''; if (q.oc && q.oc.id === 'luto') return 'negro o gris oxford';
    return { negro: 'negro, o gris si no busca traje completo', marino: 'azul marino, o gris claro para combinar', gris: 'azul marino, o del mismo gris', beige: 'azul marino', cafe: 'beige o azul marino', azul: 'gris', olivo: 'café' }[k] || 'azul marino';
  }
  function hayMarca(id) { return (window.MARCAS || []).some(function (m) { return m.id === id; }); }
  function pantalonPara(h, formal, q) {
    var L = Object.keys(ABAJO).filter(function (k) { return k !== 'verde' && (formal < 3.4 || k !== 'olivo'); }).map(function (k) { return [k, par(h, hexDe(DECIR[k]) || '#888888', true).v + (q.oc && q.oc.pan && q.oc.pan[k] || 0)]; }).sort(function (a, b) { return b[1] - a[1]; });
    return lista(L.slice(0, 2).map(function (x) { return DECIR[x[0]]; }), ' o ');
  }
  function consejos(r, q) {
    var L = [], t = r.torso || (r.mio && r.mio.torso), c = r.capa, b = r.piernas || (r.mio && r.mio.piernas), S = r.mio && r.mio.saco, f = q.formal, T = r.torso && at(r.torso.p), ab = S || b, cab = q.depto === 'caballero', luto = q.oc && q.oc.id === 'luto', pil = {};
    if (!ab && (t || c)) L.push(['Pantalón', Mayus(pantalonPara((c || t).h, f, q)) + (f < 2.7 ? ', o de mezclilla oscura' : '') + ', de los que ya tenga.']);
    if (T && r.torso.p.tipo === 'camisa' && T.smoking && f >= 5) L.push(['Corbata', 'Moño negro. La corbata larga no va con esmoquin.']);
    else if (t && !(r.toque && /corbata|moño/.test(r.toque.p.tipo)) && f >= 3.6 && (cab || q.depto === 'juvenil') && (!T || (r.torso.p.tipo === 'camisa' && !T.fuera && !T.smoking)) && !(c && /alto|mock|cierre|polo/.test(at(c.p).cuello)) && !(r.mio && r.mio.corbata)) L.push(['Corbata', Mayus(corbata(t.h, S ? S.h : c && c.p.tipo === 'saco' ? c.h : b && b.h, r.torso && r.torso.e, luto)) + '.']);
    if (cab && f >= 3.6 && !S && !(c && c.p.tipo === 'saco') && !(T && T.fuera)) L.push([f >= 5 ? 'Smoking' : 'Saco', f >= 5 ? 'Negro, con solapa de satín.' : Mayus(sacoPara(b, q)) + '.']);
    if (ab && (cab || q.depto === 'juvenil')) L.push(['Zapatos', Mayus(zapatos(ab.h, f, b && b.p && at(b.p).vaquera ? 'vaquero' : '')) + '.']);
    else if (ab && f >= 3.4) L.push(['Zapatos', 'Mocasines o zapatos café o azul marino, con calcetín del tono del pantalón.']);
    if (T && T.fuera) L.push(['Cómo llevarla', r.torso.p.tipo === 'guayabera' ? 'Por fuera del pantalón y sin corbata.' : 'Por fuera del pantalón.']);
    else if (c && c.p.tipo === 'chaleco' && f >= 3.4) L.push(['Cómo llevarlo', 'La camisa fajada y, si el chaleco es de botones, el último va abierto.']); else if (c && at(c.p).cuello === 'v' && t) L.push(['Cómo llevarlo', 'El cuello de la camisa va por dentro del suéter.']); else if (c && at(c.p).cuello === 'redondo' && r.torso && r.torso.p.tipo === 'camisa') L.push(['Cómo llevarlo', 'Solo se asoma el cuello de la camisa, sin corbata.']);
    else if (T && r.torso.p.tipo === 'camisa' && f < 3 && T.manga === 'larga') L.push(['Cómo llevarla', 'Con las mangas a medio antebrazo se ve más relajada.']);
    return L.filter(function (x) { return !pil[x[0]] && (pil[x[0]] = 1); }).slice(0, 4);
  }

  /* ---------- Entender lo que escribe el cliente ---------- */
  var TIPOS = [['guayabera', /guayaberas?/], ['camisa', /(?:sobre)?camisas?(?! de futbol)/], ['polo', /polos?\b/], ['playera', /playeras?|camisetas?/], ['sueter', /sueter(?:es)?|sweater|jersey/], ['cardigan', /cardigans?/], ['chaleco', /chalecos?/], ['chamarra', /chamarras?|abrigos?|chaquetas?|rompevientos/], ['sudadera', /sudaderas?|hoodie/], ['traje', /trajes?(?! de bano)/], ['saco', /sacos?|blazers?|americanas?/], ['pantalon', /pantalon(?:es)?|jeans?|vaqueros\b|chinos\b/], ['bermuda', /bermudas?|shorts?/],
    ['cinturon', /cinturon(?:es)?|cintos?/], ['calcetines', /calcetin(?:es)?|calcetas?/], ['gorro', /gorr[ao]s?/], ['bufanda', /bufandas?|guantes?/], ['pijama', /pijamas?/], ['ropa interior', /boxers?|calzon(?:es|cillos)?|ropa interior|trusas?/], ['corbata', /corbatas?/], ['moño', /monos?|corbatin(?:es)?|pajaritas?|fajas?/], ['sombrero', /sombreros?|texanas?|tejanas?/], ['zapatos', /zapatos?|botas?|botin(?:es)?|tenis|mocasin(?:es)?|calzado/], ['cartera', /carteras?/], ['tirantes', /tirantes?/], ['mameluco', /mamelucos?|petos?/], ['conjunto', /pants\b|conjunto deportivo/], ['bolsa', /mochilas?|loncheras?|panaleras?|cangureras?|neceser(?:es)?/], ['bebe', /mantas?|cambiador(?:es)?|cobijas?/]];
  var ZONA = { camisa: 'torso', guayabera: 'torso', polo: 'torso', playera: 'torso', sueter: 'capa', cardigan: 'capa', chaleco: 'capa', chamarra: 'capa', sudadera: 'capa', saco: 'capa', pantalon: 'piernas', bermuda: 'piernas' };
  var PLURAL = { camisa: 'camisas', guayabera: 'guayaberas', polo: 'polos', playera: 'playeras', sueter: 'suéteres', cardigan: 'cárdigans', chaleco: 'chalecos', chamarra: 'chamarras', sudadera: 'sudaderas', saco: 'sacos', traje: 'trajes', pantalon: 'pantalones', bermuda: 'bermudas', cinturon: 'cinturones', calcetines: 'calcetines', gorro: 'gorros y gorras', bufanda: 'bufandas y guantes', pijama: 'pijamas', 'ropa interior': 'ropa interior', corbata: 'corbatas', 'moño': 'moños', sombrero: 'sombreros', zapatos: 'zapatos', cartera: 'carteras', tirantes: 'tirantes', mameluco: 'mamelucos y petos', conjunto: 'conjuntos deportivos', bolsa: 'mochilas', bebe: 'mantas y cambiadores' };
  var SING = { sueter: 'suéter', cardigan: 'cárdigan', pantalon: 'pantalón', cinturon: 'cinturón', calcetines: 'opción', tirantes: 'opción', bufanda: 'opción', gorro: 'opción', 'ropa interior': 'opción', bolsa: 'mochila', bebe: 'opción', conjunto: 'conjunto', zapatos: 'par' }, FEM = { camisa: 1, guayabera: 1, playera: 1, chamarra: 1, sudadera: 1, bermuda: 1, corbata: 1, polo: 1 };
  // Palabras que conviene reconocer aunque vengan con un dedazo
  var SABE = 'guayabera camisa playera sueter cardigan chaleco chamarra sudadera pantalon bermuda corbata bufanda sombrero zapatos calcetines pijama traje boda graduacion bautizo comunion entrevista oficina trabajo funeral velorio navidad posada cumpleanos aniversario restaurante palenque vacaciones casual formal elegante combinar combina conjunto outfit recomienda manga larga corta cuadros rayas estampado blanco negro marino beige verde amarillo naranja morado oxford celeste barato economico presupuesto talla mediana grande invierno verano fresco abrigado moreno robusto delgado marcas horario entrega descuento oferta regalo esposo abuelo sobrino ahijado etiqueta algodon mezclilla'.split(' ');
  var COMUN = {}; 'solos verte vengo tengo tiene tienen quiero quieres puedo puede busco hacer donde cuando cuanto cuales junto juntos grado grados largo corto corta cortas negra negros blanca blancos padre madre madres hermano amigo amiga jefe mejor mucho mucha muchas otras otros otra algun alguna alguno rapido menos mayor menor sobre entre hasta desde estoy estas estan usted ustedes gracias buenas buenos bueno buena favor porfa mande tarde tardes noche noches manana ayuda clase curso campo pesos precio precios casado casada novio novia combino lleva llevar llevo poner pongo ponerme vestir viste visto prenda prendas ropa color colores claro clara claros oscuro oscura liso lisa lisos rosas rojos rojas verdes azules grises cafes marca tallas camina junta formales casuales trabajas sirve gusta gustan salir bailar playa playas fiesta fiestas comida cenar comer viaje viajar calor calores frios fria hombre hombres mujer ninos'.split(' ').forEach(function (w) { COMUN[w] = 1; });
  function lejos(a, b) { var d = [], i, j; for (i = 0; i <= a.length; i++) { d[i] = [i]; for (j = 1; j <= b.length; j++) d[i][j] = i ? Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] ? d[i - 2][j - 2] + 1 : 99) : j; } return d[a.length][b.length]; }
  var inventario = null;
  function corregir(t) {
    if (!inventario) { inventario = {}; (window.PRODUCTOS || []).forEach(function (p) { normal(p.nombre + ' ' + p.colores.map(function (c) { return c.nombre; }).join(' ')).split(/[^a-z]+/).forEach(function (w) { inventario[w] = 1; }); }); Object.keys(window.COLORES || {}).forEach(function (k) { k.split(' ').forEach(function (w) { inventario[w] = 1; }); }); (window.MARCAS || []).forEach(function (m) { normal(m.nombre).split(/\W+/).forEach(function (w) { inventario[w] = 1; }); }); }
    return t.replace(/[a-z]{5,}/g, function (w) {
      var s = w.replace(/(es|s)$/, ''); if (COMUN[w] || inventario[w] || inventario[s] || SABE.indexOf(w) > -1 || SABE.indexOf(s) > -1 || OCASIONES.some(function (o) { return o.re.test(w); })) return w;
      var m = SABE.map(function (k) { return [lejos(w, k), k]; }).concat(/s$/.test(w) ? SABE.map(function (k) { return [lejos(s, k), k]; }) : []).sort(function (a, b) { return a[0] - b[0]; }), max = w.length > 7 ? 2 : 1;
      return m[0][0] <= max && m[0][1][0] === w[0] && (!m[1] || m[1][0] > m[0][0] || m[1][1] === m[0][1]) ? m[0][1] : w;
    });
  }
  var palabrasColor = null, NOCOLOR = { agua: 1, noche: 1, miel: 1, oro: 1, nuez: 1, nata: 1, perla: 1, mezclilla: 1, carbon: 1, trigo: 1, paja: 1, humo: 1, piedra: 1, arena: 0, cemento: 1, lino: 1, limon: 0, maiz: 1 };
  function coloresEn(s) {                      // colores con su lugar en la frase; los que van tras «sin», «no»… se excluyen
    if (!palabrasColor) palabrasColor = Object.keys(window.COLORES || {}).filter(function (k) { return !NOCOLOR[k] && k.length > 3; }).sort(function (a, b) { return b.length - a.length; });
    var si = [], no = [];
    palabrasColor.forEach(function (k) {
      var re = new RegExp('(\\b(?:sin|no|nada de|menos|excepto|que no sea[n]?|odio|no me gusta el)\\s+(?:quiero\\s+|me gusta el\\s+|me gusta\\s+|en\\s+|de\\s+|sea\\s+|color\\s+|el\\s+)*)?\\b' + k + '\\b', 'g'), m;
      while ((m = re.exec(s))) { var i = m.index + m[0].length - k.length; if (/ (claro|oscuro)$/.test(s.slice(i, i + k.length + 7)) && 0) break; (m[1] ? no : si).push([i, k]); s = s.slice(0, i) + k.replace(/./g, '·') + s.slice(i + k.length); }
    });
    var o = function (a, b) { return a[0] - b[0]; }; return { si: si.sort(o), no: no.map(function (x) { return x[1]; }) };
  }
  var NUM = { un: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16 };
  function leer(txt) {
    var crudo = normal(txt).replace(/(\d)[,.](\d{3})\b/g, '$1$2'), t = corregir(crudo.replace(/[¿?¡!.,;:()"«»]+/g, ' ').replace(/\s+/g, ' ').trim());
    t = t.replace(/\b(roj|blanc|negr|amarill|morad)[ao]s?\b/g, '$1o').replace(/\b(azul|gris)es\b/g, '$1').replace(/\b(cafe|verde|vino|beige|rosa|naranja|celeste|marino)s\b/g, '$1').replace(/\boscur[ao]s?\b/g, 'oscuro').replace(/\bclar[ao]s?\b/g, 'claro').replace(/\b(marron)(es)?\b/g, 'cafe').replace(/\bazul turqui\b/g, 'azul marino').replace(/\bnavy\b/g, 'marino').replace(/\bbeis\b|\bkaki\b/g, 'beige').replace(/\b(camel|crema)\b/g, 'beige');
    var q = { t: t, pide: {}, mio: {}, atr: {}, tipos: [] }, m, co = coloresEn(t), E = function (re) { return re.test(t); };

    // Para quién
    m = /\b(\d{1,2}|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieciseis) (anos|anitos|ano|anito)\b/.exec(t); var ed = m && (NUM[m[1]] || +m[1]);
    if (/anos de casad|aniversario/.test(t)) ed = 0;
    if (ed && ed < 18) { q.edad = ed; q.depto = ed < 2 ? 'bebe' : ed <= 9 ? 'nino' : 'juvenil'; if (ed === 2 || ed === 3) q.depto = /bebe/.test(t) ? 'bebe' : 'nino'; }
    else if ((m = /\b(\d{1,2}) meses\b/.exec(t))) { q.depto = 'bebe'; q.meses = +m[1]; q.edad = +m[1] >= 12 ? Math.round(+m[1] / 12) : .5; }
    else if (E(/recien nacido/)) { q.depto = 'bebe'; q.meses = 0; }
    else if (E(/\bbebes?\b|\bbb\b/)) q.depto = 'bebe';
    else if (E(/adolescente|muchacho|juvenil|\bjoven(cito)?\b|secundaria|\bprepa\b/)) q.depto = 'juvenil';
    else if (E(/\bnin[o]s?\b|\bhijos?\b|\bhijito\b|\bnietos?\b|ahijado|sobrino|chamaco|escuela|primaria|kinder|\bpaje\b/)) q.depto = 'nino';
    else if (E(/hombre|caballero|\bsenor\b|\bpapa\b|esposo|marido|novio|abuelo|suegro|jefe|adulto|hermano|\btio\b|para mi\s*$|\bsoy\b|\bmi (complexion|piel)\b/)) q.depto = 'caballero';
    q.mujer = E(/\bmujer|\bdamas?\b|\bninas?\b|vestido|falda|blusa|esposa|\bmama\b|\bnovia|senora|\bhija|\bsobrina|\bella\b|tacones/) && !E(/novio|esposo|marido|damas de honor|(boda|fiesta|cumple\w*|xv|quince) de (mi|la|una) /);

    // Ocasión, clima y gustos
    OCASIONES.some(function (o) { if (o.re.test(t)) { q.oc = o; q.formal = o.f; q.ocasion = o.nom; return true; } return false; });
    if (q.oc && q.oc.id === 'golf' && E(/^((?!golf).)*club de/)) q.oc = q.formal = q.ocasion = undefined;
    if (q.oc && q.oc.id === 'xv' && E(/(tengo|hasta|menos de|son) quince/)) q.oc = q.formal = q.ocasion = undefined;
    if (q.oc && q.oc.clima) q.clima = q.oc.clima; if (E(/\bfrio|invierno|abrig|calient|navidad|posada|nevad|sierra/)) q.clima = 'frio'; if (E(/calor|verano|fresc|primavera|sudo|transpir/)) q.clima = 'calor';
    if (q.oc && q.oc.id === 'boda' && E(/noche/)) q.noche = 1;
    if (E(/robust|gordit|\bgordo|llenit|panz|barrig|corpulent|talla extra|sobrepeso|complexion grande/)) q.cuerpo = 'robusto'; else if (E(/delgad|\bflac|flaquit/)) q.cuerpo = 'delgado'; else if (E(/\bbajit|chaparr|\bbajo de estatura|soy bajo|estatura baja/)) q.cuerpo = 'bajo'; else if (E(/\bsoy (muy )?alto|muy alto|estatura alta/)) q.cuerpo = 'alto';
    if (E(/moren|piel oscuro|trigueno|apinonad/)) q.piel = 'moreno'; else if (E(/\bguero|piel claro|blanco de piel|palid|soy (muy )?blanco|\bpiel blanco/)) { q.piel = 'claro'; co.si = co.si.filter(function (x) { return x[1] !== 'blanco'; }); } else if (E(/canas|canoso|pelo gris/)) { q.piel = 'cano'; }
    if (E(/\bslim\b|entallad|ajustad|pegad/)) q.atr.corte = 'slim'; else if (E(/comfort|holgad|suelt|amplio|amplia/)) q.atr.corte = 'comfort'; else if (E(/corte regular|regular fit/)) q.atr.corte = 'regular';
    if (E(/manga corta/)) q.atr.manga = 'corta'; else if (E(/manga larga/)) q.atr.manga = 'larga';
    if (E(/cuadros?\b|cuadrad/)) q.atr.dibujo = 'cuadros'; else if (E(/\brayas?\b|\brayad|lineas/)) q.atr.dibujo = 'rayas'; else if (E(/estampad|flores|floread/)) q.atr.dibujo = 'estampado'; else if (E(/\bliso|\blisa|sin (dibujo|estampado)/)) q.atr.dibujo = 'liso';
    if (E(/tortuga|cuello alto|\bmock\b/) && E(/cuello|sueter/)) q.atr.cuello = 'alto'; else if (E(/cuello (en )?v\b/)) q.atr.cuello = 'v'; else if (E(/cuello redondo/)) q.atr.cuello = 'redondo'; else if (E(/con (cierre|zipper|cremallera)/)) q.atr.cuello = 'cierre';
    if (E(/\blino\b/)) q.atr.lino = 1; if (E(/algodon/)) q.atr.algodon = 1; if (E(/(camisa|chamarra|chaleco)s? (de mezclilla|vaquer)/)) q.atr.vaquera = 1;
    if (E(/(mas|algo|colores?|tonos?) claro/) && !co.si.length) q.tono = 'claro'; if (E(/(mas|algo|colores?|tonos?) oscuro/) && !co.si.length) q.tono = 'oscuro';
    if (E(/sin (sueter|chaleco|saco|chamarra|nada encima|cardigan)/)) q.sinCapa = 1;

    // Prendas, y qué color va con cuál: «camisa blanca con mi pantalón gris»
    var G = []; TIPOS.forEach(function (x) { var re = new RegExp('\\b(?:' + x[1].source + ')', 'g'), k; while ((k = re.exec(t))) { if (!G.some(function (g) { return k.index < g.fin && k.index + k[0].length > g.i; })) G.push({ tipo: x[0], i: k.index, fin: k.index + k[0].length, pal: k[0] }); } });
    if (E(/camisa|chamarra|chaleco/)) G = G.filter(function (g) { return !(g.pal === 'vaqueros' && /(camisa|chamarra|chaleco)s?\s$/.test(t.slice(0, g.i))); });
    G = G.filter(function (g) { return !/\bsin (el |la |un |una )?$/.test(t.slice(0, g.i)); }).sort(function (a, b) { return a.i - b.i; });
    var sueltos = []; co.si.forEach(function (x) { var g = G.filter(function (g) { return g.fin <= x[0]; }).pop(); if (g && t.slice(g.fin, x[0]).trim().split(/\s+/).filter(Boolean).length <= 4 && !/\b(con|para|y (un|una|mi))\b/.test(t.slice(g.fin, x[0]))) { (g.col = g.col || []).push(x[1]); } else sueltos.push(x[1]); });
    G.forEach(function (g, i) {
      var an = t.slice(Math.max(0, g.i - 34), g.i), z = ZONA[g.tipo];
      g.mia = /\b(tengo|traigo|llevo|compre|con mis?|mis?|usare|voy a (usar|llevar|ir de)|me voy a poner|me regalaron|ya puse|para (mi|un|una|el|unos|unas)|combin\w+ (con )?(un|una|mi|el|la)|(va|queda|pongo|uso|quedan|van) (bien )?con (un|una|el|la|unos|unas|mi|mis)?)\s*(un|una|unos|unas|mi|mis|el|la)?\s*$/.test(an);
      if (i && G[i - 1].mia && /^( [a-z]+){0,3} (y|con)( una?| mi| unos)? $/.test(t.slice(G[i - 1].fin, g.i))) g.mia = true;       // «tengo un traje gris y una corbata vino»
      if (g.tipo === 'zapatos') { if (g.col) q.zapato = /cafe|miel|camel|tabaco|chocolate/.test(g.col[0]) ? 'cafe' : /negro/.test(g.col[0]) ? 'negro' : ''; }
      if (g.tipo === 'pantalon' && /jean|mezclilla|vaquer/.test(t.slice(g.i, g.fin + 14))) g.vaquero = 1;
      if (g.vaquero && !g.col) g.colM = '#3f5777';
      if (g.mia && (g.col || g.colM) && (z || g.tipo === 'traje' || g.tipo === 'corbata')) q.mio[g.tipo === 'traje' || g.tipo === 'saco' ? 'saco' : g.tipo === 'corbata' ? 'corbata' : z] = { tipo: g.tipo, nombre: g.vaquero ? 'pantalón de mezclilla' : SING[g.tipo] || g.tipo, color: g.col ? DECIR[g.col[0]] || g.col[0] : 'azul', hex: g.col ? hexDe(g.col[0]) : g.colM, suyo: /\b(mi|mis|tengo|traigo|llevo|compre|regalaron|puse)\b/.test(an) };
      else { if (q.tipos.indexOf(g.tipo) < 0) q.tipos.push(g.tipo); if (z) { var y = q.pide[z] = q.pide[z] || {}; if (!y.tipo) { y.tipo = g.tipo; if (g.vaquero) y.vaquero = 1; } if (g.col) y.colores = (y.colores || []).concat(g.col); } else if (g.col) { q.colTraje = g.tipo === 'traje' ? g.col[0] : q.colTraje; q.colFuera = g.col; } }
    });
    if (E(/pantalon( de)? vestir/) && q.pide.piernas) q.pide.piernas.vestir = 1;
    q.prendas = G; q.colores = sueltos; q.todos = co.si.map(function (x) { return x[1]; }); q.no = co.no;

    if ((m = /(?:menos de|hasta|maximo|max|no mas de|abajo de|debajo de|presupuesto(?: de)?|tengo|gastar|\$)\s*\$?\s*(\d{3,6})/.exec(crudo) || /(\d{3,5})\s*(?:pesos|varos|baros)/.exec(crudo))) q.tope = +m[1];
    if ((m = /\b(?:talla|tallas|soy|uso)\s+(?:de\s+)?(\d{1,2}(?:\.5)?|xs|s|m|l|xl|xxl|2xl|3xl|ch|g|eg|chica|mediana|grande|extra grande)\b(?! (?:anos|meses))/.exec(crudo))) q.talla = m[1].toUpperCase(); if ((m = /\b(?:cintura|cuello)\s+(\d{2}(?:\.5)?)\b/.exec(crudo))) q.talla = m[1];
    (window.MARCAS || []).forEach(function (b) { if (new RegExp('\\b' + normal(b.nombre).replace(/[^a-z0-9]+/g, '\\W+') + '\\b').test(crudo) || (b.id === 'uxmal' && /uxmal/.test(t)) || (b.id === 'el-caballo-1892' && /\bel caballo\b/.test(t))) q.marca = b.id; });
    q.mas = E(/mas barat|economic|mas accesible|menos car|\bbarat/) ? 'barato' : E(/mas formal|mas elegante|mas arreglad/) ? 'formal' : E(/mas casual|menos formal|mas sencill|mas relajad/) ? 'casual' : E(/\b(otr[ao]s?|mas opciones|diferente|no me (gust|convenc)|cambia\w*)\b/) ? 'otra' : '';
    q.pideConjunto = E(/combin|conjunto|vestir\b|vist[eo]\b|vestirme|outfit|que me pongo|ponerme|que (uso|llevo)|llevar puesto|\blook\b|sugi|recomiend|aconsej|ayud|arma|como (voy|ir)\b|\bir a\b/);
    q.regalo = E(/regal(o|ar|arle)|obsequio|dia del padre/) && !E(/me regal/);
    q.verbo = E(/\b(tienen?|hay|muestr\w+|ensen\w+|busco|quiero ver|ver|venden|manejan|necesito|quiero)\b/);
    q.sigue = E(/^(pero|mejor|y\b|sin\b|con\b|que (no )?sea|en\b|ahora|algo mas|mas\b|de manga|otr[ao]|cambi)/);
    return q;
  }

  /* ---------- Lo que El Sastre sabe explicar ---------- */
  function veredicto(ha, hb, na, nb, bajo) {
    var p = par(ha, hb, bajo), v = p.v; if (p.fa === p.fb && p.dL < .1) return [NEUTROS[p.fa] ? .7 : .5, NEUTROS[p.fa] ? 'Se puede: ' + na + ' con ' + nb + ' es un conjunto de un solo tono. Para que no parezca que quiso igualarlos y no pudo, busque telas o tonos claramente distintos.' : 'Con cuidado: son casi el mismo color. Mejor que uno sea más claro que el otro.'];
    return v >= .84 ? [v, 'Sí, ' + na + ' con ' + nb + ' es de las combinaciones más seguras.'] : v >= .68 ? [v, 'Sí se llevan bien: ' + (p.dL > .3 ? 'uno es claro y el otro oscuro, y eso los separa.' : NEUTROS[p.fa] || NEUTROS[p.fb] ? 'uno es neutro y deja lucir al otro.' : 'son colores cercanos.')] :
      v >= .56 ? [v, 'Se puede, pero no es lo que más luce. Ayuda que uno sea bastante más claro que el otro.'] : [v, 'Yo lo evitaría: ' + (NEUTROS[p.fa] && NEUTROS[p.fb] ? 'los dos son oscuros o muy parecidos y se confunden sin llegar a contrastar.' : 'los dos llaman la atención y compiten.')];
  }
  var SABER = [
    [/que (es|significa|quiere decir).*(etiqueta|cocktail|coctel|formal|casual|smart|gala|black)|codigo de vestimenta|dress code|diferencia.*(formal|etiqueta|coctel)/, 'De más a menos formal: etiqueta es smoking negro con moño; formal es traje oscuro con corbata; cóctel es traje, con corbata opcional; casual elegante es saco o suéter con pantalón de vestir o de gabardina; y casual es polo, camisa o mezclilla. Si la invitación no lo dice, pregunte: es lo correcto.', ['Para una gala', 'Para una boda', 'Para la oficina, casual']],
    [/coctel|cocktail/, 'Cóctel queda entre formal y casual: traje o saco con camisa lisa, y la corbata es opcional. Si no lleva saco, un chaleco sobre camisa blanca cumple.', ['Para una boda', 'Camisa blanca con chaleco']],
    [/guayabera.*(fajad|por dentro|por fuera|corbata|se usa|se lleva|formal)|como (se )?(usa|lleva).*guayabera/, 'La guayabera va siempre por fuera del pantalón y sin corbata. La de manga larga y lino es la formal, buena para una boda de día; la de manga corta es para diario. Con pantalón de vestir beige o azul marino queda muy bien.', ['Una guayabera para boda en la playa', 'Guayaberas de lino']],
    [/(nudo|anudar|amarr\w+|como.*(hago|hacer|pongo)).*corbata/, 'El nudo sencillo sirve para casi todo: cruce la parte ancha sobre la angosta, dé la vuelta por atrás, vuelva a cruzar por delante, métala por el cuello desde abajo y pásela por el lazo del frente. La punta debe llegar a la hebilla. Si el cuello de la camisa es muy abierto, use el medio Windsor, que es más ancho.', ['¿Qué corbata va con camisa rosa?', 'Para una boda']],
    [/(raya|cuadro|estampad|dibujo).*(con|y).*(raya|cuadro|estampad|dibujo)|mezclar|dos estampados/, 'Se puede, con dos condiciones: que un dibujo sea chico y el otro grande, y que compartan un color. Si no quiere pensarle, un solo dibujo por conjunto y lo demás liso nunca falla; así armo yo los míos.', ['Camisa de cuadros para diario', 'Camisa de rayas para la oficina']],
    [/(puno|manga).*(asom|ver|salir|medida)|como.*(quedar|queda|ajust|entall).*(saco|camisa|pantalon|traje)/, 'El saco debe cerrar sin jalar y el hombro terminar donde termina el suyo. Del puño de la camisa se asoma como un centímetro. En el cuello abrochado debe caber un dedo o dos, y el pantalón apenas quiebra sobre el zapato. En la tienda se lo ajustan.', ['Para una entrevista']],
    [/\b(que|cual) talla|como.*(medir|medida)|tomar.*medidas|no se (que|mi) talla/, 'Para camisa, mida el contorno del cuello donde abrocha y el pecho por debajo de los brazos. Como guía, cuello 15 a 15.5 suele ser mediana, 16 a 16.5 grande y 17 a 17.5 extra grande. Para pantalón, mida la cintura donde se lo pone. Cada marca cambia un poco: confírmelo en la tienda.', ['Camisas talla M', 'Pantalón talla 34']],
    [/diferencia.*(slim|regular|comfort|americano|corte)|que es.*(slim|regular fit|comfort|corte americano)|que corte/, 'Slim va pegado al cuerpo, para complexión delgada. Regular es el corte de siempre, con holgura normal. Comfort y americano son más amplios en pecho y cintura, cómodos para complexión robusta o para estar sentado todo el día.', ['Soy delgado, algo para la oficina', 'Soy robusto, algo formal']],
    [/arrug|planch|lavar|lavado|cuidar|cuidado/, 'El lino se lava en agua fría, se cuelga húmedo y se plancha todavía húmedo; que arrugue es normal. Los suéteres de lana, a mano y extendidos, nunca colgados. Las camisas marcadas Wrinkle Free casi no necesitan plancha. Lo seguro siempre es la etiqueta de la prenda.', ['Camisas que no se arrugan']],
    [/(sirve|bueno|mejor) (tela|para el calor)|que tela|telas? (fresc|para)/, 'Para calor, lino primero y algodón después, en colores claros. Para frío, lana o acrílico en capas: camisa, suéter y chamarra. Las mezclas con poliéster se arrugan menos, pero respiran menos.', ['Algo fresco para el calor', 'Algo para el frío']]
  ];

  /* ---------- Conversación ---------- */
  var CHIPS = ['Para una boda', 'Para la oficina', 'Tengo un traje gris', 'Para mi hijo de 6 años', 'Un regalo para mi papá'];
  var QUIEN = { caballero: 'caballero', nino: 'niño', juvenil: 'muchacho', bebe: 'bebé' };
  function limpia() { return { depto: 'caballero', formal: 2, clima: '', colores: [], no: [], tipos: [], pide: {}, mio: {}, atr: {}, max: 0, total: 0, talla: '', edad: 0, marca: '', vistos: {}, ocasion: '', oc: null, cuerpo: '', piel: '', zapato: '', tono: '' }; }
  function Sastre() { this.m = limpia(); this.ultimo = null; }
  function hayDe(tipo, depto) { return (window.PRODUCTOS || []).some(function (p) { return p.tipo === tipo && (!depto || p.depto === depto) && disponible(p); }); }
  Sastre.prototype.responder = function (txt, puesto) {
    var T = window.Tienda, q = leer(txt), t = q.t, m = this.m, P = window.PRODUCTOS || [], C = window.TORTUGA || {}, E = function (re) { return re.test(t); };
    var wa = function (msj) { return T.linkWhatsApp(msj); }, corto = t.split(/\s+/).length;
    if (q.mujer && !q.depto) return { texto: 'En la tienda manejamos ropa de caballero, de niño y accesorios; no ropa de dama ni de niña. Con gusto le ayudo a vestir a un caballero o a un niño.', chips: ['Algo para mi esposo', 'Para mi hijo de 6 años'] };
    if (q.depto === 'bebe' && q.meses !== undefined && q.meses < 6) return { texto: 'Ropa de recién nacido no manejamos. La de bebé empieza en 6 meses y llega a 4 años. Si es para estrenar más adelante, le enseño lo de esa edad.', chips: ['Para bebé de 9 meses', 'Para niño de 2 años'] };
    if (/panalera|lonchera|neceser|cangurera|\bmantas?\b|cobija|cambiador|portachupon|sonajero|\bgugu/.test(normal(txt))) return { texto: 'Mantas, pañaleras y artículos para bebé no manejamos en la página. Sí hay ropa de bebé, de 6 meses a 4 años.', chips: ['Para bebé de 9 meses', 'Para niño de 2 años'] };
    if (E(/^(hola|buen[oa]s?|que tal|buen dia|saludos)\b/) && corto < 5) return { texto: 'Buen día. Dígame para quién es, a dónde va y si ya tiene alguna prenda que quiera aprovechar, y le armo un conjunto con lo que hay en la tienda.', chips: CHIPS };
    if (E(/^(muchas |mil )?gracias|^(ok|va|perfecto|excelente)$/)) return { texto: 'Para servirle. Si se decide, mande el conjunto por WhatsApp y en la tienda le confirman talla y disponibilidad.' };
    if (E(/quien eres|eres (un )?(robot|bot|ia|humano|persona)|inteligencia artificial|que sabes hacer|que puedes hacer/)) return { texto: 'Soy el consejero de la página: un programa con reglas de sastrería que conoce el inventario de la tienda. Le armo conjuntos por ocasión, color, clima o presupuesto, le digo qué va con lo que ya tiene y le resuelvo dudas de cómo vestir. Para hablar con una persona, escríbanos por WhatsApp.', enlace: [wa('Hola, quiero que me ayuden a escoger ropa.'), 'Hablar con la tienda'], chips: CHIPS };
    if (E(/horario|a que hora|abren|cierran|ubicaci|direccion|donde estan|telefono/)) return { texto: (C.direccion ? 'Estamos en ' + C.direccion + '. ' : '') + 'El horario y el mapa están en la página de contacto.', enlace: ['contacto.html', 'Ver horario y mapa'] };
    if (E(/entregas?\b|envi(o|os|an|ar)\b|recog|pick ?up|sobre pedido|apart(ar|ado)/)) {
      var ks = Object.keys(T.ENTREGAS).filter(function (k) { return P.some(function (p) { return p.entrega === k; }); });
      return { texto: ks.length ? ks.map(function (k) { return T.ENTREGAS[k].corto + ': ' + T.ENTREGAS[k].texto; }).join(' ') + ' En cada prenda viene cuál le toca.' + (/envi/.test(t) ? ' Si necesita envío, pregunte por WhatsApp si llega a su ciudad y cuánto cuesta.' : '') : 'La disponibilidad y la entrega se confirman por WhatsApp: mándenos la prenda y le decimos si está en tienda o se pide.', enlace: [wa('Hola, quiero preguntar por la entrega de una prenda.'), 'Preguntar por WhatsApp'] };
    }
    var ya = /flamingo|original penguin|perry ellis|monono|\bjacks?\b|ansilu|mm?ontparnasse|\bexcell?ence\b|\boggi\b/.exec(normal(txt).replace(/['’´]/g, ''));
    if (ya && !q.marca) return { texto: 'Esa marca ya no la manejamos. Las que hay son ' + lista((window.MARCAS || []).map(function (b) { return b.nombre; })) + '. Dígame qué prenda busca y le enseño lo más parecido.', chips: ['Camisas de vestir', 'Guayaberas', 'Suéteres'] };
    if (E(/(que|cuales) marcas|marcas (tienen|manejan|hay)/)) return { texto: 'Manejamos ' + lista((window.MARCAS || []).map(function (b) { return b.nombre; })) + '.', enlace: ['catalogo.html', 'Ver el catálogo por marca'] };
    if (q.marca && !P.some(function (p) { return p.marca === q.marca; })) { var b = T.marca(q.marca); return { texto: 'Sí manejamos ' + b.nombre + ', pero sus prendas todavía no están en la página. Pregunte por modelos y precios.', enlace: [wa('Hola, quiero ver lo que tienen de ' + b.nombre + '.'), 'Preguntar por ' + b.nombre] }; }
    var sabe = SABER.filter(function (x) { return x[0].test(t); })[0]; if (sabe && !q.tope && !q.regalo) return { texto: sabe[1], chips: sabe[2] };

    if (E(/oferta|descuento|rebaj|promoci/)) {
      var of = P.filter(function (p) { return T.precios(p).baja && (!q.depto || p.depto === q.depto) && (!q.tipos.length || q.tipos.indexOf(p.tipo) > -1); }).sort(function (a, b) { return T.precios(b).baja - T.precios(a).baja; }), ac = window.OFERTAS || [];
      if (!q.pideConjunto || !of.length) {
        if (!of.length) return { texto: ac.length ? ac.map(function (o) { return o.titulo + (o.texto ? ': ' + o.texto : ''); }).join('. ') : 'Por ahora no hay rebajas marcadas en la página. Si me dice su presupuesto, le busco lo más conveniente.', chips: ['Un conjunto de menos de $1,500'] };
        var va0 = {}, el = of.filter(function (p) { var k = p.tipo + p.depto; va0[k] = (va0[k] || 0) + 1; return va0[k] < 3; }).slice(0, 6);
        return { texto: (ac.length ? ac.map(function (o) { return o.titulo; }).join('. ') + '. ' : '') + 'Hay ' + of.length + (of.length === 1 ? ' prenda rebajada' : ' prendas rebajadas') + (q.depto ? ' en ' + T.depto(q.depto).nombre.toLowerCase() : '') + '. Estas son de las que más bajaron:', prendas: el, enlace: ['catalogo.html?oferta=1' + (q.depto ? '&depto=' + q.depto : ''), 'Ver todas las rebajas'], chips: ['Ármeme un conjunto con ofertas'] };
      }
    }

    // Seguir con lo mismo o empezar de nuevo
    var U = this.ultimo, ajuste = (q.mas || q.sigue || q.tono || q.sinCapa) && U && !q.ocasion && !q.depto && !q.regalo && !Object.keys(q.mio).length;
    if (q.depto) { if (q.depto !== m.depto) { m.talla = ''; m.edad = 0; } m.depto = q.depto; }
    if (q.edad) m.edad = q.edad; if (q.talla) m.talla = q.talla; if (q.cuerpo) m.cuerpo = q.cuerpo; if (q.piel) m.piel = q.piel;
    if (!ajuste) { m.vistos = {}; m.colores = []; m.tipos = []; m.pide = {}; m.mio = {}; m.atr = {}; m.no = []; m.max = m.total = 0; m.barato = false; m.clima = ''; m.zapato = ''; m.tono = ''; m.sinCapa = 0; m.marca = ''; m.fijos = null; m.soloTorso = 0; if (q.ocasion || q.depto || q.tipos.length || Object.keys(q.mio).length) { m.oc = null; m.ocasion = ''; m.formal = 2; } }
    if (q.oc) { m.oc = q.oc; m.ocasion = q.ocasion; m.formal = q.formal; }
    if (q.clima) m.clima = q.clima; if (q.zapato) m.zapato = q.zapato; if (q.tono) { m.tono = q.tono; } if (q.sinCapa) { m.sinCapa = 1; delete m.pide.capa; } if (q.marca) m.marca = q.marca; if (q.tope) m.total = q.tope;
    for (var k in q.atr) m.atr[k] = q.atr[k]; for (k in q.mio) m.mio[k] = q.mio[k]; if (q.no.length) { m.no = m.no.concat(q.no); m.colores = m.colores.filter(function (c) { return q.no.indexOf(c) < 0; }); }
    m.ofertas = E(/oferta/);
    if (E(/con (esto|eso|esta|este|lo que|la que|el que)|lo que (trae|tiene|lleva)|ya puse/) && puesto && (puesto.torso || puesto.capa || puesto.piernas)) { var w = puesto.torso ? 'torso' : puesto.capa ? 'capa' : 'piernas'; m.fijos = {}; m.fijos[w] = puesto[w]; m.formal = q.formal || Math.max(puesto[w].p.formal || 2, 2); m.pide = {}; }
    var enPareja = q.todos.length > 1 && E(/combina|\bva\b|\bvan\b|queda|se ve|pega|junto|con\b/) && E(/^(el |la |los )?(una? )?(combina|se ve|queda|va|van|puedo|se puede|esta bien|es correcto|pega)|\?$/) || (/[?¿]/.test(txt) && q.todos.length === 2 && E(/combina|se ve|quedan?\b|\bvan?\b|puedo|puede|pegan?\b/));

    // ¿Se ve bien tal color con tal otro?
    if (enPareja && q.todos.length === 2 && !q.ocasion) {
      var c1 = q.todos[0], c2 = q.todos[1], g2 = q.prendas.filter(function (g) { return g.tipo === 'pantalon'; })[0], bajo = !!g2, a1 = g2 && g2.col && g2.col[0] === c1 ? c2 : c1, b1 = a1 === c1 ? c2 : c1, ve = veredicto(hexDe(a1), hexDe(b1), DECIR[a1] || a1, DECIR[b1] || b1, bajo);
      m.pide = { torso: { colores: [a1] }, piernas: { colores: [b1] } }; var Tq = q.prendas.filter(function (g) { return ZONA[g.tipo] === 'torso'; })[0]; if (Tq) m.pide.torso.tipo = Tq.tipo; m.mio = {}; m.formal = Tq && Tq.tipo === 'camisa' ? 3.4 : 2.6;
      var ce = ve[0] >= .56 ? conjuntos(m, 2).filter(function (r) { return r.torso && buscarColor(r.torso.c, a1) > .5 && r.piernas && buscarColor(r.piernas.c, b1) > .5; }) : []; this.recordar(ce);
      return { texto: ve[1] + (ce.length ? ' Con lo de la tienda quedaría así:' : ve[0] < .56 ? ' Con ' + (DECIR[b1] || b1) + (bajo ? ' abajo' : '') + ' le queda mejor ' + mejores(b1, bajo) + '.' : ''), conjuntos: ce, chips: ['¿Qué combina con ' + (DECIR[b1] || b1) + '?', 'Para la oficina'] };
    }
    // ¿Qué corbata, qué zapatos, qué pantalón?
    if (E(/(que|cual|cuales|de que color|color de).*(corbata|mono)\b/) && q.todos.length) {
      var cs = q.prendas.filter(function (g) { return g.tipo === 'camisa' && g.col; })[0], tr = q.prendas.filter(function (g) { return /traje|saco|pantalon/.test(g.tipo) && g.col; })[0], hc = hexDe(cs ? cs.col[0] : 'blanco'), ht = tr && hexDe(tr.col[0]);
      return { texto: 'Con ' + lista([cs && 'camisa ' + cs.col[0], tr && tr.tipo.replace('pantalon', 'pantalón') + ' ' + tr.col[0]]) + (cs || tr ? '' : q.todos[0]) + ', corbata ' + corbata(hc, ht, q.atr.dibujo && q.atr.dibujo !== 'liso') + '. Que siempre sea más oscura que la camisa.' + (hayDe('corbata') && !P.some(function (p) { return p.tipo === 'corbata' && !/escolar|uniforme/.test(normal(p.nombre)); }) ? ' En la página solo hay corbatas de uniforme; pregunte en la tienda por las de vestir.' : ''), enlace: [wa('Hola, busco una corbata ' + corbata(hc, ht).split(',')[0] + '.'), 'Preguntar por corbatas'], chips: ['Tengo un traje ' + (tr ? tr.col[0] : 'gris'), 'Para una boda'] };
    }
    if (E(/(que|cual|cuales|de que color|color de).*(zapato|bota|tenis|calzado)/) && q.todos.length) { var zp = q.prendas.filter(function (g) { return /traje|saco|pantalon/.test(g.tipo); })[0], fz = zp && zp.tipo === 'traje' ? 4 : 3.4; return { texto: 'Con ' + (zp ? (zp.tipo === 'pantalon' ? 'pantalón' : zp.tipo) + ' ' : '') + (DECIR[q.todos[0]] || q.todos[0]) + ', zapatos ' + zapatos(hexDe(q.todos[0]), fz) + '. Para diario, ' + zapatos(hexDe(q.todos[0]), 2) + '. El calcetín, del tono del pantalón.', chips: ['¿Qué camisa va con pantalón ' + q.todos[0] + '?'] }; }
    // ¿Qué combina con tal color?
    if (E(/(combina|va|van|queda|quedan|usar|pongo|pega).*\bcon\b/) && q.todos.length === 1 && !q.prendas.length && !q.ocasion) {
      var h = hexDe(q.todos[0]), op = opciones(q.todos[0]), mal = op[op.length - 1]; m.colores = [q.todos[0]]; m.formal = q.formal || m.formal; var cj = conjuntos(m, 2); this.recordar(cj);
      return { texto: 'Con ' + q.todos[0] + ' quedan bien ' + lista(op.slice(0, 4).map(function (x) { return DECIR[x[0]] || x[0]; })) + '.' + (mal[1] < .55 ? ' Yo evitaría el ' + (DECIR[mal[0]] || mal[0]) + (Math.abs(lch(h).L - lch(hexDe(mal[0])).L) < .2 && NEUTROS[mal[0]] ? ': se confunden sin llegar a contrastar.' : ': compiten entre sí.') : '') + (cj.length ? ' Por ejemplo:' : ''), conjuntos: cj, chips: ['Más formal', 'Otra opción'] };
    }

    if (q.regalo) return this.regalo(q, m, T, P);
    // Trajes de caballero: se ven en tienda; aquí se arma lo que va con ellos
    var trajes = (q.tipos.indexOf('traje') > -1 || (q.tipos.indexOf('saco') > -1)) && m.depto === 'caballero' && !hayDe('saco', 'caballero');
    if (trajes || (m.mio.saco && m.depto === 'caballero')) return this.traje(q, m, T, wa, trajes);
    if (q.tipos.indexOf('traje') > -1) { q.pide.capa = { tipo: 'saco', colores: q.colTraje ? [q.colTraje] : [] }; q.pideConjunto = true; if (!q.formal) m.formal = 4; }

    // Prendas que no van en el maniquí, o búsqueda directa de una prenda
    var ti = q.tipos.filter(function (x) { return x !== 'traje'; }), fuera = ti.filter(function (x) { return !ZONA[x]; }), varias = Object.keys(q.pide).length > 1 || Object.keys(m.mio).length;
    if (ti.length && !ajuste && (fuera.length ? !Object.keys(q.pide).length || !q.pideConjunto : !q.pideConjunto && !q.ocasion && !varias)) return this.buscar(q, m, T, P, wa, fuera.length ? fuera : ti, !!fuera.length);

    // Conjuntos
    var entendio = q.depto || q.ocasion || q.clima || q.todos.length || q.no.length || q.tipos.length || q.tope || q.mas || q.pideConjunto || q.talla || q.marca || q.cuerpo || q.piel || q.tono || q.sinCapa || Object.keys(q.atr).length || Object.keys(q.mio).length || m.fijos;
    if (!entendio) return { texto: 'No le entendí bien. Dígame para quién es la ropa, la ocasión o un color; por ejemplo: «algo azul para una comida», «tengo un pantalón gris, ¿qué me pongo?» o «suéter para niño de menos de $700».', chips: CHIPS };
    if (q.colores.length) m.colores = q.colores;
    for (k in q.pide) m.pide[k] = q.pide[k]; if (q.pide.capa) m.sinCapa = 0; if (q.tipos.length) m.tipos = q.tipos;
    var pt = m.pide.torso && m.pide.torso.tipo; if (!q.ocasion && !m.oc && !q.mas) m.formal = m.pide.piernas && m.pide.piernas.vestir ? 3.6 : pt === 'guayabera' ? 3 : m.pide.capa && /chaleco|saco/.test(m.pide.capa.tipo || '') ? 3.4 : Object.keys(m.mio).length && !(m.mio.piernas && /mezclilla/.test(m.mio.piernas.nombre)) ? 3 : m.formal;
    // «cámbiame el pantalón», «el segundo con otra camisa»
    if (ajuste && U && !m.fijos) {
      var cu = E(/segund|el 2\b/) ? 1 : E(/tercer|el 3\b/) ? 2 : 0, base = U[Math.min(cu, U.length - 1)], zc = Object.keys(q.pide)[0];
      if (zc && base && (E(/cambi|otr[ao]|mism/) || (q.sigue && (q.pide[zc].colores || []).length))) { m.fijos = {}; ['torso', 'capa', 'piernas'].forEach(function (z) { if (z !== zc && base[z]) m.fijos[z] = { p: base[z].p, c: base[z].c }; }); if (base[zc]) m.vistos[base[zc].p.id] = 1; m.pide = {}; m.pide[zc] = q.pide[zc]; if (!(q.pide[zc].colores || []).length && !/^(polo|guayabera|playera|cardigan|chaleco|saco)$/.test(q.pide[zc].tipo)) m.pide[zc] = zc === 'torso' ? { tipo: base.torso && base.torso.p.tipo } : {}; }
    }
    if (q.mas === 'barato') { m.barato = true; if (U) m.total = Math.max(300, Math.round(Math.min.apply(null, U.map(function (x) { return x.total; })) * .98)); }
    if (q.mas === 'formal') { m.formal = Math.min(5, Math.floor(m.formal) + 1); m.oc = m.formal >= 5 ? ocasion('gala') : null; } if (q.mas === 'casual') { m.formal = Math.max(1, Math.ceil(m.formal) - 1); m.oc = null; }
    if (m.depto !== 'caballero' && m.formal > 4) m.formal = 4;
    var r = conjuntos(m, 3), aviso = '', fijos = m.fijos; m.fijos = null;
    function sigue(antes) { if (r.length) return; antes(); m.fijos = fijos; r = conjuntos(m, 3); m.fijos = null; }
    if (!r.length && Object.keys(m.vistos).length) sigue(function () { m.vistos = {}; });
    if (!r.length && (m.talla || m.edad)) sigue(function () { m.talla = ''; m.edad = 0; aviso = 'No encontré conjunto completo en esa talla; revise tallas con la tienda. '; });
    if (!r.length && m.marca) sigue(function () { var b = T.marca(m.marca); m.marca = ''; aviso = 'Con pura ' + b.nombre + ' no me sale conjunto; lo completo con otras marcas. '; });
    if (!r.length) { var mt = m.total; m.total = 0;
      if (mt) { m.vistos = {}; m.max = mt; var su = ['capa', 'torso'].reduce(function (L, z) { return L.concat(z === 'capa' && m.clima === 'calor' ? [] : candidatas(z, m, 30).filter(function (x, i, A) { return A.slice(0, i).every(function (y) { return y.p !== x.p; }); }).slice(0, m.clima === 'frio' && z === 'torso' ? 1 : 3)); }, []); m.max = 0;
        if (su.length) { var cu0 = {}; su.forEach(function (x) { cu0[x.p.id] = x.c; }); return { texto: 'Con ' + T.precio(mt) + ' no alcanza para el conjunto completo, pero sí para una de estas prendas, que combinan con lo que ya tenga:', prendas: su.map(function (x) { return x.p; }), color: 1, cual: cu0, chips: ['Hasta ' + T.precio(Math.ceil(mt * 1.6 / 100) * 100)] }; } }
      return { texto: mt ? 'Con ' + T.precio(mt) + ' no alcanzo a armar un conjunto. ¿Subimos un poco el presupuesto o busco una sola prenda?' : 'Con esas señas no encontré nada en el inventario. Pruebe quitando el color o la talla.', chips: mt ? ['Hasta ' + T.precio(Math.ceil(mt * 1.6 / 100) * 100), m.depto === 'caballero' ? 'Polos' : 'Playeras'] : ['Cualquier color'] }; }
    var pc = m.colores[0]; if (pc && !r.some(function (x) { return [x.torso, x.capa, x.piernas].some(function (y) { return y && buscarColor(y.c, pc) > .5; }); })) aviso += 'No hay en ' + pc + ' para lo que busca; le propongo lo más cercano. ';
    ['torso', 'capa', 'piernas'].forEach(function (z) { var x = m.pide[z]; if (x && x.colores && x.colores.length && !r.some(function (y) { return y[z] && buscarColor(y[z].c, x.colores[0]) > .5; })) aviso += 'No encontré ' + (SING[x.tipo] || x.tipo || (z === 'piernas' ? 'pantalón' : 'prenda')) + ' en ' + x.colores[0] + '; va lo más parecido. '; });
    this.recordar(r); var MI = Object.keys(m.mio).map(function (z) { var x = m.mio[z]; return 'su ' + x.nombre + (/mezclilla/.test(x.nombre) ? '' : ' ' + x.color); });
    var inicio = q.mas === 'barato' ? 'Esto sale más económico:' : ajuste && fijos ? 'Así queda con el cambio:' : q.mas === 'otra' ? 'Aquí van otras:' : (m.oc && m.oc.id === 'luto' ? 'Lo siento mucho. ' : '') + Mayus((MI.length ? 'con ' + lista(MI) : m.ocasion && m.oc ? 'para ' + m.ocasion : 'para ' + QUIEN[m.depto]) + (m.edad >= 2 ? ', en talla ' + tallaDe(m) : m.talla ? ', talla ' + m.talla : '') + ', ') + (r.length > 1 ? 'le propongo ' + ['', '', 'dos', 'tres'][r.length] + ' conjuntos.' : 'le propongo este conjunto.');
    var regla = q.oc && m.depto === 'caballero' && !q.mas ? ' ' + q.oc.regla : '', extra = cuerpoTexto(q);
    return { texto: aviso + inicio + regla + extra, conjuntos: r, depto: m.depto, chips: siguientes(m, r) };
  };
  function tallaDe(m) { return m.depto === 'juvenil' && m.edad % 2 ? m.edad + 1 : m.edad; }
  function cuerpoTexto(q) {
    return (q.cuerpo ? ' ' + { robusto: 'Busqué cortes regulares o amplios y tonos oscuros y lisos, que estilizan más que la ropa ajustada.', delgado: 'Busqué corte slim y algo de textura o cuadro, que dan cuerpo.', bajo: 'Busqué poco contraste entre arriba y abajo, que alarga la figura.', alto: 'Le va bien marcar la diferencia entre arriba y abajo, y los cuadros.' }[q.cuerpo] : '') +
      (q.piel ? ' ' + { moreno: 'Con piel morena lucen los claros y los colores con vida: blanco, azul cielo, rosa, vino.', claro: 'Con piel clara lucen los tonos medios y oscuros: azul, vino, verde.', cano: 'Con canas lucen los azules y evitan verse apagado junto al gris.' }[q.piel] : '');
  }
  function siguientes(m, r) {
    var L = [m.formal < 3.6 ? 'Más formal' : 'Más casual', 'Más barato', 'Otra opción']; if (r[0] && r[0].piernas && !m.mio.piernas) L.push('Cámbiame el pantalón'); if (r.some(function (x) { return x.capa; }) && m.clima !== 'frio') L.push('Sin ' + { sueter: 'suéter', cardigan: 'cárdigan' }[r.filter(function (x) { return x.capa; })[0].capa.p.tipo] || 'Sin nada encima'); return L.filter(function (x) { return !/undefined/.test(x); });
  }
  function opciones(k, bajo) { var h = hexDe(k), f = fam(h); return ['blanco', 'gris', 'marino', 'beige', 'cafe', 'vino', 'cielo', 'olivo', 'negro', 'mostaza', 'rosa'].filter(function (x) { return x !== k && fam(hexDe(x)) !== f; }).map(function (x) { return [x, bajo ? par(hexDe(x), h, true).v : par(h, hexDe(x)).v]; }).sort(function (a, b) { return b[1] - a[1]; }); }
  function mejores(k, bajo) { return lista(opciones(k, bajo).slice(0, 3).map(function (x) { return DECIR[x[0]] || x[0]; }), ' o '); }

  // Trajes: los de caballero se ven en la tienda; El Sastre arma la camisa y lo demás
  Sastre.prototype.traje = function (q, m, T, wa, pide) {
    var M = m.mio.saco, col = q.colTraje || (q.pide.capa && (q.pide.capa.colores || [])[0]), esSaco = M ? M.tipo === 'saco' : q.tipos.indexOf('traje') < 0, nom = esSaco ? 'saco' : 'traje', R = [];
    if (!m.oc) m.formal = 4; if (m.formal < 3.4) m.formal = 3.4; m.pide = {}; if (q.pide.torso) m.pide.torso = q.pide.torso; else m.pide.torso = { tipo: 'camisa' }; if (q.colores.length) m.pide.torso.colores = q.colores;
    var id = m.oc && m.oc.id, C = M ? [M] : (col ? [col] : id === 'gala' ? ['negro'] : id === 'luto' ? ['negro', 'gris oxford'] : id === 'bodadia' || id === 'sacramento' ? ['azul marino', 'beige', 'gris claro'] : id === 'entrevista' || id === 'oficina' ? ['azul marino', 'gris oxford', 'gris claro'] : ['azul marino', 'gris oxford', 'negro']).map(function (c) { return { tipo: nom, nombre: nom, color: DECIR[c] || c, hex: hexDe(c), pant: c }; });
    var v0 = m.vistos; C.forEach(function (x, i) {
      m.mio = { saco: x }; m.sinCapa = !(q.pide.capa && q.pide.capa.tipo === 'chaleco');
      if (M && !esSaco) m.soloTorso = 1; else m.pide.piernas = { colores: esSaco && M ? [] : [x.pant || x.color] };      // el pantalón del traje: uno de la tienda en ese color, para verlo puesto
      var r = conjuntos(m, C.length > 1 ? 1 : 3); m.soloTorso = 0; r.forEach(function (y) { if (y.torso) m.vistos[y.torso.p.id] = 1; R.push(y); });
    });
    m.vistos = v0; if (M) m.mio = { saco: M }; else m.mio = {}; this.recordar(R);
    var cen = hayMarca('centauro'), cab = hayMarca('el-caballo-1892'), casa = cen || cab ? lista([cen && 'Centauro', cab && 'El Caballo']) : '', reg = m.oc && q.oc ? q.oc.regla + ' ' : '';
    return { texto: M ? 'Con su ' + nom + ' ' + M.color + (m.ocasion && m.oc ? ' para ' + m.ocasion : '') + ', estas ' + (q.pide.torso && q.pide.torso.tipo !== 'camisa' ? 'prendas' : 'camisas') + ' le van. ' + reg + (esSaco ? 'El pantalón conviene que sea de otro tono, para que no parezca un traje desigual.' : '') :
      reg + 'Los ' + nom + 's de caballero' + (casa ? ' (' + casa + ')' : '') + ' se ven y se prueban en la tienda. Aquí le armo lo que va con ' + (C.length > 1 ? 'los colores que más convienen' : 'uno ' + C[0].color) + ':', conjuntos: R, depto: 'caballero', enlace: pide && !M ? [wa('Hola, busco un ' + nom + (col ? ' ' + col : '') + (m.ocasion && m.oc ? ' para ' + m.ocasion : '') + '. ¿Qué tallas y precios tienen?'), 'Preguntar por ' + nom + 's'] : null, chips: M ? ['¿Qué corbata va con traje ' + M.color + '?', 'Otra opción'] : ['Tengo un traje gris', '¿Qué zapatos van con traje azul marino?'] };
  };
  // Regalos: prendas que no fallan, sin adivinar la talla
  Sastre.prototype.regalo = function (q, m, T, P) {
    var d = m.depto, max = q.tope || 0, frio = m.clima !== 'calor', orden = d === 'caballero' ? (frio ? ['sueter', 'camisa', 'bufanda', 'chaleco', 'guayabera', 'polo'] : ['guayabera', 'polo', 'camisa', 'chaleco', 'pijama', 'bufanda']) : ['sudadera', 'chamarra', 'sueter', 'polo', 'conjunto', 'playera'], L = [];
    if (q.tipos.length) orden = q.tipos.concat(orden.filter(function (x) { return q.tipos.indexOf(x) < 0; }));
    orden.forEach(function (ti) {
      var x = P.filter(function (p) { return p.tipo === ti && disponible(p) && (p.depto === d || (p.depto === 'accesorios' && d === 'caballero' && !/nin|beb|guante|infantil/.test(normal(p.nombre)))) && (!max || precio(p) <= max) && leQueda(p, m) && !at(p).clerical && !at(p).smoking && !at(p).extra; }).map(function (p) { var c = p.colores.filter(function (k) { return k.frente; }).map(function (k) { var f = fam(tono(k)); return [k, (q.todos.length ? mejorColor(k, q.todos) * 2 : /marino|gris|cielo|azul|vino|blanco/.test(f) ? .5 : 0) - (estampada(k, p) ? .3 : 0)]; }).sort(function (a, b) { return b[1] - a[1]; })[0]; return c && [p, c[0], c[1] + (p.nuevo ? .1 : 0) + (c[0].recorte ? .3 : 0) + Math.random() * .5]; }).filter(Boolean).sort(function (a, b) { return b[2] - a[2]; })[0]; if (x) L.push(x);
    });
    L = L.slice(0, 6); if (!L.length) return { texto: 'Con ese presupuesto no encontré un regalo en la página. ¿Subimos un poco o prefiere que le digan opciones en la tienda?', chips: ['Un regalo de menos de $800'] };
    var cual0 = {}; L.forEach(function (x) { cual0[x[0].id] = x[1]; });
    return { texto: 'Para regalar' + (max ? ' con ' + T.precio(max) : '') + ', le escogí colores fáciles de combinar. ' + (d === 'caballero' ? (frio && L.some(function (x) { return x[0].tipo === 'bufanda'; }) ? 'Si no sabe la talla, la bufanda no falla. ' : 'Si no sabe la talla, fíjese en la de una camisa que ya use. ') : (m.edad >= 2 ? 'Busqué en talla ' + tallaDe(m) + '. Si duda, ' : m.edad ? 'Todas vienen en su talla. ' : 'Dígame la edad y lo busco en su talla. ')) + (d === 'caballero' ? 'Pregunte en la tienda por los cambios antes de comprar.' : m.edad >= 2 ? 'escoja la talla siguiente: los niños crecen.' : ''), prendas: L.map(function (x) { return x[0]; }), color: 1, cual: cual0, chips: d === 'caballero' ? ['Un regalo de menos de $800', 'Un conjunto para mi papá'] : ['Para niño de 4 años', 'Para muchacho de 12 años'] };
  };
  // Búsqueda de una prenda en el inventario
  Sastre.prototype.buscar = function (q, m, T, P, wa, ti, fuera) {
    var max = q.tope || 0, A = q.atr, z0 = ZONA[ti[0]], k0 = (z0 && q.pide[z0] && q.pide[z0].colores || q.colFuera || q.colores)[0], nom = ti.map(function (x) { return PLURAL[x] || x; }).join(' y '), chico = m.depto !== 'caballero';
    if (ti[0] === 'cinturon') return { texto: 'Cinturones no manejamos en la página. Si quiere, le armo el conjunto y le digo de qué color le conviene llevarlo: siempre del tono de los zapatos.', chips: ['Para la oficina', 'Para una boda'] };
    var en = P.filter(function (p) { var a = at(p), n = normal(p.nombre); return ti.indexOf(p.tipo) > -1 && disponible(p) && (fuera ? p.depto === m.depto || (p.depto === 'accesorios' && (!q.depto || (chico ? /nin|beb|infantil|escolar|juvenil/.test(n) : !/nin|beb|infantil/.test(n)))) : p.depto === m.depto) && (!q.marca || p.marca === q.marca) && (!max || precio(p) <= max) && (!(q.talla || q.edad) || leQueda(p, { talla: q.talla, edad: q.edad })) && (!k0 || p.colores.some(function (c) { return buscarColor(c, k0) > .6; })) && (!A.manga || a.manga === A.manga) && (!A.dibujo || (A.dibujo === 'liso' ? !estampada(p.colores[0], p) : a.dibujo === A.dibujo)) && (!A.cuello || a.cuello === A.cuello || (A.cuello === 'alto' && a.cuello === 'mock')) && (!A.lino || a.lino) && (!A.vaquera || a.vaquera) && (!A.corte || !a.corte || a.corte === A.corte || (A.corte === 'comfort' && a.corte === 'americano')) && (!/no se arrug|wrinkle/.test(q.t) || /wrinkle/.test(n)) && (q.formal === undefined || q.formal < 3.4 || p.formal >= 3 || fuera) && (!q.pide.piernas || !q.pide.piernas.vestir || p.formal >= 4) && (!q.pide.piernas || !q.pide.piernas.vaquero || a.vaquera) && (!a.clerical || /clerical|padre|sacerdot/.test(q.t)); });
    m.tipos = ti; m.pide = q.pide; if (k0) m.colores = z0 ? [] : [k0];
    var senas = (A.cuello ? { alto: ' de cuello alto', v: ' de cuello V', redondo: ' de cuello redondo', cierre: ' con cierre' }[A.cuello] : '') + (A.vaquera ? ' de mezclilla' : '') + (A.lino ? ' de lino' : '') + (A.manga ? ' de manga ' + A.manga : '') + (A.dibujo ? { liso: ' sin dibujo', cuadros: ' de cuadros', rayas: ' de rayas', estampado: ' con estampado' }[A.dibujo] : '') + (A.corte ? ' de corte ' + A.corte : '') + (k0 ? ' en ' + k0 : '') + (max ? ' de menos de ' + T.precio(max) : '') + (q.talla ? ' en talla ' + q.talla : q.edad >= 2 ? ' en talla ' + tallaDe(m) : '');
    var otra = { guayabera: [chico ? 'Camisa de lino' : 'Camisas', 'camisa'], sudadera: ['Suéteres', 'sueter'], cardigan: ['Suéteres', 'sueter'], chaleco: ['Suéteres', 'sueter'], saco: ['Camisas de vestir', 'camisa'], bermuda: ['Pantalones', 'pantalon'] }[ti[0]];
    if (!en.length && !fuera && otra && !hayDe(ti[0], m.depto)) return { texto: 'En la página no hay ' + nom + ' para ' + QUIEN[m.depto] + '. Lo más parecido ' + (otra[1] === 'camisa' ? 'son las camisas' + (/lino/.test(otra[0]) ? ' de lino' : '') : 'son los ' + PLURAL[otra[1]]) + '.', enlace: [wa('Hola, busco ' + nom + ' para ' + QUIEN[m.depto] + '.'), 'Preguntar en la tienda'], chips: [otra[0] + ' para ' + QUIEN[m.depto], 'Para una boda'] };
    if (!en.length) return { texto: 'No encontré ' + nom + senas + ' en la página' + (fuera ? '. En la tienda puede haber más accesorios de los que ve aquí; pregunte y le dicen.' : ' para ' + QUIEN[m.depto] + '. Pruebe con otro color, talla o presupuesto, o pregunte en la tienda.'), enlace: [wa('Hola, busco ' + nom + senas + '.'), 'Preguntar en la tienda'], chips: fuera ? CHIPS.slice(0, 2) : [Mayus(nom), 'Más formal'] };
    var cual = {}, va = {};                    // de cada prenda, el color que más se parece al que pidió
    en.forEach(function (p) { var m0 = p.colores.map(function (c) { return [k0 ? buscarColor(c, k0) : 0, c]; }).sort(function (a, b) { return b[0] - a[0]; })[0] || [0]; cual[p.id] = m0[1]; va[p.id] = m0[0] + (k0 && normal(p.nombre).indexOf(k0) > -1 ? 1 : 0) + (at(p).smoking || at(p).extra ? -.5 : 0) + Math.random() * .15; });
    if (k0 && en.some(function (p) { return va[p.id] > .95; })) en = en.filter(function (p) { return va[p.id] > .95; });
    en.sort(function (a, b) { return q.mas === 'barato' ? precio(a) - precio(b) : va[b.id] - va[a.id]; });
    return { texto: 'Hay ' + en.length + ' ' + (en.length === 1 ? SING[ti[0]] || ti[0] : nom) + senas + (fuera ? '' : ' para ' + QUIEN[m.depto]) + '. Le enseño ' + (en.length > 6 ? 'algunas opciones' : 'lo que hay') + ':', prendas: en.slice(0, 6), color: k0, cual: cual,
      enlace: ['catalogo.html?' + (fuera ? 'q=' : 'depto=' + m.depto + '&q=') + encodeURIComponent((ti[0] === 'gorro' ? 'gorr' : ti[0]) + (k0 ? ' ' + k0 : '')), 'Verlas en el catálogo'], chips: fuera ? CHIPS.slice(0, 2) : ['Ármeme un conjunto con ' + (FEM[ti[0]] ? 'una ' : 'un ') + (SING[ti[0]] || ti[0]) + (k0 ? ' ' + (FEM[ti[0]] ? k0.replace(/^(blanc|negr|roj|amarill|morad)o$/, '$1a') : k0) : ''), 'Más barato'] };
  };
  Sastre.prototype.recordar = function (r) { var v = this.m.vistos; r.forEach(function (x) { if (x.torso) v[x.torso.p.id] = 1; if (x.capa) v[x.capa.p.id] = 1; }); if (r.length) this.ultimo = r; };

  // Para la ficha: prendas que le quedan a esta
  function combinaCon(p, c, n) {
    if (!p.zona || p.zona === 'entero') return []; var F = {}; F[p.zona] = { p: p, c: c };
    var m = limpia(); m.depto = p.depto; m.formal = p.formal === undefined ? 2 : p.formal; m.clima = p.zona === 'capa' ? 'frio' : p.clima || ''; m.fijos = F; if (at(p).smoking) m.oc = ocasion('gala');
    var r = conjuntos(m, 4), v = {}, out = []; v[p.id] = 1;
    ['piernas', 'capa', 'torso'].forEach(function (z) { r.forEach(function (x) { if (x[z] && !v[x[z].p.id] && out.filter(function (o) { return o.p.zona === z; }).length < 2) { v[x[z].p.id] = 1; out.push(x[z]); } }); });
    return out.slice(0, n || 4);
  }
  window.Sastre = { nuevo: function () { return new Sastre(); }, combinaCon: combinaCon, par: par, familia: fam, tonoBase: tonoBase, normal: normal, leer: leer, at: at, estampada: estampada, CHIPS: CHIPS };
})();
