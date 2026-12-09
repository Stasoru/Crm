import { describe, expect, it } from 'vitest';
import { ETAPAS } from '../src/lib/pedidos/etapas';
import {
  ErroFluxo,
  avancar,
  itensDaEtapa,
  itensPendentes,
  marcarItem,
  ordenarPorPrazo,
  podeAvancar,
  producaoIniciadaEm,
  validarNovoPedido,
} from '../src/lib/pedidos/fluxo';
import type { Pedido } from '../src/lib/pedidos/tipos';

function pedido(extra: Partial<Pedido> = {}): Pedido {
  return {
    id: 1,
    numero: '100',
    cliente: 'Cliente X',
    pvNumero: 'PV-1',
    quantidade: 50,
    prazo: '2026-12-20',
    tipoServico: 'gravacao',
    logoComVetor: true,
    maquina: null,
    descricao: '',
    prioridadeExtrema: false,
    etapaAtual: 1,
    concluido: false,
    marcas: {},
    etapasConcluidas: [],
    criadoEm: '2026-12-09T12:00:00.000Z',
    atualizadoEm: '2026-12-09T12:00:00.000Z',
    ...extra,
  };
}

/** Marca todos os itens da etapa atual. */
function completarEtapa(p: Pedido): Pedido {
  return itensDaEtapa(p, p.etapaAtual).reduce((acc, i) => marcarItem(acc, acc.etapaAtual, i.id, true), p);
}

describe('as 8 etapas', () => {
  it('são 8, numeradas de 1 a 8, na ordem do passo a passo', () => {
    expect(ETAPAS.map((e) => e.numero)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(ETAPAS.map((e) => e.nome)).toEqual([
      'Receber o card',
      'Pegar o material',
      'Conferir e contar',
      'Montar o gabarito',
      'Tirar parâmetro',
      'Prova piloto',
      'Aprovação',
      'Produção',
    ]);
  });

  it('cada etapa tem checklist e ids únicos', () => {
    for (const e of ETAPAS) {
      expect(e.itens.length).toBeGreaterThan(0);
      expect(new Set(e.itens.map((i) => i.id)).size).toBe(e.itens.length);
    }
  });
});

describe('checklist e avanço', () => {
  it('não avança com itens pendentes e diz quais faltam', () => {
    const p = marcarItem(pedido(), 1, 'cliente', true);
    expect(podeAvancar(p)).toBe(false);
    expect(() => avancar(p)).toThrow(ErroFluxo);
    expect(() => avancar(p)).toThrow(/Faltam itens da etapa 1/);
  });

  it('avança quando todos os itens estão marcados e registra a data', () => {
    const agora = new Date('2026-12-09T13:00:00Z');
    const p = avancar(completarEtapa(pedido()), agora);
    expect(p.etapaAtual).toBe(2);
    expect(p.etapasConcluidas).toEqual([{ etapa: 1, concluidaEm: agora.toISOString() }]);
  });

  it('desmarcar um item volta a bloquear', () => {
    const p = marcarItem(completarEtapa(pedido()), 1, 'pv', false);
    expect(itensPendentes(p).map((i) => i.id)).toEqual(['pv']);
    expect(podeAvancar(p)).toBe(false);
  });

  it('logo sem vetor exige o item de vetorização; com vetor, não', () => {
    expect(itensDaEtapa(pedido({ logoComVetor: true }), 1).map((i) => i.id)).not.toContain('vetorizar');
    const semVetor = pedido({ logoComVetor: false });
    expect(itensDaEtapa(semVetor, 1).map((i) => i.id)).toContain('vetorizar');
    const quase = ['cliente', 'pv', 'tipo-servico', 'logo'].reduce((acc, id) => marcarItem(acc, 1, id, true), semVetor);
    expect(podeAvancar(quase)).toBe(false);
    expect(podeAvancar(marcarItem(quase, 1, 'vetorizar', true))).toBe(true);
  });

  it('não aceita marcar item de vetorização em pedido com vetor', () => {
    expect(() => marcarItem(pedido(), 1, 'vetorizar', true)).toThrow(/não existe/);
  });

  it('só deixa marcar itens da etapa atual', () => {
    expect(() => marcarItem(pedido(), 2, 'pv-fisico', true)).toThrow(/etapa atual/);
  });

  it('etapa 7 (aprovação) avança com qualquer uma das opções', () => {
    const p = pedido({ etapaAtual: 7 });
    expect(podeAvancar(p)).toBe(false);
    expect(() => avancar(p)).toThrow(/Marque uma das opções/);
    expect(avancar(marcarItem(p, 7, 'igual-mockup', true)).etapaAtual).toBe(8);
    expect(avancar(marcarItem(p, 7, 'cliente-aprovou', true)).etapaAtual).toBe(8);
  });

  it('percorre as 8 etapas e conclui o pedido', () => {
    let p = pedido({ logoComVetor: false });
    for (let n = 1; n <= 8; n++) {
      expect(p.etapaAtual).toBe(n);
      p = avancar(completarEtapa(p));
    }
    expect(p.concluido).toBe(true);
    expect(p.etapaAtual).toBe(8);
    expect(p.etapasConcluidas.map((e) => e.etapa)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(() => avancar(p)).toThrow(/concluído/);
    expect(() => marcarItem(p, 8, 'produzir-total', false)).toThrow(/concluído/);
  });
});

describe('validarNovoPedido', () => {
  const valido = {
    numero: ' 123 ',
    cliente: 'ACME',
    pvNumero: 'PV-9',
    quantidade: 200,
    prazo: '2026-12-15',
    tipoServico: 'adesivagem',
    logoComVetor: false,
    maquina: 'DTF UV',
  };

  it('aceita e normaliza um pedido válido', () => {
    expect(validarNovoPedido(valido)).toEqual({
      ...valido,
      numero: '123',
      descricao: '',
      prioridadeExtrema: false,
    });
  });

  it('máquina é opcional', () => {
    expect(validarNovoPedido({ ...valido, maquina: '' }).maquina).toBeNull();
  });

  it('junta todos os erros numa mensagem em português', () => {
    try {
      validarNovoPedido({ quantidade: 0, prazo: '15/12/2026', tipoServico: 'bordado', maquina: 'Laser X' });
      expect.unreachable();
    } catch (e) {
      const msg = (e as Error).message;
      for (const trecho of ['Número do pedido', 'Cliente', 'Número do PV', 'Quantidade', 'Prazo', 'Tipo de serviço', 'vetor', 'Máquina inválida']) {
        expect(msg).toContain(trecho);
      }
    }
  });
});

describe('ordem e datas', () => {
  it('ordena por prioridade extrema, depois prazo, depois número', () => {
    const lista = [
      pedido({ numero: '10', prazo: '2026-12-20' }),
      pedido({ numero: '2', prazo: '2026-12-12' }),
      pedido({ numero: '9', prazo: '2026-12-30', prioridadeExtrema: true }),
      pedido({ numero: '1', prazo: '2026-12-12' }),
    ];
    expect(ordenarPorPrazo(lista).map((p) => p.numero)).toEqual(['9', '1', '2', '10']);
  });

  it('producaoIniciadaEm usa a data local de São Paulo', () => {
    expect(producaoIniciadaEm(pedido())).toBeNull();
    // 01:30 UTC do dia 10 ainda é dia 9 em São Paulo (UTC-3)
    const p = pedido({ etapasConcluidas: [{ etapa: 1, concluidaEm: '2026-12-10T01:30:00.000Z' }] });
    expect(producaoIniciadaEm(p)).toBe('2026-12-09');
  });
});
