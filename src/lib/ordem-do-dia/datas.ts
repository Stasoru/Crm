const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

const RE_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

export function dataValida(data: string): boolean {
  const m = RE_DATA.exec(data);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

/** "2026-11-25" -> "quarta, 25/11/2026" */
export function dataPorExtenso(data: string): string {
  const [a, m, d] = data.split('-').map(Number);
  const dia = DIAS[new Date(Date.UTC(a, m - 1, d)).getUTCDay()];
  return `${dia}, ${diaMesAno(data)}`;
}

/** "2026-11-25" -> "25/11/2026" */
export function diaMesAno(data: string): string {
  const [a, m, d] = data.split('-');
  return `${d}/${m}/${a}`;
}

/** "2026-11-25" -> "25/11" */
export function diaMes(data: string): string {
  const [, m, d] = data.split('-');
  return `${d}/${m}`;
}

/** Data de hoje no fuso de São Paulo, "YYYY-MM-DD". */
export function hojeEmSaoPaulo(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(agora);
}
