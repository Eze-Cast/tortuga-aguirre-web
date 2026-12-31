/* Probador: el maniquí, el clóset de prendas y la plática con El Sastre */
window.iniciarPagina = function () {
  'use strict';
  var T = window.Tienda, $ = function (s) { return document.querySelector(s); }, params = new URLSearchParams(PAGINA.split('?')[1] || '');
  var ZONAS = [['torso', 'Camisas y playeras'], ['capa', 'Suéteres y chamarras'], ['piernas', 'Pantalones'], ['entero', 'De una pieza']], NOM = { torso: 'Arriba', capa: 'Encima', piernas: 'Abajo', entero: 'Una pieza' };
  var est = { grupo: 'caballero', zona: 'torso', puesto: {}, fajada: null, tanda: 12, familia: '', tipo: '' }, maniqui = null, sastre = Sastre.nuevo();
  var TALLER = $('#vitrina'), aviso = $('#vitrina-aviso'), GR = DEPARTAMENTOS.filter(function (d) { return PRODUCTOS.some(function (p) { return p.depto === d.id && viste(p); }); });
  function viste(p) { return p.zona && p.colores.some(function (c) { return c.medidas; }); }
  function color(p, n) { return p.colores.filter(function (c) { return c.medidas && (!n || c.nombre === n); })[0] || p.colores.filter(function (c) { return c.medidas; })[0]; }
  function guardar() { try { var g = {}; for (var z in est.puesto) g[z] = [est.puesto[z].p.id, est.puesto[z].color.nombre]; sessionStorage.setItem('tortuga-probador', JSON.stringify({ g: est.grupo, p: g, f: est.fajada })); } catch (e) {} }

  /* ---------- Vestir ---------- */
  function poner(p, c, quieto) {
    c = c && c.medidas ? c : color(p, c && c.nombre); if (!c) return false;
    if (p.depto !== est.grupo) { cambiarGrupo(p.depto, true); }
    if (p.zona === 'entero') { delete est.puesto.torso; delete est.puesto.piernas; } else if (p.zona !== 'capa') delete est.puesto.entero;
    est.puesto[p.zona] = { p: p, color: c }; if (p.zona === 'torso' || p.zona === 'piernas') est.fajada = null; if (!quieto) actualizar(); return true;
  }
  function fajable() { return est.puesto.torso && est.puesto.piernas; }
  // los pantalones se separan por su hechura, no solo como "pantalón"
  function clase(p) {
    if (p.tipo !== 'pantalon') return p.tipo; var n = p.nombre.toLowerCase();
    if (/mezclilla|vaquero/.test(n)) return /bota/.test(n) ? 'Vaquero corte bota' : 'De mezclilla';
    if (/vestir/.test(n)) return /\(con pinzas/.test(n) ? 'De vestir con pinzas' : /americano/.test(n) ? 'De vestir, corte americano' : /comfort/.test(n) ? 'De vestir, corte comfort' : /slim/.test(n) ? 'De vestir, corte slim' : 'De vestir';
    return /cargo/.test(n) ? 'Cargo' : /jogger|pants|felpa|bandas/.test(n) ? 'Pants y joggers' : 'Casuales';
  }
  function fajada() { return fajable() && (est.fajada === null ? (est.puesto.torso.p.formal || 2) >= 4 : est.fajada); }
  function actualizar() {
    pintarPuesto(); pintarCloset(); guardar(); if (!maniqui) return;
    aviso.textContent = 'Acomodando la ropa…'; aviso.hidden = false;
    maniqui.vestir(est.puesto, { fajada: fajada() }).then(function (ok) { if (ok !== false) aviso.hidden = true; }).catch(function () { aviso.textContent = 'No se pudo cargar una de las fotos. Revise su conexión e intente de nuevo.'; });
  }
  function pintarPuesto() {
    var L = ['capa', 'torso', 'entero', 'piernas'].filter(function (z) { return est.puesto[z]; }), tot = 0;
    $('#puesto').innerHTML = L.length ? L.map(function (z) {
      var x = est.puesto[z], cs = x.p.colores.filter(function (c) { return c.medidas; }); tot += T.precios(x.p).hoy;
      return '<li><span class="puesto__zona">' + NOM[z] + '</span><div><a href="producto.html?id=' + encodeURIComponent(x.p.id) + '&amp;color=' + encodeURIComponent(x.color.nombre) + '">' + T.esc(x.p.nombre) + '</a><small>' + T.esc((T.marca(x.p.marca) || {}).nombre || '') + ', ' + T.esc(x.color.nombre.toLowerCase()) + '</small>' +
        (cs.length > 1 ? '<div class="elige-color elige-color--chico">' + cs.slice(0, 12).map(function (c) { return '<button type="button" title="' + T.esc(c.nombre) + '" aria-label="Color ' + T.esc(c.nombre) + '" aria-pressed="' + (c === x.color) + '" data-tinte="' + z + '" data-nombre="' + T.esc(c.nombre) + '"><i style="' + T.tono(c) + '"></i></button>'; }).join('') + '</div>' : '') +
        '</div><b>' + T.precio(T.precios(x.p).hoy) + '</b><button type="button" class="quitar" data-quitar="' + z + '" aria-label="Quitar ' + T.esc(x.p.nombre) + '">×</button></li>'; }).join('') : '<li class="puesto__vacio">El maniquí está esperando. Elija una prenda o pídale un conjunto a El Sastre.</li>';
    $('#puesto-total').hidden = !L.length; $('#puesto-suma').textContent = T.precio(tot); $('#fajar').hidden = !fajable(); $('#fajar input').checked = !!fajada();
    $('#puesto-pedir').href = T.linkWhatsApp('Hola, me gustó este conjunto que armé en su página:\n' + L.map(function (z) { var x = est.puesto[z]; return '• ' + x.p.nombre + ' ' + ((T.marca(x.p.marca) || {}).nombre || '') + ', ' + x.color.nombre.toLowerCase() + ' (' + T.precio(T.precios(x.p).hoy) + ')'; }).join('\n') + '\n¿Lo tienen disponible?');
  }

  /* ---------- Clóset ---------- */
  var FAM = [['blanco', '#f2f0ea'], ['gris', '#8b8d90'], ['negro', '#1c1c1e'], ['marino', '#1f2a44'], ['azul', '#2f5597'], ['cielo', '#a9cbe8'], ['verde', '#3f7a4b'], ['olivo', '#6b6b3a'], ['beige', '#d3c2a4'], ['cafe', '#5a3c28'], ['amarillo', '#e0b93c'], ['naranja', '#dd7430'], ['rojo', '#bf2430'], ['vino', '#5e1b2b'], ['rosa', '#e79ab0'], ['morado', '#6e4f9c'], ['turquesa', '#2fa9a8']];
  function delGrupo(z) { return PRODUCTOS.filter(function (p) { return p.depto === est.grupo && (!z || p.zona === z) && viste(p); }); }
  function pintarCloset() {
    var zs = ZONAS.filter(function (z) { return delGrupo(z[0]).length; }); if (!zs.some(function (z) { return z[0] === est.zona; })) est.zona = (zs[0] || ['torso'])[0];
    $('#zonas').innerHTML = zs.map(function (z) { return '<label class="chip"><input type="radio" name="zona" value="' + z[0] + '"' + (z[0] === est.zona ? ' checked' : '') + '><span>' + z[1] + '</span></label>'; }).join('');
    var todas = delGrupo(est.zona), tipos = todas.map(clase).filter(function (t, i, a) { return a.indexOf(t) === i; }); if (tipos.indexOf(est.tipo) < 0) est.tipo = '';
    $('#tipos').innerHTML = tipos.length > 1 ? '<label class="sr-only" for="f-tipo">Tipo de prenda</label><select class="selector" id="f-tipo"><option value="">Todo tipo</option>' + tipos.map(function (t) { return '<option' + (t === est.tipo ? ' selected' : '') + ' value="' + T.esc(t) + '">' + T.esc(/^[A-ZÁÉÍÓÚ]/.test(t) ? t : T.tipo(t)) + '</option>'; }).join('') + '</select>' : '';
    var L = []; todas.forEach(function (p) { if (est.tipo && clase(p) !== est.tipo) return; var c = p.colores.filter(function (c) { return c.medidas && (!est.familia || Sastre.familia(Sastre.tonoBase(c)) === est.familia); })[0]; if (c) L.push([p, c]); });
    var hayF = {}; todas.forEach(function (p) { p.colores.forEach(function (c) { if (c.medidas) hayF[Sastre.familia(Sastre.tonoBase(c))] = 1; }); });
    $('#familias').innerHTML = FAM.filter(function (f) { return hayF[f[0]]; }).map(function (f) { return '<button type="button" data-familia="' + f[0] + '" aria-pressed="' + (f[0] === est.familia) + '" aria-label="Color ' + f[0] + '" title="' + f[0] + '"><i style="background:' + f[1] + '"></i></button>'; }).join('') + (est.familia ? '<button type="button" class="quita-familia" data-familia="">Todos los colores</button>' : '');
    $('#percha').innerHTML = L.slice(0, est.tanda).map(function (x) { return miniatura(x[0], x[1]); }).join('') || '<p class="percha__vacia">No hay prendas de ese color. Pruebe con otro.</p>';
    $('#percha-mas').hidden = L.length <= est.tanda;
  }
  function miniatura(p, c) {
    var y = est.puesto[p.zona] && est.puesto[p.zona].p === p;
    return '<button type="button" class="mini" data-poner="' + T.esc(p.id) + '" data-color="' + T.esc(c.nombre) + '" aria-pressed="' + !!y + '"><img src="' + T.esc((c.vestir || c).frente) + '" alt="" loading="lazy" decoding="async"><span>' + T.esc(p.nombre) + '</span><b>' + T.precio(T.precios(p).hoy) + '</b></button>';
  }

  /* ---------- Para quién ---------- */
  $('#grupos').innerHTML = GR.map(function (d) { return '<label class="chip chip--claro"><input type="radio" name="grupo" value="' + d.id + '"><span>' + T.esc(d.nombre) + (d.nota ? ' <small>' + T.esc(d.nota) + '</small>' : '') + '</span></label>'; }).join('');
  function cambiarGrupo(g, quieto) {
    if (!GR.some(function (d) { return d.id === g; })) return; est.grupo = g; est.puesto = {}; est.fajada = null; est.familia = est.tipo = ''; est.tanda = 12; sastre.m.depto = g; sastre.m.vistos = {};
    var r = $('input[name="grupo"][value="' + g + '"]'); if (r) r.checked = true; if (maniqui) maniqui.grupo(g); if (!quieto) { estrenar(); actualizar(); }
  }
  function estrenar() {                         // el maniquí nunca recibe al cliente sin vestir
    var r = Sastre.nuevo(); r.m.depto = est.grupo; var x = (r.responder(est.grupo === 'caballero' ? 'algo formal' : 'algo casual con pantalon', null).conjuntos || [])[0]; if (x) ponerConjunto(x, true);
  }
  function ponerConjunto(x, quieto) { var pan = x.mio && !x.piernas && est.puesto.piernas; est.puesto = pan ? { piernas: pan } : {}; ['piernas', 'torso', 'capa'].forEach(function (z) { if (x[z]) poner(x[z].p, x[z].c, true); }); if (!quieto) actualizar(); }

  /* ---------- Plática con El Sastre ---------- */
  var hilo = $('#hilo'), guardados = [];
  function decir(html, de) { var d = document.createElement('div'); d.className = 'globo globo--' + de; d.innerHTML = html; hilo.appendChild(d); while (hilo.children.length > 40) hilo.removeChild(hilo.firstChild); hilo.scrollTop = de === 'cliente' ? hilo.scrollHeight : Math.max(0, d.offsetTop - hilo.offsetTop - 60); return d; }
  function chips(l) { $('#sugerencias').innerHTML = (l || []).map(function (c) { return '<button type="button">' + T.esc(c) + '</button>'; }).join(''); }
  function respuesta(r) {
    var h = '<p>' + T.esc(r.texto) + '</p>';
    (r.conjuntos || []).forEach(function (x, i) {
      guardados.push(x); var L = [x.capa, x.torso, x.piernas].filter(Boolean), F = x.toque ? L.concat(x.toque) : L;
      h += '<article class="propuesta"><h3>' + T.esc(x.titulo) + '</h3><div class="propuesta__fotos">' + F.map(function (y) { return '<img src="' + T.esc((y.c.vestir || y.c).frente) + '" alt="' + T.esc(y.p.nombre + ', ' + y.c.nombre) + '" loading="lazy">'; }).join('') + '</div><ul>' +
        L.map(function (y) { return '<li>' + T.esc(y.p.nombre) + ', ' + T.esc(y.c.nombre.toLowerCase()) + ' <b>' + T.precio(T.precios(y.p).hoy) + '</b></li>'; }).join('') + (x.toque ? '<li class="propuesta__toque">Para rematar: <a href="producto.html?id=' + encodeURIComponent(x.toque.p.id) + '&amp;color=' + encodeURIComponent(x.toque.c.nombre) + '">' + T.esc(x.toque.p.nombre) + ', ' + T.esc(x.toque.c.nombre.toLowerCase()) + '</a> <b>' + T.precio(T.precios(x.toque.p).hoy) + '</b></li>' : '') + '</ul><p>' + T.esc(x.razon) + '</p>' + (x.consejos && x.consejos.length ? '<dl>' + x.consejos.map(function (k) { return '<div><dt>' + T.esc(k[0]) + '</dt><dd>' + T.esc(k[1]) + '</dd></div>'; }).join('') + '</dl>' : '') + '<button type="button" class="boton boton--tinta" data-conjunto="' + (guardados.length - 1) + '">Ponérselo al maniquí</button></article>';
    });
    if (r.prendas && r.prendas.length) h += '<div class="percha percha--hilo">' + r.prendas.map(function (p) {
      var c = (r.color && r.cual && r.cual[p.id]) || p.colores[0];
      return viste(p) && c.medidas ? miniatura(p, c) : '<a class="mini" href="producto.html?id=' + encodeURIComponent(p.id) + '&amp;color=' + encodeURIComponent(c.nombre) + '"><img src="' + T.esc(c.frente || 'assets/favicon.svg') + '" alt="" loading="lazy"><span>' + T.esc(p.nombre) + '</span><b>' + T.precio(T.precios(p).hoy) + '</b></a>'; }).join('') + '</div>';
    if (r.enlace && r.enlace[0]) h += '<p><a class="enlace-tinta" href="' + T.esc(r.enlace[0]) + '"' + (/^https/.test(r.enlace[0]) ? ' target="_blank" rel="noopener"' : '') + '>' + T.esc(r.enlace[1]) + '</a></p>';
    decir(h, 'sastre'); if (r.chips && r.chips.length) chips(r.chips);
  }
  function preguntar(t) {
    t = t.trim(); if (!t) return; decir('<p>' + T.esc(t) + '</p>', 'cliente'); var pu = {}; for (var z in est.puesto) pu[z] = { p: est.puesto[z].p, c: est.puesto[z].color };
    setTimeout(function () { respuesta(sastre.responder(t, pu)); }, T.reducido ? 0 : 320);
  }
  $('#form-sastre').addEventListener('submit', function (e) { e.preventDefault(); var i = this.mensaje; preguntar(i.value); i.value = ''; });
  $('#sugerencias').addEventListener('click', function (e) { if (e.target.tagName === 'BUTTON') preguntar(e.target.textContent); });

  /* ---------- Pestañas y eventos ---------- */
  function pestana(n) { ['sastre', 'closet'].forEach(function (k) { $('#p-' + k).hidden = k !== n; var b = $('#t-' + k); b.setAttribute('aria-selected', k === n); b.tabIndex = k === n ? 0 : -1; }); }
  $('.pestanas').addEventListener('click', function (e) { var b = e.target.closest('[role="tab"]'); if (b) pestana(b.id.slice(2)); });
  $('.pestanas').addEventListener('keydown', function (e) { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; var n = $('#p-sastre').hidden ? 'sastre' : 'closet'; pestana(n); $('#t-' + n).focus(); });
  $('.probador').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var a = function (n) { return b.getAttribute(n); };
    if (a('data-poner')) { var p = T.producto(a('data-poner')); if (est.puesto[p.zona] && est.puesto[p.zona].p === p) { delete est.puesto[p.zona]; actualizar(); } else { poner(p, color(p, a('data-color'))); } enfocar('[data-poner="' + CSS.escape(p.id) + '"]', b); verManiqui(); }
    else if (a('data-quitar')) { delete est.puesto[a('data-quitar')]; actualizar(); $('#puesto').focus(); }
    else if (a('data-tinte')) { var z = a('data-tinte'), n = a('data-nombre'); est.puesto[z].color = color(est.puesto[z].p, n); actualizar(); enfocar('[data-tinte="' + z + '"][data-nombre="' + CSS.escape(n) + '"]', b); }
    else if (a('data-familia') !== null) { est.familia = est.familia === a('data-familia') ? '' : a('data-familia'); est.tanda = 12; pintarCloset(); }
    else if (a('data-conjunto')) { var x = guardados[+a('data-conjunto')]; var de = (x.torso || x.capa || x.piernas).p.depto; if (de !== est.grupo) cambiarGrupo(de, true); ponerConjunto(x); verManiqui(); }
    else if (a('data-giro') && maniqui) maniqui.girar(+a('data-giro'));
    else if (b.id === 'acercar' && maniqui) { var c = maniqui.acercar(); b.setAttribute('aria-pressed', c); b.textContent = c ? 'Alejar' : 'Acercar'; }
    else if (b.id === 'percha-mas') { est.tanda += 12; pintarCloset(); }
    else if (b.id === 'desvestir') { est.puesto = {}; actualizar(); }
  });
  function enfocar(s, antes) { if (document.activeElement === antes || !document.body.contains(antes)) { var x = document.querySelector(s); if (x) x.focus({ preventScroll: true }); } }
  function verManiqui() { if (innerWidth > 900) return; var r = TALLER.getBoundingClientRect(); if (r.top < 40 || r.top > innerHeight * .4) { var y = scrollY + r.top - 74; if (window.lenis) window.lenis.scrollTo(y); else scrollTo({ top: y, behavior: T.reducido ? 'auto' : 'smooth' }); } }
  $('.probador').addEventListener('change', function (e) {
    if (e.target.name === 'grupo') cambiarGrupo(e.target.value); else if (e.target.name === 'zona') { est.zona = e.target.value; est.tanda = 12; est.familia = est.tipo = ''; pintarCloset(); enfocar('input[name="zona"]:checked', e.target); }
    else if (e.target.id === 'f-tipo') { est.tipo = e.target.value; est.tanda = 12; pintarCloset(); enfocar('#f-tipo', e.target); } else if (e.target.name === 'fajada') { est.fajada = e.target.checked; actualizar(); }
  });

  /* ---------- Arranque ---------- */
  var inicial = T.producto(params.get('p'));
  if (inicial && viste(inicial)) {
    cambiarGrupo(inicial.depto, true); poner(inicial, color(inicial, params.get('color')), true); var co = est.puesto[inicial.zona].color;
    if (inicial.zona !== 'entero') Sastre.combinaCon(inicial, co, 6).forEach(function (x) { if (!est.puesto[x.p.zona] && x.c.medidas && (x.p.zona !== 'capa' || inicial.zona === 'capa')) poner(x.p, x.c, true); });
    est.zona = inicial.zona === 'torso' ? 'capa' : 'torso';
  } else {
    var g = null; try { g = JSON.parse(sessionStorage.getItem('tortuga-probador')); } catch (e) {}
    cambiarGrupo(g && g.g || (GR[0] || {}).id || 'caballero', true);
    if (g && g.p) for (var z in g.p) { var pr = T.producto(g.p[z][0]); if (pr && viste(pr)) poner(pr, color(pr, g.p[z][1]), true); }
    if (!Object.keys(est.puesto).length) estrenar(); else est.fajada = g.f;
  }
  pestana(params.get('p') ? 'closet' : 'sastre'); pintarPuesto(); pintarCloset();
  respuesta({ texto: 'Buen día. Dígame para quién es y a dónde va, y le armo un conjunto con lo que hay en la tienda. Si ya tiene un traje o un pantalón, dígame de qué color es y le busco con qué llevarlo.', chips: Sastre.CHIPS });
  if (window.Maniqui && Maniqui.puede()) {
    aviso.textContent = 'Sacando el maniquí…'; aviso.hidden = false;
    Maniqui.crear(TALLER, { grupo: est.grupo }).then(function (m) { maniqui = m; m.grupo(est.grupo); actualizar(); if (!T.reducido) { m.poner(-.55); m.girar(.55); } })
      .catch(function () { plano(); });
  } else plano();
  // Sin 3D (equipo antiguo o sin conexión a la biblioteca): se muestran las fotos una sobre otra
  function plano() {
    aviso.hidden = true; $('.vitrina__botones').hidden = true; var c = document.createElement('div'); c.className = 'vitrina__plano'; TALLER.appendChild(c);
    maniqui = { grupo: function () {}, girar: function () {}, vestir: function (q) { c.innerHTML = ['capa', 'torso', 'entero', 'piernas'].filter(function (z) { return q[z]; }).map(function (z) { return '<img src="' + T.esc((q[z].color.vestir || q[z].color).frente) + '" alt="' + T.esc(q[z].p.nombre) + '">'; }).join(''); return Promise.resolve(true); } }; actualizar();
  }
};
