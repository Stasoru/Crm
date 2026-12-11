import { Router } from 'express';
import {
  dataValida,
  hojeEmSaoPaulo,
  montarOrdemDoDia,
  renderizarOrdemDoDia,
  type PedidoOrdem,
} from '../lib/ordem-do-dia/index.ts';

export interface DepsOrdemDoDia {
  /** Pedidos do app já no formato da Ordem do Dia (com trava e producaoIniciadaEm). */
  listarPedidos: (data: string) => PedidoOrdem[] | Promise<PedidoOrdem[]>;
  /** Opcional: monta a folha por conta própria (o app usa para registrar a Ordem emitida). */
  renderizar?: (data: string, gerente: string | null) => string | Promise<string>;
  /** Para testes: "hoje" fixo. */
  hoje?: () => string;
}

/**
 * GET /ordem-do-dia?data=YYYY-MM-DD&gerente=Nome
 * Devolve a folha A4 pronta para imprimir. Sem data, usa hoje (São Paulo).
 */
export function criarRotaOrdemDoDia(deps: DepsOrdemDoDia): Router {
  const rota = Router();
  rota.get('/ordem-do-dia', async (req, res) => {
    const dataParam = typeof req.query.data === 'string' ? req.query.data : '';
    if (dataParam && !dataValida(dataParam)) {
      res.status(400).type('text/plain; charset=utf-8').send('Data inválida. Use o formato AAAA-MM-DD.');
      return;
    }
    const data = dataParam || (deps.hoje ?? hojeEmSaoPaulo)();
    const gerente = typeof req.query.gerente === 'string' ? req.query.gerente : null;
    if (deps.renderizar) {
      res.type('html').send(await deps.renderizar(data, gerente));
      return;
    }
    const pedidos = await deps.listarPedidos(data);
    const ordem = montarOrdemDoDia(pedidos, { data, gerenteDoDia: gerente });
    res.type('html').send(renderizarOrdemDoDia(ordem));
  });
  return rota;
}
