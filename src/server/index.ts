import { criarApp } from './app';
import { RepositorioPedidos } from './db';
import { semearDemonstracao } from './demo';

const porta = Number(process.env.PORT ?? 3000);
const banco = process.env.DB_PATH ?? 'crm.db';

const repo = new RepositorioPedidos(banco);
if (process.env.DEMO === '1') semearDemonstracao(repo);
criarApp(repo).listen(porta, () => {
  console.log(`CRM de produção rodando em http://localhost:${porta} (banco: ${banco})`);
});
