/* ==========================================================================
   La Tortuga Aguirre — código compartido por todas las páginas
   (datos de la tienda, menú, horario, transiciones y animaciones)
   ========================================================================== */
(function () {
  'use strict';

  var T = window.TORTUGA || {};
  var html = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Utilidades ---------- */
  var formato = new Intl.NumberFormat('es-MX', { style: 'currency', currency: T.moneda || 'MXN', maximumFractionDigits: 0 });
  function precio(n) { return formato.format(n); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function producto(id) { return (window.PRODUCTOS || []).filter(function (p) { return p.id === id; })[0]; }
  function depto(id) { return (window.DEPARTAMENTOS || []).filter(function (d) { return d.id === id; })[0] || { nombre: id }; }
  // Nombre de cada tipo de prenda, como se lee en los filtros
  var TIPOS = { camisa: 'Camisas', guayabera: 'Guayaberas', polo: 'Polos', playera: 'Playeras', pantalon: 'Pantalones', bermuda: 'Bermudas', saco: 'Sacos', traje: 'Trajes', chaleco: 'Chalecos', sueter: 'Suéteres', cardigan: 'Cárdigans', sudadera: 'Sudaderas', sobrecamisa: 'Sobrecamisas', chamarra: 'Chamarras y abrigos', conjunto: 'Conjuntos', mameluco: 'Mamelucos y petos', pijama: 'Pijamas', 'ropa interior': 'Ropa interior', calcetines: 'Calcetines', corbata: 'Corbatas', 'moño': 'Moños y fajas', tirantes: 'Tirantes', cinturon: 'Cinturones', sombrero: 'Sombreros', gorro: 'Gorros y gorras', bufanda: 'Bufandas y guantes', zapatos: 'Zapatos', bolsa: 'Pañaleras, bolsas y loncheras', bebe: 'Mantas y cosas de bebé', accesorio: 'Otros accesorios', prenda: 'Otras prendas' };
  function tipo(t) { return TIPOS[t] || String(t).charAt(0).toUpperCase() + String(t).slice(1); }
  function marca(id) { return (window.MARCAS || []).filter(function (m) { return m.id === id; })[0] || null; }
  function linkWhatsApp(mensaje) {
    if (!T.whatsapp) return '';
    return 'https://wa.me/' + T.whatsapp.replace(/\D/g, '') + '?text=' + encodeURIComponent(mensaje);
  }
  function rangoTallas(p) {
    if (!p.tallas || !p.tallas.length) return '';
    if (p.tallas.length === 1) return /^[ÚU]nica$|^U$/i.test(p.tallas[0]) ? 'Talla única' : 'Talla ' + p.tallas[0];
    var l = function (t) { return t.replace(/^(\d+)-\d$/, '$1'); };      // "38-3" es talla 38, largo 3
    return 'Tallas ' + l(p.tallas[0]) + ' a ' + l(p.tallas[p.tallas.length - 1]);
  }
  // Precio de hoy: toma la mejor oferta activa (la que da de alta el administrador) o la rebaja de la marca
  function oferta(p) {
    return (window.OFERTAS || []).filter(function (o) {
      return o.porcentaje > 0 && (!o.producto || o.producto === p.id) && (!o.marca || o.marca === p.marca) && (!o.depto || o.depto === p.depto);
    }).sort(function (a, b) { return b.porcentaje - a.porcentaje; })[0] || null;
  }
  function precios(p) {
    if (p._precios) return p._precios;
    var o = oferta(p), hoy = o ? Math.round(p.precio * (1 - o.porcentaje / 100)) : p.precio, antes = Math.max(p.antes || 0, o ? p.precio : 0);
    p._precios = { hoy: hoy, antes: antes > hoy ? antes : null, baja: antes > hoy ? Math.round((1 - hoy / antes) * 100) : 0, oferta: o };
    return p._precios;
  }
  var ENTREGAS = {
    inmediata: { corto: 'Entrega inmediata', texto: 'Está en la tienda. Se la lleva el mismo día.', boton: 'Pedir por WhatsApp', pide: 'Quiero apartar para entrega inmediata' },
    pickup: { corto: 'Recoger en tienda', texto: 'Apártela por WhatsApp y pase por ella a la tienda.', boton: 'Apartar y recoger en tienda', pide: 'Quiero apartar para recoger en la tienda' },
    pedido: { corto: 'Sobre pedido', texto: 'La pedimos a la marca. Le confirmamos por WhatsApp cuándo llega.', boton: 'Encargar por WhatsApp', pide: 'Quiero encargar sobre pedido' }
  };
  function entrega(p) { return ENTREGAS[p.entrega] || null; }
  // Variación de la textura de papel para que no se repita igual en cada tarjeta
  function variarTextura(raiz) {
    $$('.producto, .nota-papel, .foto-pendiente, .hito__texto', raiz).forEach(function (el) {
      if (el.style.getPropertyValue('--x')) return;
      el.style.setProperty('--x', Math.round(Math.random() * 600) + 'px');
      el.style.setProperty('--y', Math.round(Math.random() * 600) + 'px');
    });
  }

  function fotoPendiente(nombre) {
    return '<div class="foto-pendiente"><img src="assets/favicon.svg" alt=""><b>Fotografía en camino</b>' +
      (nombre ? '<span>' + esc(nombre) + '</span>' : '') + '</div>';
  }
  // La foto de la tarjeta: prenda recortada sobre el papel, o la fotografía completa si no hay recorte
  // Con «grande» usa la versión de hasta 1500 puntos de alto (ficha de la prenda)
  function foto(p, color, vista, grande) {
    var c = color || (p.colores || [])[0] || {}, src = vista ? c[vista] : c.frente;
    if (!src) return fotoPendiente(p.nombre);
    var recorte = c.recorte && src !== c.modelo;
    var hd = grande && /^assets\/prendas\/.+\.webp$/.test(src) ? src.replace(/\.webp$/, '-g.avif') : '';
    return (hd ? '<picture><source type="image/avif" srcset="' + esc(hd) + '">' : '') + '<img class="' + (recorte ? 'recorte' : 'entera') + '" src="' + esc(src.indexOf('assets/prendas/') ? src : src + '?v=2') + '" alt="' + esc(p.nombre + ', color ' + String(c.nombre || '').toLowerCase()) + '" loading="lazy" decoding="async">' + (hd ? '</picture>' : '');
  }
  function tono(c) {                          // muestra redonda del color; si trae estampado se ven sus dos tonos
    var q = c.paleta || [], a = q[0] ? q[0][0] : '#c9b78f', b = q[1] && q[1][1] > .15 ? q[1][0] : a;
    return 'background:linear-gradient(135deg,' + a + ' 50%,' + b + ' 50%)';
  }
  // Disponibilidad: piezas si la tienda las anotó; si no, la forma de entrega; si no, se pregunta
  function existencias(p) {
    var n = p.existencias, e = entrega(p);
    if (n === 0 && p.entrega !== 'pedido') return { nivel: 'agotado', texto: 'Agotado' };
    if (n > 0 && n <= 5) return { nivel: 'pocas', texto: n === 1 ? 'Queda 1 pieza' : 'Quedan ' + n + ' piezas' };
    if (e) return { nivel: p.entrega === 'pedido' ? 'pedido' : 'hay', texto: e.corto };
    if (n > 5) return { nivel: 'hay', texto: n + ' piezas' };
    return { nivel: 'pregunta', texto: 'Pregunte disponibilidad' };
  }
  function htmlPrecio(p) {
    var q = precios(p);
    return '<span class="precio">' + precio(q.hoy) + '</span>' + (q.antes ? '<s class="precio-antes"><span class="sr-only">Antes </span>' + precio(q.antes) + '</s>' : '');
  }

  function tarjeta(p) {
    var q = precios(p), t = rangoTallas(p), cs = p.colores || [], h = existencias(p);
    return '<article class="producto" data-aparece data-id="' + esc(p.id) + '">' +
      (q.baja ? '<span class="sello-nuevo sello-oferta">' + q.baja + '% menos</span>' : p.nuevo ? '<span class="sello-nuevo">Nuevo</span>' : '') +
      '<div class="producto__foto">' + foto(p) + '</div>' +
      (cs.length > 1 ? '<div class="tonos" aria-label="' + cs.length + ' colores">' + cs.slice(0, 6).map(function (c) { return '<i style="' + tono(c) + '"></i>'; }).join('') + (cs.length > 6 ? '<small>+' + (cs.length - 6) + '</small>' : '') + '</div>' : '') +
      '<h3><a href="producto.html?id=' + encodeURIComponent(p.id) + '">' + esc(p.nombre) + '</a></h3>' +
      '<p class="producto__detalle">' + esc((marca(p.marca) || depto(p.depto)).nombre) + (t ? ', ' + esc(t.charAt(0).toLowerCase() + t.slice(1)) : '') + '</p>' +
      '<div class="producto__pie"><span class="producto__precio">' + htmlPrecio(p) + '</span>' +
      '<span class="existencias" data-nivel="' + h.nivel + '">' + h.texto + '</span></div></article>';
  }

  /* ---------- Datos de contacto (pendientes o confirmados) ---------- */
  function pintarDatos() {
    $$('[data-dato]').forEach(function (el) {
      var clave = el.getAttribute('data-dato');
      var valor = T[clave];
      if (clave === 'fundacion') { el.textContent = T.fundacion; return; }
      if (clave === 'anios') { el.textContent = new Date().getFullYear() - (T.fundacion || 1956); return; }
      if (!valor) {
        if (clave === 'comoLlegar') { el.hidden = true; return; }
        el.textContent = el.getAttribute('data-pendiente') || 'Pendiente';
        el.classList.add('pendiente');
        return;
      }
      if (clave === 'correo' && el.tagName === 'A') el.href = 'mailto:' + valor;
      if (clave === 'telefono' && el.tagName === 'A') el.href = 'tel:+52' + valor.replace(/\D/g, '');
      if (clave === 'comoLlegar') { el.href = valor; el.target = '_blank'; el.rel = 'noopener'; return; }
      el.textContent = valor;
    });
    $$('[data-horario]').forEach(function (ul) {
      ul.innerHTML = (T.horario || []).map(function (h) {
        var turnos = (h[1] || []).map(function (t) { return esc(t[0]) + ' a ' + esc(t[1]); }).join(' y ');
        return '<li><span>' + esc(h[0]) + '</span><span>' + (turnos || 'Cerrado') + '</span></li>';
      }).join('');
    });
    // Enlaces de WhatsApp: si falta el número quedan desactivados
    $$('[data-whatsapp]').forEach(function (a) {
      var url = linkWhatsApp(a.getAttribute('data-whatsapp') || 'Hola, vengo de su página web.');
      if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; }
      else {
        a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true');
        a.title = 'Número de WhatsApp pendiente';
        if (a.hasAttribute('data-pendiente')) { a.textContent = a.getAttribute('data-pendiente'); a.classList.add('pendiente'); }
      }
    });
    var flotante = $('.boton-whatsapp');
    if (flotante && !T.whatsapp) flotante.hidden = true;
    $$('[data-anio]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
  }

  /* ---------- Letrero de Abierto / Cerrado según el horario ---------- */
  function letreroHorario() {
    var cartel = $('.portada .cartulina');
    if (!cartel || !T.horario) return;
    var ahora = new Date();
    var hoy = T.horario[(ahora.getDay() + 6) % 7];
    var minutos = ahora.getHours() * 60 + ahora.getMinutes();
    var aMin = function (h) { var p = h.split(':'); return +p[0] * 60 + +p[1]; };
    var abierto = !!hoy && (hoy[1] || []).some(function (t) { return minutos >= aMin(t[0]) && minutos < aMin(t[1]); });
    cartel.setAttribute('data-estado', abierto ? 'abierto' : 'cerrado');
    $('b', cartel).textContent = abierto ? 'Abierto' : 'Cerrado';
    $('span', cartel).textContent = abierto ? 'pase usted' : 'lo esperamos pronto';
  }

  /* ---------- Menú en celular ---------- */
  function menu() {
    var boton = $('.boton-menu');
    if (!boton) return;
    boton.addEventListener('click', function () {
      var abierto = html.classList.toggle('menu-abierto');
      boton.setAttribute('aria-expanded', abierto);
    });
  }

  /* ==========================================================================
     Persiana: transición al cambiar de página
     ========================================================================== */
  function persiana() {
    requestAnimationFrame(function () { html.classList.add('listo'); });
    window.addEventListener('pageshow', function (e) { if (e.persisted) { html.classList.remove('saliendo'); html.classList.add('listo'); } });
    if (reducido) return;
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
      var url = new URL(a.href, location.href);
      if (url.origin !== location.origin || /^(mailto|tel):/.test(a.href)) return;
      if (url.pathname === location.pathname && url.hash) return;
      e.preventDefault();
      html.classList.add('saliendo');
      setTimeout(function () { location.href = a.href; }, 520);
    });
  }

  /* ==========================================================================
     Animaciones (GSAP + ScrollTrigger + Lenis)
     ========================================================================== */
  function animaciones() {
    if (!window.gsap || reducido) { html.classList.remove('js-anim'); return; }
    gsap.registerPlugin(window.ScrollTrigger);

    // Desplazamiento suave
    if (window.Lenis) {
      var lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.9,
        prevent: function (n) {                 // las listas con su propia barra (percha, chat, filtros) se mueven con la rueda
          if (!n.scrollHeight || n === document.body || n === document.documentElement || n.scrollHeight <= n.clientHeight + 1) return false;
          var o = getComputedStyle(n).overflowY; return o === 'auto' || o === 'scroll';
        } });
      window.lenis = lenis;
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
    }

    // Portada: la etiqueta se mece del hilo, la cinta se desenrolla y las letras doradas se pintan
    var colgada = $('.portada .colgada');
    if (colgada) {
      var conEntrada = html.classList.contains('con-entrada');
      var tl = gsap.timeline({ delay: conEntrada ? .1 : .45, paused: conEntrada, defaults: { ease: 'power3.out' } });
      if (conEntrada) document.addEventListener('tortuga:adentro', function () { tl.timeScale(1.4).play(); }, { once: true });
      tl.fromTo(colgada, { yPercent: -110 }, { yPercent: 0, duration: 1.1 }, 0)
        .fromTo(colgada, { rotation: -14 }, { rotation: 0, duration: 3.4, ease: 'elastic.out(1,.22)' }, .35)
        .fromTo('.portada h1', { clipPath: 'inset(0 100% -20% 0)' }, { clipPath: 'inset(0 0% -20% 0)', duration: 1.6, ease: 'power2.inOut' }, .3)
        .from('.portada .filete', { scaleX: 0, duration: .9 }, 1.3)
        .from('.portada p, .portada .acciones', { opacity: 0, y: 14, stagger: .12, duration: .8 }, 1.4)
        .fromTo('.portada .colgante', { rotation: -22, opacity: 0 }, { rotation: 0, opacity: 1, duration: 2.6, ease: 'elastic.out(1,.25)' }, 1.8)
        .fromTo('.cinta-medir', { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.8, ease: 'power2.inOut', clearProps: 'clipPath' }, .6);
      // destello que recorre las letras doradas cada cierto tiempo
      gsap.fromTo('.portada h1', { backgroundPosition: '150% 0, 0 0' }, { backgroundPosition: '-60% 0, 0 0', duration: 2.4, ease: 'power1.inOut', repeat: -1, repeatDelay: 6, delay: 3.6 });
      // al pasar el cursor, la etiqueta y el letrero se mecen
      [[colgada, 4], [$('.portada .colgante'), 9]].forEach(function (c) {
        c[0].addEventListener('mouseenter', function () {
          if (tl.progress() < 1) return;
          gsap.fromTo(c[0], { rotation: c[1] }, { rotation: 0, duration: 2.4, ease: 'elastic.out(1,.2)', overwrite: true });
        });
      });
    }

    // Títulos de página interiores
    if ($('.cabecera h1')) {
      gsap.timeline({ delay: .4, defaults: { ease: 'power3.out' } })
        .from('.cabecera .migas', { opacity: 0, y: 8, duration: .6 })
        .fromTo('.cabecera h1', { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.3, ease: 'power2.inOut' }, '-=.3')
        .from('.cabecera .filete', { scaleX: 0, duration: .8 }, '-=.6')
        .from('.cabecera p', { opacity: 0, y: 10, duration: .8 }, '-=.5');
    }

    aparecer(document);

    // Reglas doradas que se dibujan
    $$('.regla-oro').forEach(function (r) {
      gsap.from(r, { scaleX: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: r, start: 'top 90%' } });
    });

    // Medalla de los años
    if ($('.medalla')) {
      gsap.from('.medalla', { rotation: -25, scale: .8, opacity: 0, duration: 1.4, ease: 'back.out(1.6)', scrollTrigger: { trigger: '.medalla', start: 'top 85%' } });
    }
    // Línea del tiempo que se va dibujando
    if ($('.linea-tiempo')) {
      $$('.hito').forEach(function (h) {
        gsap.from($('.hito__punto', h), { scale: 0, duration: .6, ease: 'back.out(3)', scrollTrigger: { trigger: h, start: 'top 80%' } });
      });
    }
  }

  // Animación de entrada para elementos marcados con data-aparece (también para los que se agregan después)
  function aparecer(raiz) {
    if (!window.gsap || reducido || !window.ScrollTrigger) { $$('[data-aparece]', raiz).forEach(function (el) { el.style.opacity = 1; }); return; }
    var nuevos = $$('[data-aparece]:not([data-aparecido])', raiz);
    nuevos.forEach(function (el) { el.setAttribute('data-aparecido', ''); });
    ScrollTrigger.batch(nuevos, {
      start: 'top bottom+=140',
      once: true,
      onEnter: function (lote) {
        gsap.fromTo(lote, { opacity: 0, y: 34, rotation: function () { return (Math.random() - .5) * 2; } },
          { opacity: 1, y: 0, rotation: 0, duration: .55, stagger: .05, ease: 'power3.out', overwrite: true });
      }
    });
    ScrollTrigger.refresh();
  }

  /* ---------- API para las páginas ---------- */
  window.Tienda = {
    precio: precio, esc: esc, producto: producto, depto: depto, marca: marca, tipo: tipo, tarjeta: tarjeta, foto: foto, fotoPendiente: fotoPendiente,
    precios: precios, entrega: entrega, ENTREGAS: ENTREGAS, htmlPrecio: htmlPrecio, tono: tono,
    linkWhatsApp: linkWhatsApp, rangoTallas: rangoTallas, aparecer: aparecer, variarTextura: variarTextura, existencias: existencias,
    reducido: reducido
  };


  /* ==========================================================================
     Entrada: la cinta métrica corre de 1956 al año actual (una vez por visita y cada vez que se recarga)
     ========================================================================== */
  var PASO = 46; // px por año en la cinta
  function armarCinta(rollo, desde, hasta, margen) {
    var html = '';
    for (var a = desde - Math.ceil(margen / PASO); a <= hasta + Math.ceil(margen / PASO); a++) {
      var x = margen + (a - desde) * PASO;
      if (x < 0) continue;
      html += '<span' + (a % 10 === 0 ? ' class="decena"' : '') + ' style="left:' + x + 'px">' + a + '</span>';
    }
    rollo.innerHTML = html;
    rollo.style.width = (margen * 2 + (hasta - desde) * PASO) + 'px';
  }

  function entrada() {
    var el = $('.entrada');
    if (!el) return;
    if (!html.classList.contains('con-entrada') || !window.gsap) { html.classList.remove('con-entrada'); el.remove(); return; }
    try { sessionStorage.setItem('tortuga-entrada', '1'); } catch (e) {}
    if (window.lenis) window.lenis.stop();

    var desde = T.fundacion || 1956, hasta = new Date().getFullYear();
    var margen = Math.max(innerWidth, 900);
    var rollo = $('.cinta__rollo', el), anio = $('.entrada__anio .oro', el);
    armarCinta(rollo, desde, hasta, margen);
    var cuenta = { a: desde };
    var terminado = false;

    function adentro() { document.dispatchEvent(new Event('tortuga:adentro')); }
    function terminar() {
      if (terminado) return; terminado = true;
      el.remove(); html.classList.remove('con-entrada');
      if (window.lenis) window.lenis.start();
      document.removeEventListener('keydown', tecla);
    }

    var tl = gsap.timeline({ onComplete: terminar, defaults: { ease: 'power3.out' } });
    tl.set(rollo, { x: -margen })
      .from('.entrada__luz', { opacity: 0, duration: 1.2, ease: 'power1.inOut' }, 0)
      .from('.entrada__lema', { opacity: 0, y: 12, duration: .9 }, .2)
      .from('.entrada__anio', { opacity: 0, y: 24, duration: 1 }, .3)
      .from('.cinta', { clipPath: 'inset(0 50% 0 50%)', duration: 1, ease: 'power2.inOut' }, .35)
      .to(rollo, { x: -margen - (hasta - desde) * PASO, duration: 2.6, ease: 'power2.inOut' }, 1)
      .to(cuenta, { a: hasta, duration: 2.6, ease: 'power2.inOut', onUpdate: function () { anio.textContent = Math.round(cuenta.a); } }, 1)
      .to('.entrada__anio .oro', { scale: 1.06, duration: .25, ease: 'power2.out', yoyo: true, repeat: 1 }, 3.55)
      .to(['.entrada__lema', '.entrada__anio', '.cinta'], { opacity: 0, y: -18, duration: .6, stagger: .06, ease: 'power2.in' }, 4.05)
      .fromTo('.entrada__ovalo', { opacity: 0, scale: .9 }, { opacity: 1, scale: 1, duration: 1, onStart: function () { $('.entrada__ovalo', el).classList.add('brilla'); } }, 4.45)
      .to('.entrada__frase', { opacity: 1, duration: .9 }, 4.8)
      .to('.entrada__saltar', { opacity: 0, duration: .3 }, 5.4)
      .to('.entrada__centro', { opacity: 0, scale: .97, duration: .6, ease: 'power2.in' }, 5.9)
      .to('.entrada__luz', { opacity: 0, duration: .6 }, 5.9)
      .add(adentro, 6.15)
      .to('.entrada__hoja--arriba', { yPercent: -101, duration: 1.1, ease: 'power3.inOut' }, 6.2)
      .to('.entrada__hoja--abajo', { yPercent: 101, duration: 1.1, ease: 'power3.inOut' }, 6.2);

    function saltar() {
      if (terminado) return;
      tl.kill(); adentro();
      gsap.to(el, { opacity: 0, duration: .45, onComplete: terminar });
    }
    function tecla(e) { if (e.key === 'Escape') saltar(); }
    $('[data-saltar]', el).addEventListener('click', saltar);
    document.addEventListener('keydown', tecla);
  }


  /* Cinta de avance, luz de lámpara y medalla que cuenta los años */
  function detalles() {
    var cinta = $('.cinta-avance');
    function avance() {
      var max = document.documentElement.scrollHeight - innerHeight;
      if (cinta) cinta.style.setProperty('--avance', max > 0 ? Math.min(1, scrollY / max) : 0);
    }
    addEventListener('scroll', avance, { passive: true }); avance();

    var lampara = $('.lampara');
    if (lampara && !reducido && matchMedia('(hover: hover)').matches) {
      var pendiente = false, x = 0, y = 0;
      addEventListener('pointermove', function (e) {
        x = e.clientX; y = e.clientY;
        if (pendiente) return; pendiente = true;
        requestAnimationFrame(function () {
          lampara.style.setProperty('--lx', x + 'px'); lampara.style.setProperty('--ly', y + 'px');
          lampara.classList.add('encendida'); pendiente = false;
        });
      }, { passive: true });
      document.addEventListener('pointerleave', function () { lampara.classList.remove('encendida'); });
    }

    var medalla = $('.medalla b');
    if (medalla && window.gsap && window.ScrollTrigger && !reducido) {
      var meta = parseInt(medalla.textContent, 10) || 70, n = { v: 0 };
      medalla.textContent = '0';
      ScrollTrigger.create({ trigger: medalla, start: 'top 85%', once: true, onEnter: function () {
        gsap.to(n, { v: meta, duration: 2.2, ease: 'power2.out', onUpdate: function () { medalla.textContent = Math.round(n.v); } });
      } });
    }
  }

  /* ---------- Inicio: ofertas del momento y marcas ---------- */
  function pintarOfertas() {
    var caja = $('#ofertas'); if (!caja) return;
    var lista = (window.OFERTAS || []).slice(0, 3);
    if (!lista.length) { caja.hidden = true; return; }
    $('.ofertas__lista', caja).innerHTML = lista.map(function (o) {
      var q = o.producto ? 'producto.html?id=' + encodeURIComponent(o.producto) : 'catalogo.html?oferta=1' + (o.depto ? '&depto=' + encodeURIComponent(o.depto) : '') + (o.marca ? '&marca=' + encodeURIComponent(o.marca) : '');
      if (!o.producto && !o.porcentaje) q = q.replace('oferta=1&', '').replace('?oferta=1', '');
      return '<a class="boleto" href="' + q + '"><span class="boleto__talon">' + (o.porcentaje ? '<b>' + o.porcentaje + '%</b><small>menos</small>' : '<b>Oferta</b>') + '</span><span class="boleto__texto"><strong>' + esc(o.titulo) + '</strong>' +
        (o.texto ? '<span>' + esc(o.texto) + '</span>' : '') + (o.hasta ? '<em>Hasta el ' + new Date(o.hasta + 'T12:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'long' }) + '</em>' : '') + '</span></a>';
    }).join('');
  }
  function pintarMarcasInicio() {
    var caja = $('#marcas-inicio'); if (!caja) return;
    caja.innerHTML = (window.MARCAS || []).map(function (m) {
      var n = (window.PRODUCTOS || []).filter(function (p) { return p.marca === m.id; }).length;
      return '<li><a href="catalogo.html?marca=' + encodeURIComponent(m.id) + '"><b>' + esc(m.nombre) + '</b><span>' + (n ? n + (n === 1 ? ' prenda' : ' prendas') : 'Sobre consulta') + '</span></a></li>';
    }).join('');
  }

  /* ---------- Si el administrador cambia algo en el panel, esta página se actualiza sola (mismo navegador) ---------- */
  function alDia() {
    var toca = false, va = function () { if (toca && !document.hidden) location.replace(window.PAGINA); };
    try { new BroadcastChannel('tortuga').onmessage = function () { toca = true; clearTimeout(va.t); va.t = setTimeout(va, 400); }; } catch (e) { return; }
    document.addEventListener('visibilitychange', va);
  }

  /* ---------- En la página pública: si el administrador publicó algo nuevo, se trae sin esperar a que se venza la copia del navegador ---------- */
  function edicionNueva() {
    if (!window.EDICION || !window.fetch) return; var ultima = 0;
    function ver() {
      if (document.hidden || Date.now() - ultima < 60000) return; ultima = Date.now();
      fetch('js/edicion.json?' + ultima, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (v) {
        if (!v.edicion || v.edicion === EDICION || sessionStorage.getItem('tortuga-edicion') === v.edicion) return;
        return fetch('js/productos.js', { cache: 'reload' }).then(function (r) { return r.text(); }).then(function (t) {
          if (t.indexOf(v.edicion) < 0) return;      // todavía no llega completa: se verá en la siguiente visita
          sessionStorage.setItem('tortuga-edicion', v.edicion); if (html.classList.contains('con-entrada')) sessionStorage.removeItem('tortuga-entrada');
          sessionStorage.setItem('tortuga-vuelta', JSON.stringify([PAGINA, Math.round(scrollY)])); location.replace(PAGINA);
        });
      }).catch(function () { /* sin conexión: se queda lo que hay */ });
    }
    ver(); document.addEventListener('visibilitychange', ver);
  }

  // «Atrás» desde otra página: vuelve a la misma altura en que estaba (ver limpia_js en armar_paginas.py)
  function volverAltura() {
    var v = null; try { v = JSON.parse(sessionStorage.getItem('tortuga-vuelta')); } catch (e) {}
    if (!v || v[0] !== window.PAGINA) return;
    sessionStorage.removeItem('tortuga-vuelta'); if (v[1]) requestAnimationFrame(function () { window.scrollTo({ top: v[1], behavior: 'instant' }); });
  }

  /* ---------- Arranque ---------- */
  function iniciar() {
    // Novedades en la portada: variadas, no cuatro prendas iguales
    var novedades = $('#novedades');
    if (novedades && window.PRODUCTOS) {
      var vistos = {}, L = PRODUCTOS.filter(function (p) { return (p.colores[0] || {}).recorte; });
      novedades.innerHTML = L.filter(function (p) { return p.nuevo; }).concat(L).filter(function (p) {
        var k = p.depto + p.tipo, m = p.marca; if (vistos[k] || vistos[m] > 1) return false; vistos[k] = 1; vistos[m] = (vistos[m] || 0) + 1; return true;
      }).slice(0, 4).map(tarjeta).join('');
    }
    pintarOfertas();
    pintarMarcasInicio();
    alDia();
    edicionNueva();
    pintarDatos();
    letreroHorario();
    menu();
    variarTextura(document);
    persiana();
    if (typeof window.iniciarPagina === 'function') window.iniciarPagina();
    animaciones();
    detalles();
    entrada();
    volverAltura();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
