import { DatabaseSync } from 'node:sqlite';
import type { NovoPedido, Pedido } from '../lib/pedidos/tipos';

interface LinhaPedido {
  id: number;
  numero: string;
  cliente: string;
  pv_numero: string;
  quantidade: number;
  prazo: string;
  tipo_servico: string;
  logo_com_vetor: number;
  maquina: string | null;
  descricao: string;
  prioridade_extrema: number;
  etapa_atual: number;
  concluido: number;
  marcas: string;
  etapas_concluidas: string;
  criado_em: string;
  atualizado_em: string;
}

function paraPedido(l: LinhaPedido): Pedido {
  return {
    id: l.id,
    numero: l.numero,
    cliente: l.cliente,
    pvNumero: l.pv_numero,
    quantidade: l.quantidade,
    prazo: l.prazo,
    tipoServico: l.tipo_servico as Pedido['tipoServico'],
    logoComVetor: l.logo_com_vetor === 1,
    maquina: l.maquina,
    descricao: l.descricao,
    prioridadeExtrema: l.prioridade_extrema === 1,
    etapaAtual: l.etapa_atual,
    concluido: l.concluido === 1,
    marcas: JSON.parse(l.marcas),
    etapasConcluidas: JSON.parse(l.etapas_concluidas),
    criadoEm: l.criado_em,
    atualizadoEm: l.atualizado_em,
  };
}

export class NumeroDuplicado extends Error {}

/** Acesso aos pedidos no SQLite. Use ':memory:' nos testes. */
export class RepositorioPedidos {
  private db: DatabaseSync;

  constructor(caminho: string) {
    this.db = new DatabaseSync(caminho);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS pedidos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        numero TEXT NOT NULL UNIQUE,
        cliente TEXT NOT NULL,
        pv_numero TEXT NOT NULL,
        quantidade INTEGER NOT NULL,
        prazo TEXT NOT NULL,
        tipo_servico TEXT NOT NULL CHECK (tipo_servico IN ('gravacao', 'adesivagem')),
        logo_com_vetor INTEGER NOT NULL,
        maquina TEXT,
        descricao TEXT NOT NULL DEFAULT '',
        prioridade_extrema INTEGER NOT NULL DEFAULT 0,
        etapa_atual INTEGER NOT NULL DEFAULT 1 CHECK (etapa_atual BETWEEN 1 AND 8),
        concluido INTEGER NOT NULL DEFAULT 0,
        marcas TEXT NOT NULL DEFAULT '{}',
        etapas_concluidas TEXT NOT NULL DEFAULT '[]',
        criado_em TEXT NOT NULL,
        atualizado_em TEXT NOT NULL
      );
    `);
  }

  criar(dados: NovoPedido, agora = new Date()): Pedido {
    const iso = agora.toISOString();
    try {
      const r = this.db
        .prepare(
          `INSERT INTO pedidos (numero, cliente, pv_numero, quantidade, prazo, tipo_servico, logo_com_vetor,
             maquina, descricao, prioridade_extrema, criado_em, atualizado_em)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          dados.numero,
          dados.cliente,
          dados.pvNumero,
          dados.quantidade,
          dados.prazo,
          dados.tipoServico,
          dados.logoComVetor ? 1 : 0,
          dados.maquina ?? null,
          dados.descricao ?? '',
          dados.prioridadeExtrema ? 1 : 0,
          iso,
          iso,
        );
      return this.obter(Number(r.lastInsertRowid))!;
    } catch (e) {
      if (e instanceof Error && /UNIQUE/.test(e.message)) {
        throw new NumeroDuplicado(`Já existe um pedido com o número ${dados.numero}.`);
      }
      throw e;
    }
  }

  obter(id: number): Pedido | null {
    const l = this.db.prepare('SELECT * FROM pedidos WHERE id = ?').get(id) as LinhaPedido | undefined;
    return l ? paraPedido(l) : null;
  }

  listar(): Pedido[] {
    const linhas = this.db.prepare('SELECT * FROM pedidos ORDER BY id').all() as unknown as LinhaPedido[];
    return linhas.map(paraPedido);
  }

  /** Grava o estado do fluxo (etapa, marcas, conclusão) e a máquina. */
  salvar(p: Pedido): Pedido {
    this.db
      .prepare(
        `UPDATE pedidos SET maquina = ?, etapa_atual = ?, concluido = ?, marcas = ?, etapas_concluidas = ?,
           atualizado_em = ? WHERE id = ?`,
      )
      .run(
        p.maquina,
        p.etapaAtual,
        p.concluido ? 1 : 0,
        JSON.stringify(p.marcas),
        JSON.stringify(p.etapasConcluidas),
        p.atualizadoEm,
        p.id,
      );
    return this.obter(p.id)!;
  }

  fechar(): void {
    this.db.close();
  }
}
