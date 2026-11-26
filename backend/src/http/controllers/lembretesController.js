/**
 * [CONTROLLER] /api/lembretes: prévia e envio manual do lembrete semanal de horas.
 */

import { avisosService } from "../../services/avisosService.js";
import { env } from "../../config/env.js";
import { ErroHttp } from "../../utils/ErroHttp.js";

export const lembretesController = {
  async previa(request, response) {
    response.json(await avisosService.previaLembrete());
  },
  async enviar(request, response) {
    if (!env.emailAvisos)
      throw new ErroHttp(409, "Os avisos por e-mail estão desligados (EMAIL_AVISOS=false).");
    response.json(await avisosService.enviarLembretes());
  },
};
