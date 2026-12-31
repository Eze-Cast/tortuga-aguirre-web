/* ==========================================================================
   Datos de la tienda. Aquí se cambia todo lo que falta por confirmar.
   Mientras un dato esté vacío (''), la página muestra "Pendiente"
   y desactiva el botón que lo usa.
   ========================================================================== */
window.TORTUGA = {
  nombre: 'La Tortuga Aguirre',
  fundacion: 1956,              // POR CONFIRMAR con el cliente

  whatsapp: '524775944906',     // con lada de país (52), sin espacios
  telefono: '477 292 8300',     // teléfono de la tienda, a 10 dígitos
  correo: 'gerardo.aguirre.canada@gmail.com',
  direccion: 'Calle Guillermo Prieto, San Juan de Dios, 37004 León, Gto.',   // de Google Maps (falta el número exterior)
  mapa: 'https://maps.google.com/maps?q=21.1158662,-101.6807942&z=17&hl=es&output=embed',
  comoLlegar: 'https://maps.app.goo.gl/oghEYaFJLvEMbn8c8',

  // Horario (cierre de lunes a sábado a las 8, a petición de la tienda). Cada día: [nombre, [[abre, cierra], [abre, cierra]]]. [] = cerrado.
  horario: [
    ['Lunes',     [['09:00', '14:00'], ['16:00', '20:00']]],
    ['Martes',    [['09:00', '14:00'], ['16:00', '20:00']]],
    ['Miércoles', [['09:00', '14:00'], ['16:00', '20:00']]],
    ['Jueves',    [['09:00', '14:00'], ['16:00', '20:00']]],
    ['Viernes',   [['09:00', '14:00'], ['16:00', '20:00']]],
    ['Sábado',    [['09:00', '14:00'], ['16:00', '20:00']]],
    ['Domingo',   [['09:30', '15:00']]]
  ],

  moneda: 'MXN'
};

/* Departamentos de la tienda (solo caballero, niño y accesorios). Los vacíos no se muestran. */
window.DEPARTAMENTOS = [
  { id: 'caballero', nombre: 'Caballero' },
  { id: 'nino', nombre: 'Niño', nota: '2 a 10 años' },
  { id: 'juvenil', nombre: 'Juvenil', nota: '8 a 16 años' },
  { id: 'bebe', nombre: 'Bebé', nota: '6 meses a 4 años' },
  { id: 'accesorios', nombre: 'Accesorios' },
  { id: 'calzado', nombre: 'Calzado' }
];
