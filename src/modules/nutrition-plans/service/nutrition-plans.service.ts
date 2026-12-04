import { hoyEcuador } from '@utils/fecha-ecuador';
import { nutritionPlansRepository } from '../repository/nutrition-plans.repository';
import { patientProfileRepository } from '../../patient-profile/repository/patient-profile.repository';
import { clinicalEvaluationsRepository } from '../../clinical-evaluations/repository/clinical-evaluations.repository';
import {
  CreatePlanDto,
  ActivatePlanDto,
  CreateWeekDto,
  CreateMenuDto,
  CreateDailyExerciseDto,
} from '../dto/nutrition-plans.dto';
import {
  NotFoundError,
  BusinessRuleError,
  ForbiddenError,
} from '@errors/AppError';
import { ensureDailyExercisesExist, limitExercisesTo60Minutes } from '@utils/exercise-limiter';
import { formatDate } from '@utils/date-validator';

/** 
 * Días válidos para los planes nutricionales.
 * Solo días laborales — coincide con el CHECK constraint en dias_plan.
 * Corrección aplicada: eliminado sabado y domingo (BD v2.0)
 */
const DIAS_VALIDOS = [
  'lunes',
  'martes',
  'miercoles',
  'jueves',
  'viernes',
] as const;

type DiaValido = typeof DIAS_VALIDOS[number];

const esDiaValido = (dia: string): dia is DiaValido => {
  return (DIAS_VALIDOS as readonly string[]).includes(dia);
};

