function agruparPor<T>(filas: T[], clave: (fila: T) => number): Map<number, T[]> {
  const grupos = new Map<number, T[]>();
  for (const fila of filas) {
    const id = clave(fila);
    const grupo = grupos.get(id);
    if (grupo) grupo.push(fila);
    else grupos.set(id, [fila]);
  }
  return grupos;
}

// Las filas llegan en el orden de las consultas del repositorio.
export function agruparPlan<
  S extends { id_semana: number },
  D extends { id_semana: number; id_dia_plan: number },
  M extends { id_dia_plan: number },
  E extends { id_dia_plan: number },
>(semanas: S[], dias: D[], menus: M[], ejercicios: E[]) {
  const diasPorSemana = agruparPor(dias, dia => dia.id_semana);
  const menusPorDia = agruparPor(menus, menu => menu.id_dia_plan);
  const ejerciciosPorDia = agruparPor(ejercicios, ejercicio => ejercicio.id_dia_plan);

  return semanas.map(semana => ({
    semana,
    dias: (diasPorSemana.get(semana.id_semana) ?? []).map(dia => ({
      dia,
      menus: menusPorDia.get(dia.id_dia_plan) ?? [],
      ejercicios: ejerciciosPorDia.get(dia.id_dia_plan) ?? [],
    })),
  }));
}

export function seleccionarEjerciciosDelDia<T extends { duracion_min: number }>(
  catalogo: T[],
  random = Math.random,
): T[] {
  const poolEjercicios = [...catalogo];
  for (let i = poolEjercicios.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [poolEjercicios[i], poolEjercicios[j]] = [poolEjercicios[j], poolEjercicios[i]];
  }

  let totalDuration = 0;
  const seleccionados: typeof poolEjercicios = [];

  for (const ex of poolEjercicios) {
    const dur = ex.duracion_min || 0;
    if (totalDuration + dur <= 60) {
      seleccionados.push(ex);
      totalDuration += dur;
    }
  }

  if (seleccionados.length === 0 && poolEjercicios.length > 0) {
    seleccionados.push(poolEjercicios[0]);
  }

  return seleccionados;
}
