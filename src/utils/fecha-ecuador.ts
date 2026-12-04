/**
 * Fecha "de hoy" del negocio: siempre en hora de Ecuador, nunca en UTC del servidor.
 * 'en-CA' formatea como YYYY-MM-DD.
 */
const formatoEcuador = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Guayaquil',
  year:     'numeric',
  month:    '2-digit',
  day:      '2-digit',
});

export const hoyEcuador = (ahora: Date = new Date()): string => formatoEcuador.format(ahora);

/** Ecuador no tiene horario de verano: restar 24 h siempre da el día anterior. */
export const ayerEcuador = (ahora: Date = new Date()): string =>
  hoyEcuador(new Date(ahora.getTime() - 24 * 60 * 60 * 1000));
