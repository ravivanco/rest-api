/** Normaliza una fecha de calendario en texto o un Date en UTC. */
export const formatDate = (val: unknown): string => {
  if (!val) return '';
  if (val instanceof Date) return val.toISOString().split('T')[0];
  return String(val).split('T')[0];
};
