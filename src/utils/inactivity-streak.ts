export function calculateInactivityStreak(
  rows: ReadonlyArray<{ fecha: string; registros: number }>,
  evaluationDate: string,
): { days: number; startDate: string } {
  let days = 0;
  let startDate = evaluationDate;

  for (const row of rows) {
    if (row.registros > 0) break;
    days++;
    startDate = row.fecha;
  }

  return { days, startDate };
}
