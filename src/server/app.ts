import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import { ETAPAS, MAQUINAS, TIPOS_SERVICO } from '../lib/pedidos/etapas';
import {
  ErroFluxo,
  avancar,
  itensDaEtapa,
  itensPendentes,
  marcarItem,
  ordenarPorPrazo,
  podeAvancar,
  validarNovoPedido,
} from '../lib/pedidos/fluxo';
import type { Pedido } from '../lib/pedidos/tipos';
import { NumeroDuplicado, type RepositorioPedidos } from './db';
import { criarRotaOrdemDoDia } from './ordem-do-dia';
import { producaoIniciadaEm } from '../lib/pedidos/fluxo';

/** Pedido com o checklist da etapa atual já resolvido, pronto para a tela. */
function comChecklist(p: Pedido) {
  const marcados = new Set(p.marcas[p.etapaAtual] ?? []);
  return {
    ...p,
    checklist: itensDaEtapa(p, p.etapaAtual).map((i) => ({ id: i.id, texto: i.texto, marcado: marcados.has(i.id) })),
    pendentes: p.concluido ? 0 : itensPendentes(p).length,
    podeAvancar: podeAvancar(p),
  };
}

export function criarApp(repo: RepositorioPedidos) {
  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', '..', 'public')));

  const buscar = (req: Request, res: Response): Pedido | null => {
    const p = repo.obter(Number(req.params.id));
    if (!p) res.status(404).json({ erro: 'Pedido não encontrado.' });
    return p;
  };

  app.get('/api/etapas', (_req, res) => {
    res.json({
      etapas: ETAPAS.map(({ numero, nome, quemFaz, regra, itens }) => ({
        numero,
        nome,
        quemFaz,
        regra,
        itens: itens.map(({ id, texto, aplicaSe }) => ({ id, texto, condicional: !!aplicaSe })),
      })),
      maquinas: MAQUINAS,
      tiposServico: TIPOS_SERVICO,
    });
  });

  app.get('/api/pedidos', (_req, res) => {
    res.json(ordenarPorPrazo(repo.listar()).map(comChecklist));
  });

  app.post('/api/pedidos', (req, res) => {
    const dados = validarNovoPedido(req.body);
    res.status(201).json(comChecklist(repo.criar(dados)));
  });

  app.get('/api/pedidos/:id', (req, res) => {
    const p = buscar(req, res);
    if (p) res.json(comChecklist(p));
  });

  app.patch('/api/pedidos/:id/maquina', (req, res) => {
    const p = buscar(req, res);
    if (!p) return;
    const maquina = req.body?.maquina || null;
    if (maquina !== null && !(MAQUINAS as readonly string[]).includes(maquina)) {
      throw new ErroFluxo(`Máquina inválida. Opções: ${MAQUINAS.join(', ')}.`);
    }
    res.json(comChecklist(repo.salvar({ ...p, maquina, atualizadoEm: new Date().toISOString() })));
  });

  app.post('/api/pedidos/:id/itens', (req, res) => {
    const p = buscar(req, res);
    if (!p) return;
    const { etapa, itemId, marcado } = req.body ?? {};
    if (typeof itemId !== 'string' || typeof marcado !== 'boolean') {
      throw new ErroFluxo('Informe itemId (texto) e marcado (verdadeiro ou falso).');
    }
    const atualizado = marcarItem(p, etapa === undefined ? p.etapaAtual : Number(etapa), itemId, marcado);
    res.json(comChecklist(repo.salvar(atualizado)));
  });

  app.post('/api/pedidos/:id/avancar', (req, res) => {
    const p = buscar(req, res);
    if (p) res.json(comChecklist(repo.salvar(avancar(p))));
  });

  // Folha A4 da Ordem do Dia, com os pedidos reais do banco.
  app.use(
    criarRotaOrdemDoDia({
      listarPedidos: () => repo.listar().map((p) => ({ ...p, producaoIniciadaEm: producaoIniciadaEm(p) })),
    }),
  );

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ErroFluxo) return res.status(422).json({ erro: err.message });
    if (err instanceof NumeroDuplicado) return res.status(409).json({ erro: err.message });
    if (err instanceof SyntaxError) return res.status(400).json({ erro: 'JSON inválido.' });
    console.error(err);
    res.status(500).json({ erro: 'Erro interno.' });
  });

  return app;
}
