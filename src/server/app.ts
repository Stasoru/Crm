import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import { ErroFluxo, ErroTrava, NaoEncontrado, criarServico } from '../lib/producao/servico';
import { NumeroDuplicado, type RepositorioPedidos } from './db';
import { criarRotaOrdemDoDia } from './ordem-do-dia';

export function criarApp(repo: RepositorioPedidos, relogio?: () => Date) {
  const app = express();
  const s = criarServico(repo, relogio);
  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', '..', 'public')));

  const id = (req: Request) => Number(req.params.id);

  app.get('/api/etapas', (_req, res) => { res.json(s.config()); });
  app.get('/api/pedidos', (_req, res) => { res.json(s.listar()); });
  app.post('/api/pedidos', (req, res) => { res.status(201).json(s.criar(req.body)); });
  app.get('/api/pedidos/:id', (req, res) => { res.json(s.obter(id(req))); });
  app.patch('/api/pedidos/:id/maquina', (req, res) => { res.json(s.definirMaquina(id(req), req.body?.maquina || null)); });
  app.post('/api/pedidos/:id/itens', (req, res) => {
    const { etapa, itemId, marcado } = req.body ?? {};
    res.json(s.marcar(id(req), etapa, itemId, marcado));
  });
  app.post('/api/pedidos/:id/avancar', (req, res) => { res.json(s.avancar(id(req))); });

  // Travas: abrir, avisar de novo, liberar; painel e trava do dia anterior.
  app.post('/api/pedidos/:id/travas', (req, res) => { res.status(201).json(s.travar(id(req), req.body ?? {})); });
  app.post('/api/travas/:id/avisos', (req, res) => { res.json(s.avisar(String(req.params.id), req.body?.pessoa)); });
  app.post('/api/travas/:id/liberar', (req, res) => { res.json(s.liberar(String(req.params.id), req.body ?? {})); });
  app.get('/api/travas', (_req, res) => { res.json(s.painel()); });
  app.post('/api/dia-anterior/liberar', (req, res) => { res.json(s.liberarDiaAnterior(req.body ?? {})); });

  // Folha A4 da Ordem do Dia, com os pedidos e travas reais do banco.
  app.use(criarRotaOrdemDoDia({ listarPedidos: () => s.pedidosDaOrdem(), renderizar: (data, gerente) => s.ordemDoDia(data, gerente), hoje: s.hoje }));

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ErroFluxo || err instanceof ErroTrava) return res.status(422).json({ erro: err.message });
    if (err instanceof NaoEncontrado) return res.status(404).json({ erro: err.message });
    if (err instanceof NumeroDuplicado) return res.status(409).json({ erro: err.message });
    if (err instanceof SyntaxError) return res.status(400).json({ erro: 'JSON inválido.' });
    console.error(err);
    res.status(500).json({ erro: 'Erro interno.' });
  });

  return app;
}