export const nutritionPlansService = {

  /**
   * Crea un nuevo plan nutricional para un paciente.
   * El plan inicia en estado 'pendiente' y modulo_habilitado = false.
   * Se vincula a una evaluación clínica existente.
   */
  async createPlan(
    nutricionistaId: number,
    perfilId:        number,
    data:            CreatePlanDto,
  ) {
    // Verificar que el perfil del paciente existe
    const perfil = await patientProfileRepository.findByPerfilId(perfilId);
    if (!perfil) throw new NotFoundError('Perfil del paciente');

    // Verificar que la evaluación existe y pertenece al paciente
    const evaluacion = await clinicalEvaluationsRepository.findById(data.id_evaluacion);
    if (!evaluacion) throw new NotFoundError('Evaluación clínica');

    if (evaluacion.id_perfil !== perfilId) {
      throw new BusinessRuleError(
        'La evaluación clínica no corresponde a este paciente'
      );
    }

    // Crear el plan
    const plan = await nutritionPlansRepository.create({
      id_perfil:        perfilId,
      id_evaluacion:    data.id_evaluacion,
      id_nutricionista: nutricionistaId,
      notas:            data.notas,
    });

    return plan;
  },


  /**
   * Obtiene todos los planes de un paciente.
   */
  async getPatientPlans(perfilId: number) {
    const perfil = await patientProfileRepository.findByPerfilId(perfilId);
    if (!perfil) throw new NotFoundError('Paciente');

    return nutritionPlansRepository.findByPatient(perfilId);
  },


  /**
   * Obtiene el detalle de un plan.
   */
  async getPlanById(planId: number) {
    const plan = await nutritionPlansRepository.findById(planId);
    if (!plan) throw new NotFoundError('Plan nutricional');
    return plan;
  },


  /**
   * Activa un plan.
   * Regla RN-07: Solo puede activarse si está en estado 'pendiente'.
   * Al activar: estado → activo, modulo_habilitado → true.
   */
  async activatePlan(planId: number, data: ActivatePlanDto) {
    const plan = await nutritionPlansRepository.findById(planId);
    if (!plan) throw new NotFoundError('Plan nutricional');

    if (plan.estado !== 'pendiente') {
      throw new BusinessRuleError(
        `No se puede activar un plan en estado '${plan.estado}'. Solo los planes pendientes pueden activarse.`
      );
    }

    // Verificar que la fecha de fin sea posterior a la de inicio (si se envía)
    if (data.fecha_fin && data.fecha_fin < data.fecha_inicio) {
      throw new BusinessRuleError(
        'La fecha de fin no puede ser anterior a la fecha de inicio'
      );
    }

    return nutritionPlansRepository.activate(planId, data.fecha_inicio, data.fecha_fin ?? null);
  },


  /**
   * Suspende un plan activo.
   * Regla RN-07: Solo puede suspenderse si está 'activo'.
   */
  async suspendPlan(planId: number) {
    const plan = await nutritionPlansRepository.findById(planId);
    if (!plan) throw new NotFoundError('Plan nutricional');

    if (plan.estado !== 'activo') {
      throw new BusinessRuleError(
        `No se puede suspender un plan en estado '${plan.estado}'. Solo los planes activos pueden suspenderse.`
      );
    }

    return nutritionPlansRepository.suspend(planId);
  },


  /**
   * Reactiva un plan suspendido.
   * Regla RN-07: Solo puede reactivarse si está 'suspendido'.
   */
  async reactivatePlan(planId: number) {
    const plan = await nutritionPlansRepository.findById(planId);
    if (!plan) throw new NotFoundError('Plan nutricional');

    if (plan.estado !== 'suspendido') {
      throw new BusinessRuleError(
        `No se puede reactivar un plan en estado '${plan.estado}'. Solo los planes suspendidos pueden reactivarse.`
      );
    }

    return nutritionPlansRepository.reactivate(planId);
  },


  /**
   * Bloquea el módulo Mi Plan sin cambiar el estado.
   * El paciente no podrá ver su plan en la app móvil.
   */
  async lockModule(planId: number) {
    const plan = await nutritionPlansRepository.findById(planId);
    if (!plan) throw new NotFoundError('Plan nutricional');

    if (plan.estado === 'finalizado') {
      throw new BusinessRuleError('No se puede bloquear un plan finalizado');
    }

    return nutritionPlansRepository.lockModule(planId);
  },


  /**
   * Desbloquea el módulo Mi Plan.
   */
  async unlockModule(planId: number) {
    const plan = await nutritionPlansRepository.findById(planId);
    if (!plan) throw new NotFoundError('Plan nutricional');

    if (plan.estado !== 'activo') {
      throw new BusinessRuleError(
        'Solo se puede desbloquear el módulo de un plan activo'
      );
    }

    return nutritionPlansRepository.unlockModule(planId);
  },


  /**
   * Obtiene el plan activo completo del paciente para la app móvil.
   * Incluye semanas, días, menús y ejercicios.
   * Solo retorna el plan si está activo y el módulo habilitado.
   */
  async getActivePlan(perfilId: number) {
    const resultado = await nutritionPlansRepository.findActivePlanComplete(perfilId);

    if (!resultado) {
      return {
        tiene_plan_activo: false,
        mensaje: 'No tienes un plan nutricional activo en este momento.',
        plan: null,
      };
    }

    // Normalizar todas las fechas en resultado
    resultado.semanas.forEach(s => {
      s.semana.fecha_inicio_semana = formatDate(s.semana.fecha_inicio_semana);
      s.semana.fecha_fin_semana = formatDate(s.semana.fecha_fin_semana);
      s.dias.forEach(d => {
        d.dia.fecha = formatDate(d.dia.fecha);
      });
    });

    // Calcular semana actual del plan
    const hoy = hoyEcuador();
    const semanaActual = resultado.semanas.find(s =>
      s.semana.fecha_inicio_semana <= hoy && s.semana.fecha_fin_semana >= hoy
    );

    // Agregar campo 'es_hoy' a cada día y auto-poblar/limitar ejercicios para la app móvil
    const semanasConHoy = await Promise.all(
      resultado.semanas.map(async s => {
        const diasMapped = await Promise.all(
          s.dias.map(async d => {
            const diaConHoy = {
              ...d.dia,
              es_hoy:           d.dia.fecha === hoy,
              puede_registrar:  d.dia.fecha === hoy,
            };

            // Asegurar que existan ejercicios programados de forma variada y guardados
            const rawExercises = await ensureDailyExercisesExist(perfilId, d.dia.id_dia_plan);

            // Limitar a 60 minutos (por si acaso y para calcular totalDuration)
            const { limited: limitedExercises, totalDuration } = limitExercisesTo60Minutes(rawExercises);

            const mappedExercises = limitedExercises.map(e => ({
              id_ejercicio:         e.id_ejercicio,
              id_ejercicio_diario:  e.id_ejercicio_diario,
              nombre:               e.nombre_ejercicio,
              nombre_ejercicio:     e.nombre_ejercicio,
              descripcion:          e.descripcion_ejercicio || '',
              duracion_min:         e.duracion_min,
              series:               '',
              bloques:              '',
              distancia:            '',
              repeticiones:         '',
              intensidad:           e.intensidad,
              puede_registrar:      true,
            }));

            return {
              ...d,
              ejercicios:         mappedExercises,
              exercises:          mappedExercises,
              total_duration_min: totalDuration,
              // Formato anidado para compatibilidad
              dia: diaConHoy,
              // Formato plano esparcido para compatibilidad
              ...diaConHoy,
              menus: d.menus.map(m => ({
                ...m,
                idPlato:            m.id_plato,
                dishId:             m.id_plato,
                dish_id:            m.id_plato,
                menuTrackingId:     m.id_menu_diario,
              })),
            };
          })
        );

        return {
          ...s,
          es_semana_actual: s.semana.id_semana === semanaActual?.semana.id_semana,
          dias: diasMapped,
        };
      })
    );

    return {
      tiene_plan_activo:  true,
      plan:               resultado.plan,
      semana_actual:      semanaActual?.semana ?? null,
      semanas:            semanasConHoy,
    };
  },


  /**
   * Crea una semana dentro del plan.
   */
  async createWeek(planId: number, data: CreateWeekDto) {
    const plan = await nutritionPlansRepository.findById(planId);
    if (!plan) throw new NotFoundError('Plan nutricional');

    if (plan.estado === 'finalizado') {
      throw new BusinessRuleError('No se pueden agregar semanas a un plan finalizado');
    }

    // Verificar que la fecha de fin sea posterior a inicio
    if (data.fecha_fin_semana < data.fecha_inicio_semana) {
      throw new BusinessRuleError(
        'La fecha de fin de la semana no puede ser anterior a la fecha de inicio'
      );
    }

    return nutritionPlansRepository.createWeek({
      id_plan:             planId,
      numero:              data.numero,
      fecha_inicio_semana: data.fecha_inicio_semana,
      fecha_fin_semana:    data.fecha_fin_semana,
    });
  },


  /**
   * Lista las semanas de un plan.
   */
  async getWeeksByPlan(planId: number) {
    const plan = await nutritionPlansRepository.findById(planId);
    if (!plan) throw new NotFoundError('Plan nutricional');

    const rows = await nutritionPlansRepository.findWeeksWithMenusByPlan(planId);

    if (rows.length === 0) {
      return [];
    }

    const semanasMap = new Map<number, {
      id_semana: number;
      numero: number;
      fecha_inicio_semana: string;
      fecha_fin_semana: string;
      dias: Map<number, {
        id_dia_plan: number;
        dia_semana: string;
        fecha: string;
        menus: Array<{
          id_menu_diario: number;
          menuTrackingId?: number;
          id_tiempo_comida: number;
          tiempo_comida: string;
          id_plato: number;
          idPlato?: number;
          dishId?: number;
          dish_id?: number;
          nombre_plato: string;
          calorias_aportadas: number;
        }>;
      }>;
    }>();

    for (const row of rows) {
      if (!semanasMap.has(row.id_semana)) {
        semanasMap.set(row.id_semana, {
          id_semana: row.id_semana,
          numero: row.numero,
          fecha_inicio_semana: row.fecha_inicio_semana,
          fecha_fin_semana: row.fecha_fin_semana,
          dias: new Map(),
        });
      }

      const semana = semanasMap.get(row.id_semana)!;

      if (row.id_dia_plan && !semana.dias.has(row.id_dia_plan)) {
        semana.dias.set(row.id_dia_plan, {
          id_dia_plan: row.id_dia_plan,
          dia_semana: row.dia_semana ?? '',
          fecha: row.fecha ?? '',
          menus: [],
        });
      }

      if (row.id_menu_diario && row.id_dia_plan) {
        const dia = semana.dias.get(row.id_dia_plan);
        if (dia) {
          dia.menus.push({
            id_menu_diario: row.id_menu_diario,
            menuTrackingId: row.id_menu_diario,
            id_tiempo_comida: row.id_tiempo_comida ?? 0,
            tiempo_comida: row.tiempo_comida ?? '',
            id_plato: row.id_plato ?? 0,
            idPlato: row.id_plato ?? 0,
            dishId: row.id_plato ?? 0,
            dish_id: row.id_plato ?? 0,
            nombre_plato: row.nombre_plato ?? '',
            calorias_aportadas: row.calorias_aportadas ?? 0,
          });
        }
      }
    }

    return Array.from(semanasMap.values()).map(semana => ({
      ...semana,
      dias: Array.from(semana.dias.values()),
    }));
  },


  /**
   * Asigna un menú a un día específico de una semana.
   * Si el día no existe, lo crea automáticamente.
   */
  async createMenu(
    weekId:     number,
    diaSemana:  string,
    fecha:      string,
    data:       CreateMenuDto,
  ) {
    // Verificar que la semana existe
    const semana = await nutritionPlansRepository.findWeekById(weekId);
    if (!semana) throw new NotFoundError('Semana del plan');

    const diaNormalizado = diaSemana.toLowerCase();

    // Validar día de la semana
    if (!esDiaValido(diaNormalizado)) {
      throw new BusinessRuleError(
        `Día inválido: '${diaSemana}'. Valores válidos: ${DIAS_VALIDOS.join(', ')}`
      );
    }

    // Obtener o crear el día del plan
    const dia = await nutritionPlansRepository.findOrCreateDay(
      weekId,
      diaNormalizado,
      fecha,
    );

    // Asignar el menú al día y tiempo de comida
    const menu = await nutritionPlansRepository.createMenu({
      id_dia_plan:        dia.id_dia_plan,
      id_tiempo_comida:   data.id_tiempo_comida,
      id_plato:           data.id_plato,
      calorias_aportadas: data.calorias_aportadas,
    });

    // Retornar el menú con el día creado/encontrado
    return { dia, menu };
  },


  /**
   * Asigna un ejercicio a un día específico de una semana.
   */
  async createDailyExercise(
    weekId:    number,
    diaSemana: string,
    fecha:     string,
    data:      CreateDailyExerciseDto,
  ) {
    const semana = await nutritionPlansRepository.findWeekById(weekId);
    if (!semana) throw new NotFoundError('Semana del plan');

    const diaNormalizado = diaSemana.toLowerCase();

    if (!esDiaValido(diaNormalizado)) {
      throw new BusinessRuleError(
        `Día inválido: '${diaSemana}'. Valores válidos: ${DIAS_VALIDOS.join(', ')}`
      );
    }

    const dia = await nutritionPlansRepository.findOrCreateDay(
      weekId,
      diaNormalizado,
      fecha,
    );

    const ejercicio = await nutritionPlansRepository.createDailyExercise({
      id_dia_plan:  dia.id_dia_plan,
      id_ejercicio: data.id_ejercicio,
    });

    return { dia, ejercicio };
  },


  /**
   * Elimina un ejercicio de un día del plan.
   */
  async removeDailyExercise(weekId: number, diaSemana: string, ejercicioDiarioId: number) {
    const semana = await nutritionPlansRepository.findWeekById(weekId);
    if (!semana) throw new NotFoundError('Semana del plan');

    const dias = await nutritionPlansRepository.findDaysByWeek(weekId);
    const dia  = dias.find(d => d.dia_semana === diaSemana.toLowerCase());
    if (!dia)  throw new NotFoundError('Día del plan');

    await nutritionPlansRepository.removeDailyExercise(dia.id_dia_plan, ejercicioDiarioId);
  },

};