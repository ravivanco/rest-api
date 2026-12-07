// Usar siempre pg_advisory_xact_lock(espacio, id) con dos enteros.
// Reservar un espacio distinto para cada tipo de bloqueo.
export const ADVISORY_LOCKS = {
  EJERCICIOS_DIARIOS: 4501,
  CONFIRM_CONSUMO_ADICIONAL: 5701,
} as const;
