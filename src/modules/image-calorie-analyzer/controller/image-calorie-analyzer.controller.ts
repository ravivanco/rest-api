import { NextFunction, Request, Response } from 'express';
import { ok } from '@utils/response';
import { AnalyzeImageDto } from '../dto/analyze-image.dto';
import { imageCalorieAnalyzerService } from '../service/image-calorie-analyzer.service';

const TAG = '[image-calorie-analyzer/controller]';
const log = {
  info:  (...args: unknown[]) => console.log(`ℹ️  ${TAG}`, ...args),
  warn:  (...args: unknown[]) => console.warn(`⚠️  ${TAG}`, ...args),
  error: (...args: unknown[]) => console.error(`❌ ${TAG}`, ...args),
};

export const imageCalorieAnalyzerController = {

  /**
   * POST /api/image-calorie-analyzer/analyze
   * Analiza una imagen y estima calorías con Google Vision + Gemini.
   */
  async analyze(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = req.body as AnalyzeImageDto;
      log.info('POST /analyze recibido', {
        tiene_base64: Boolean(payload.imagen_base64),
        tiene_url: Boolean(payload.imagen_url),
        descripcion_len: payload.descripcion_alimento?.trim().length || 0,
      });
      const result  = await imageCalorieAnalyzerService.analyze(payload);
      log.info('POST /analyze completado', {
        calorias_estimadas: result.calorias_estimadas,
        confianza_pct: result.confianza_pct,
        fuente_estimacion: result.fuente_estimacion,
      });
      ok(res, result, 'Imagen analizada correctamente');
    } catch (error) {
      log.error('POST /analyze falló', (error as Error).message);
      next(error);
    }
  },

};
