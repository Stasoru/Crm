// Entrada para a Vercel (link de demonstração). O banco fica em /tmp,
// então os dados voltam ao exemplo quando a Vercel recicla a função.
import { criarApp } from '../src/server/app';
import { RepositorioPedidos } from '../src/server/db';
import { semearDemonstracao } from '../src/server/demo';

const repo = new RepositorioPedidos(process.env.DB_PATH ?? '/tmp/crm-demo.db');
semearDemonstracao(repo);

export default criarApp(repo);
