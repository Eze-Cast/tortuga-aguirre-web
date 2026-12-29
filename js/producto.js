/* Ficha de producto: producto.html?id=... */
window.iniciarPagina = function () {
  'use strict';
  var T = window.Tienda, params = new URLSearchParams(PAGINA.split('?')[1] || ''), p = T.producto(params.get('id')), ficha = document.getElementById('ficha');
  if (!p) {
    ficha.style.display = 'block';
    ficha.innerHTML = '<div class="vacio"><h3>No encontramos ese producto</h3><p>Puede que ya no esté disponible.</p><p style="margin-top:16px"><a class="boton boton--tinta" href="catalogo.html">Volver al catálogo</a></p></div>';
    document.getElementById('bloque-relacionados').hidden = document.getElementById('bloque-combina').hidden = true; return;
  }
  var d = T.depto(p.depto), m = T.marca(p.marca), q = T.precios(p), hay = T.existencias(p), en = T.entrega(p), color = 0, talla = p.tallas.length === 1 ? p.tallas[0] : '', vista = 'frente';
  p.colores.forEach(function (c, i) { if (c.nombre === params.get('color')) color = i; });
  // Corbatas, bufandas y tirantes vienen por número de modelo: se eligen viendo la foto
  var porFoto = p.colores.length > 1 && p.colores.every(function (c) { return /^Modelo /.test(c.nombre) && c.frente; });
  var can = document.createElement('link'); can.rel = 'canonical'; can.href = 'https://latortugaaguirre.com/producto.html?id=' + encodeURIComponent(p.id); document.head.appendChild(can);   // para los buscadores
  document.title = p.nombre + (m ? ' ' + m.nombre : '') + ' | La Tortuga Aguirre';
  var meta = document.querySelector('meta[name="description"]'); if (meta) meta.content = p.nombre + '. ' + (p.descripcion || '');
  document.getElementById('miga-producto').textContent = p.nombre;

  ficha.innerHTML =
    '<div class="ficha__foto" data-aparece><div class="ficha__marco" id="marco"></div><div class="ficha__vistas" id="vistas"></div>' + (q.oferta ? '<span class="sello-nuevo sello-oferta">' + q.baja + '% menos</span>' : p.nuevo ? '<span class="sello-nuevo">Nuevo</span>' : '') + '</div>' +
    '<div class="ficha__info" data-aparece>' +
      '<p class="ficha__depto"><a href="catalogo.html?depto=' + p.depto + '">' + T.esc(d.nombre) + '</a>' + (m ? ', <a href="catalogo.html?marca=' + encodeURIComponent(m.id) + '">' + T.esc(m.nombre) + '</a>' : '') + '</p>' +
      '<h1>' + T.esc(p.nombre) + '</h1><p class="ficha__precio">' + T.htmlPrecio(p) + '</p>' +
      (q.oferta ? '<p class="ficha__oferta">' + T.esc(q.oferta.titulo) + '</p>' : '') +
      '<p class="existencias" data-nivel="' + hay.nivel + '">' + hay.texto + '</p>' + (en ? '<p class="ficha__entrega">' + en.texto + '</p>' : '') +
      '<p class="ficha__desc">' + T.esc(p.descripcion || '') + '</p>' +
      '<fieldset class="ficha__grupo"><legend>' + (porFoto ? 'Diseño' : 'Color') + ': <b id="n-color"></b></legend><div class="elige-color' + (porFoto ? ' elige-color--foto' : '') + '" id="colores">' + p.colores.map(function (c, i) {
        return '<label title="' + T.esc(c.nombre) + '"><input type="radio" name="color" value="' + i + '"' + (i === color ? ' checked' : '') + '>' + (porFoto ? '<img src="' + T.esc(c.frente) + '" alt="" loading="lazy" class="' + (c.recorte ? 'recorte' : 'entera') + '">' : '<i style="' + T.tono(c) + '"></i>') + '<span class="sr-only">' + T.esc(c.nombre) + '</span></label>'; }).join('') + '</div></fieldset>' +
      (p.tallas.length ? '<fieldset class="ficha__grupo"><legend>' + (p.tallas.length > 1 ? 'Elija su talla' : 'Talla') + '</legend><div class="opciones" id="tallas">' + p.tallas.map(function (t) {
        return '<label class="chip"><input type="radio" name="talla" value="' + T.esc(t) + '"' + (t === talla ? ' checked' : '') + '><span>' + T.esc(t) + '</span></label>'; }).join('') + '</div></fieldset>' : '') +
      '<div class="ficha__botones"><a class="boton boton--tinta" id="pedir" target="_blank" rel="noopener"></a><a class="boton boton--linea-tinta" id="probar">Probar en el maniquí</a></div>' +
      '<p class="ficha__nota">El color puede variar un poco entre la pantalla y la tela.</p></div>';

  var marco = document.getElementById('marco'), vistas = document.getElementById('vistas'), pedir = document.getElementById('pedir'), probar = document.getElementById('probar'), NOMBRES = { frente: 'Frente', espalda: 'Espalda', modelo: 'Puesta' };
  // Lupa: con el mouse encima (o un toque) se ve de cerca el tejido
  function lupa(si, e) {
    var i = marco.querySelector('img'); if (!i || !/recorte|entera/.test(i.className)) return; marco.classList.toggle('con-lupa', si); if (!si) { i.style.transform = ''; return; }
    var r = marco.getBoundingClientRect(); i.style.transformOrigin = Math.min(100, Math.max(0, (e.clientX - r.left) / r.width * 100)) + '% ' + Math.min(100, Math.max(0, (e.clientY - r.top) / r.height * 100)) + '%'; i.style.transform = 'scale(2.4)';
  }
  marco.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' || marco.classList.contains('con-lupa')) lupa(true, e); });
  marco.addEventListener('pointerleave', function () { lupa(false); });
  marco.addEventListener('click', function (e) { if (e.pointerType !== 'mouse') lupa(!marco.classList.contains('con-lupa'), e); });
  function pintar() {
    var c = p.colores[color] || {}, hayV = ['frente', 'espalda', 'modelo'].filter(function (v, i, a) { return c[v] && a.findIndex(function (w) { return c[w] === c[v]; }) === i; }); if (hayV.indexOf(vista) < 0) vista = 'frente';
    marco.innerHTML = T.foto(p, c, vista, true).replace('loading="lazy"', ''); lupa(false); document.getElementById('n-color').textContent = c.nombre || '';
    vistas.innerHTML = hayV.length > 1 ? hayV.map(function (v) { return '<button type="button" data-vista="' + v + '" aria-pressed="' + (v === vista) + '">' + (v === 'modelo' && !c.recorte ? 'Otra vista' : NOMBRES[v]) + '</button>'; }).join('') : '';
    pedir.textContent = hay.nivel === 'agotado' ? 'Preguntar cuándo llega' : en ? en.boton : 'Preguntar disponibilidad';
    pedir.href = T.linkWhatsApp('Hola. ' + (hay.nivel === 'agotado' ? 'Quiero saber cuándo vuelve a haber' : en ? en.pide : 'Quiero saber si tienen') + ': ' + p.nombre + (m ? ' ' + m.nombre : '') + ', color ' + (c.nombre || '').toLowerCase() + (talla ? ', talla ' + talla : '') + ' (' + T.precio(q.hoy) + ').');
    probar.hidden = !c.medidas; probar.href = 'probador.html?p=' + encodeURIComponent(p.id) + '&color=' + encodeURIComponent(c.nombre || '');
  }
  ficha.addEventListener('change', function (e) { if (e.target.name === 'color') { color = +e.target.value; combina(); } if (e.target.name === 'talla') talla = e.target.value; pintar(); });
  vistas.addEventListener('click', function (e) { var b = e.target.closest('[data-vista]'); if (b) { vista = b.getAttribute('data-vista'); pintar(); vistas.querySelector('[data-vista="' + vista + '"]').focus(); } });
  pintar();

  // Lo que le combina, según El Sastre, y prendas parecidas
  var bloque = document.getElementById('bloque-combina');
  function combina() {
    var l = window.Sastre ? Sastre.combinaCon(p, p.colores[color], 4) : []; bloque.hidden = !l.length; if (!l.length) return;
    document.getElementById('combina').innerHTML = l.map(function (x) { return T.tarjeta(Object.assign({}, x.p, { colores: [x.c].concat(x.p.colores.filter(function (c) { return c !== x.c; })) })).replace('producto.html?id=' + encodeURIComponent(x.p.id), 'producto.html?id=' + encodeURIComponent(x.p.id) + '&amp;color=' + encodeURIComponent(x.c.nombre)); }).join('');
    T.variarTextura(bloque); if (document.documentElement.classList.contains('listo')) T.aparecer(bloque);
  }
  combina();
  var otros = PRODUCTOS.filter(function (x) { return x.id !== p.id && x.depto === p.depto && x.tipo === p.tipo; }).concat(PRODUCTOS.filter(function (x) { return x.id !== p.id && x.depto === p.depto && x.tipo !== p.tipo; }))
    .sort(function (a, b) { return (b.tipo === p.tipo) - (a.tipo === p.tipo) || (b.marca === p.marca) - (a.marca === p.marca) || Math.abs(T.precios(a).hoy - q.hoy) - Math.abs(T.precios(b).hoy - q.hoy); }).slice(0, 4);
  document.getElementById('relacionados').innerHTML = otros.map(T.tarjeta).join(''); document.getElementById('bloque-relacionados').hidden = !otros.length;
  T.variarTextura(document);
};
