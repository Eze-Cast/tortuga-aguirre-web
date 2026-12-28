/* Contacto: formulario (envía por WhatsApp o correo cuando estén configurados) y mapa */
window.iniciarPagina = function () {
  'use strict';
  var T = window.Tienda, C = window.TORTUGA;
  var mapa = document.getElementById('mapa');
  mapa.innerHTML = C.mapa
    ? '<iframe src="' + T.esc(C.mapa) + '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Mapa de la tienda"></iframe>'
    : '<div class="foto-pendiente"><img src="assets/favicon.svg" alt=""><b>Mapa pendiente</b><span>Se agrega en cuanto tengamos la ubicación</span></div>';

  var form = document.getElementById('formulario');
  var aviso = document.getElementById('form-aviso');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var nombre = form.nombre.value.trim(), mensaje = form.mensaje.value.trim(), tel = form.telefono.value.trim();
    aviso.hidden = false;
    if (!nombre || !mensaje) { aviso.textContent = 'Escriba su nombre y su mensaje para poder enviarlo.'; (nombre ? form.mensaje : form.nombre).focus(); return; }
    var texto = 'Hola, soy ' + nombre + (tel ? ' (tel. ' + tel + ')' : '') + '.\n' + mensaje;
    var wa = T.linkWhatsApp(texto);
    if (wa) { window.open(wa, '_blank', 'noopener'); aviso.textContent = 'Abrimos WhatsApp con su mensaje listo para enviar.'; return; }
    if (C.correo) { location.href = 'mailto:' + C.correo + '?subject=' + encodeURIComponent('Mensaje desde la página web') + '&body=' + encodeURIComponent(texto); aviso.textContent = 'Abrimos su correo con el mensaje listo para enviar.'; return; }
    aviso.textContent = 'El formulario quedará activo en cuanto la tienda confirme su WhatsApp o correo.';
  });
};
