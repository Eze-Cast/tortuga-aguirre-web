/* Catálogo: marcas arriba, filtros, búsqueda y orden. Se muestran de 24 en 24 para que cargue rápido. */
window.iniciarPagina = function () {
  'use strict';
  var T = window.Tienda, TANDA = 24;
  var form = document.getElementById('form-filtros'), rejilla = document.getElementById('rejilla'), conteo = document.getElementById('conteo');
  var mas = document.getElementById('ver-mas'), salidaMax = document.getElementById('f-max'), html = document.documentElement;
  var lista = [], vistos = 0;
  function normal(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function cuenta(f) { return PRODUCTOS.filter(f).length; }
  function prendas(n) { return n === 1 ? '1 prenda' : n + ' prendas'; }

  // Texto de búsqueda de cada prenda, preparado una sola vez
  PRODUCTOS.forEach(function (p) {
    p._busca = normal([p.nombre, p.tipo, T.depto(p.depto).nombre, (T.marca(p.marca) || {}).nombre || '', p.tela || '', p.colores.map(function (c) { return c.nombre; }).join(' ')].join(' '));
  });

  document.getElementById('f-deptos').innerHTML = '<label class="chip"><input type="radio" name="depto" value="" checked><span>Todos</span></label>' +
    DEPARTAMENTOS.map(function (d) {
      var n = cuenta(function (p) { return p.depto === d.id; }); if (!n) return '';
      return '<label class="chip"><input type="radio" name="depto" value="' + d.id + '"><span>' + T.esc(d.nombre) + ' (' + n + ')</span></label>';
    }).join('');
  // Entrega: solo salen las formas que ya tienen prendas
  var ent = Object.keys(T.ENTREGAS).filter(function (k) { return cuenta(function (p) { return p.entrega === k; }); });
  document.getElementById('grupo-entrega').hidden = !ent.length;
  document.getElementById('f-entrega').innerHTML = ent.map(function (k) { return '<label class="chip"><input type="checkbox" name="entrega" value="' + k + '"><span>' + T.ENTREGAS[k].corto + '</span></label>'; }).join('');
  if (!PRODUCTOS.some(function (p) { return p.nuevo; })) form.nuevo.closest('label').hidden = true;
  if (!PRODUCTOS.some(function (p) { return T.precios(p).baja; })) form.oferta.closest('label').hidden = true;
  var tope = Math.ceil(Math.max.apply(null, PRODUCTOS.map(function (p) { return T.precios(p).hoy; }).concat([500])) / 100) * 100;
  form.max.max = tope; form.max.value = tope; form.max.defaultValue = tope;

  /* Marcas: cada una con su placa */
  var marcas = document.getElementById('marcas'), marcasTitulo = document.getElementById('marcas-titulo'), marcasLista = document.getElementById('marcas-lista'), hoja = document.getElementById('marca-hoja');
  marcasLista.innerHTML = [{ id: '', nombre: 'Todas' }].concat(window.MARCAS || []).map(function (m) {
    return '<label class="marca"><input type="radio" name="marca" form="form-filtros" value="' + T.esc(m.id) + '"' + (m.id ? '' : ' checked') + '>' +
      '<span class="marca__placa"><b>' + T.esc(m.nombre) + '</b><small></small></span></label>';
  }).join('');
  var radiosMarca = Array.prototype.slice.call(marcasLista.querySelectorAll('input'));
  function pintarMarcas(depto) {
    var visibles = 0;
    radiosMarca.forEach(function (r) {
      var n = cuenta(function (p) { return (!depto || p.depto === depto) && (!r.value || p.marca === r.value); });
      var consulta = r.value && !cuenta(function (p) { return p.marca === r.value; });      // marca que se maneja pero aún sin prendas en línea
      var hay = !r.value || n > 0 || (consulta && !depto);
      if (r.value && hay) visibles++;
      if (!hay && r.checked) radiosMarca[0].checked = true;
      r.parentNode.hidden = !hay; r.parentNode.querySelector('small').textContent = consulta ? 'Sobre consulta' : prendas(n);
    });
    marcas.hidden = !visibles;
    marcasTitulo.textContent = depto ? 'Marcas en ' + T.depto(depto).nombre : 'Nuestras marcas';
    return (radiosMarca.filter(function (r) { return r.checked; })[0] || {}).value || '';
  }
  // Tipos de prenda que hay en el departamento y la marca elegidos, con cuántas de cada uno
  function pintarTipos(depto, marca) {
    var n = {}, antes = form.tipo.value || pedido; pedido = '';
    PRODUCTOS.forEach(function (p) { if (p.tipo && (!depto || p.depto === depto) && (!marca || p.marca === marca)) n[p.tipo] = (n[p.tipo] || 0) + 1; });
    form.tipo.innerHTML = '<option value="">De todo</option>' + Object.keys(n).map(function (k) { return [T.tipo(k), k]; }).sort(function (a, b) { return a[0].localeCompare(b[0], 'es'); }).map(function (t) { return '<option value="' + T.esc(t[1]) + '">' + T.esc(t[0]) + ' (' + n[t[1]] + ')</option>'; }).join('');
    form.tipo.value = n[antes] ? antes : ''; return form.tipo.value;
  }
  // Hoja de la marca elegida: qué maneja y, si aún no tiene prendas en línea, cómo pedirlas
  function pintarHoja(id) {
    var m = id && T.marca(id), hay = m && cuenta(function (p) { return p.marca === id; });
    hoja.hidden = !m; if (!m) return;
    var url = T.linkWhatsApp('Hola, quiero ver lo que tienen de la marca ' + m.nombre + '.');
    hoja.className = 'marca-hoja' + (m.foto ? ' marca-hoja--foto' : '');
    hoja.innerHTML = (m.foto ? '<img src="' + T.esc(m.foto) + '" alt="Prendas de ' + T.esc(m.nombre) + '">' : '') + '<div><h2>' + T.esc(m.nombre) + '</h2><p>' + T.esc(m.nota || '') + '</p>' +
      (hay ? '' : '<p>Manejamos esta marca, pero sus prendas todavía no están en la página. Pregúntenos por modelos, tallas y precio.</p><div class="acciones"><a class="boton boton--tinta" target="_blank" rel="noopener" href="' + T.esc(url) + '">Preguntar por ' + T.esc(m.nombre) + '</a></div>') + '</div>';
  }

  // Estado inicial desde la dirección (ej. catalogo.html?depto=caballero&marca=manchester)
  var params = new URLSearchParams(location.search);
  Array.prototype.forEach.call(form.querySelectorAll('input[name="depto"]'), function (r) { if (r.value && r.value === params.get('depto')) r.checked = true; });
  radiosMarca.forEach(function (r) { if (r.value && r.value === params.get('marca')) r.checked = true; });
  var pedido = params.get('tipo') || '';
  if (params.get('q')) form.q.value = params.get('q');
  if (params.get('nuevo')) form.nuevo.checked = true;
  if (params.get('oferta')) form.oferta.checked = true;
  (params.get('entrega') || '').split(',').forEach(function (k) { Array.prototype.forEach.call(form.querySelectorAll('input[name="entrega"]'), function (c) { if (c.value === k) c.checked = true; }); });

  function agregar() {
    var t = lista.slice(vistos, vistos + TANDA), caja = document.createElement('div'); caja.innerHTML = t.map(T.tarjeta).join('');
    T.variarTextura(caja); while (caja.firstChild) rejilla.appendChild(caja.firstChild);
    vistos += t.length; mas.hidden = vistos >= lista.length; mas.textContent = 'Ver más prendas (' + (lista.length - vistos) + ')';
    if (window.gsap) T.aparecer(rejilla);
  }
  function pintar() {
    var palabras = normal(form.q.value.trim()).split(/\s+/).filter(Boolean).map(function (w) { return w.length > 4 ? w.replace(/e?s$/, '') : w; });
    var depto = (form.querySelector('input[name="depto"]:checked') || {}).value || '', marca = pintarMarcas(depto), tipo = pintarTipos(depto, marca);
    var entrega = Array.prototype.map.call(form.querySelectorAll('input[name="entrega"]:checked'), function (c) { return c.value; });
    var nuevo = form.nuevo.checked, oferta = form.oferta.checked, max = +form.max.value, orden = form.orden.value;
    salidaMax.textContent = T.precio(max); pintarHoja(marca);
    lista = PRODUCTOS.filter(function (p) {
      return (!depto || p.depto === depto) && (!marca || p.marca === marca) && (!tipo || p.tipo === tipo) && (!nuevo || p.nuevo) && (!oferta || T.precios(p).baja) && T.precios(p).hoy <= max &&
        (!entrega.length || entrega.indexOf(p.entrega) > -1) && palabras.every(function (w) { return p._busca.indexOf(w) > -1; });
    });
    if (orden === 'menor') lista.sort(function (a, b) { return T.precios(a).hoy - T.precios(b).hoy; });
    else if (orden === 'mayor') lista.sort(function (a, b) { return T.precios(b).hoy - T.precios(a).hoy; });
    else if (orden === 'nombre') lista.sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
    else lista.sort(function (a, b) { return (b.nuevo ? 1 : 0) - (a.nuevo ? 1 : 0); });
    vistos = 0; rejilla.innerHTML = '';
    var soloConsulta = marca && !cuenta(function (p) { return p.marca === marca; });
    if (!lista.length && !soloConsulta) rejilla.innerHTML = '<div class="vacio"><h3>No encontramos nada con esos filtros</h3><p>Pruebe con otra palabra o quite algún filtro.</p></div>';
    conteo.innerHTML = soloConsulta ? '' : '<b>' + lista.length + '</b> ' + (lista.length === 1 ? 'prenda' : 'prendas') + (marca ? ' de ' + T.esc(T.marca(marca).nombre) : '') + (depto ? ' en ' + T.esc(T.depto(depto).nombre) : '');
    agregar();
    var p = new URLSearchParams();
    if (depto) p.set('depto', depto); if (marca) p.set('marca', marca); if (tipo) p.set('tipo', tipo); if (form.q.value.trim()) p.set('q', form.q.value.trim());
    if (nuevo) p.set('nuevo', '1'); if (oferta) p.set('oferta', '1'); if (entrega.length) p.set('entrega', entrega.join(','));
    history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : ''));
  }

  var espera;
  function pronto(ms) { clearTimeout(espera); espera = setTimeout(pintar, ms); }
  form.addEventListener('input', function (e) { if (e.target.name === 'max') salidaMax.textContent = T.precio(+form.max.value); pronto(e.target.name === 'q' || e.target.name === 'max' ? 220 : 0); });
  marcasLista.addEventListener('change', function () { pronto(0); });   // las placas están fuera del formulario
  form.addEventListener('reset', function () { pronto(0); });
  mas.addEventListener('click', function () { var n = vistos; agregar(); var a = rejilla.children[n]; if (a) { a = a.querySelector('a'); a.focus({ preventScroll: true }); } });
  document.querySelector('[data-abrir-filtros]').addEventListener('click', function () { html.classList.add('filtros-abiertos'); });
  document.querySelector('[data-cerrar-filtros]').addEventListener('click', function () { html.classList.remove('filtros-abiertos'); });
  pintar();
};
