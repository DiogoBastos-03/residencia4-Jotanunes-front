import { MAX_EXEMPLOS, type RegrasScore } from '@/entities/tipoDocumento';
import { ApiError, mensagemDoErro } from '@/shared/api';
import { strings } from '@/shared/strings';

export const MB = 1024 * 1024;

/** 5242880 → "5 MB"; 1572864 → "1,5 MB". */
export function formatarTamanho(bytes: number): string {
  const mb = bytes / MB;
  return `${mb.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} MB`;
}

/** "1,5" ou "1.5" → bytes (inteiro), ou null se inválido. */
export function mbParaBytes(texto: string): number | null {
  const n = Number(texto.replace(',', '.'));
  if (texto.trim() === '' || !Number.isFinite(n)) return null;
  return Math.round(n * MB);
}

/** 19 → "0,19"; 100 → "1,00". Centésimos evitam 0,1 + 0,2 virar 0,30000000000000004. */
export function formatarScore(centavos: number): string {
  const negativo = centavos < 0;
  const abs = Math.abs(Math.trunc(centavos));
  return `${negativo ? '-' : ''}${Math.trunc(abs / 100)},${String(abs % 100).padStart(2, '0')}`;
}

/** "0,19" ou "0.2" → centésimos, ou null se tiver mais de duas casas. */
export function centavosDeScore(texto: string): number | null {
  const m = /^(\d{1,3})(?:[,.](\d{1,2}))?$/.exec(texto.trim());
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
}

export type FaixaForm = { statusId: number; min: string; max: string };

const LARGURA_FAIXA = 20;

/** Passo de 0,20 por status. A borda fica só na faixa seguinte (0,19 depois 0,20). A última termina em 1,00. */
export function gerarFaixas(statuses: readonly { id: number }[]): FaixaForm[] {
  const ultima = statuses.length - 1;
  return statuses.map((s, i) => ({
    statusId: s.id,
    min: formatarScore(i * LARGURA_FAIXA),
    max: formatarScore(i === ultima ? 100 : (i + 1) * LARGURA_FAIXA - 1),
  }));
}

/** Bytes de um arquivo escolhido: "200 KB" abaixo de 1 MB, senão o mesmo formato do tamanho máximo. */
export function formatarBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes.toLocaleString('pt-BR')} B`;
  if (bytes < MB) return `${(bytes / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} KB`;
  return formatarTamanho(bytes);
}

export type CampoTipo = 'nome' | 'descricao' | 'tamanho' | 'validade' | 'formatos' | 'exemplos' | 'faixas';
export type ErrosTipo = Partial<Record<CampoTipo, string>>;

const CAMPO_DO_CODIGO: Readonly<Record<string, CampoTipo>> = {
  DOCUMENT_DEFINITION_NAME_ALREADY_EXISTS: 'nome',
  INVALID_DOCUMENT_DEFINITION_NAME: 'nome',
  INVALID_DOCUMENT_DEFINITION_DESCRIPTION: 'descricao',
  INVALID_MAX_SIZE: 'tamanho',
  INVALID_VALIDITY_DAYS: 'validade',
  INVALID_EXPIRATION_INPUT: 'validade',
  EXPIRATION_POLICY_REQUIRED: 'validade',
  FORMATS_REQUIRED: 'formatos',
  DOCUMENT_FORMAT_NOT_FOUND: 'formatos',
  EXAMPLES_REQUIRED: 'exemplos',
  TOO_MANY_EXAMPLES: 'exemplos',
  EMPTY_EXAMPLE: 'exemplos',
  EXAMPLE_TOO_LARGE: 'exemplos',
  EXAMPLE_FORMAT_NOT_ACCEPTED: 'exemplos',
  DUPLICATED_EXAMPLE: 'exemplos',
  EXAMPLE_NOT_FOUND: 'exemplos',
  INVALID_SCORE_RANGE: 'faixas',
  SCORE_GOALS_MUST_COVER_ALL_STATUSES: 'faixas',
  SCORE_RANGES_MUST_COVER_0_TO_1: 'faixas',
  SCORE_STATUSES_NOT_CONFIGURED: 'faixas',
  OVERLAPPING_SCORE_RANGES: 'faixas',
  DUPLICATED_SCORE_STATUS: 'faixas',
};

const CAMPO_DA_API: Readonly<Record<string, CampoTipo>> = {
  name: 'nome',
  description: 'descricao',
  maxSizeBytes: 'tamanho',
  expiresInDays: 'validade',
  neverExpires: 'validade',
  acceptedFormatIds: 'formatos',
  examples: 'exemplos',
  scoreGoals: 'faixas',
};

const MENSAGEM: Readonly<Record<CampoTipo, string>> = {
  nome: strings.errosApi.porCampo.nome,
  descricao: strings.errosApi.porCampo.descricao,
  tamanho: strings.errosApi.porCampo.tamanho,
  validade: strings.errosApi.porCampo.validade,
  formatos: strings.errosApi.porCampo.formatos,
  exemplos: strings.errosApi.porCampo.exemplos,
  faixas: strings.errosApi.porCampo.faixas,
};

const codigos = strings.errosApi.porCodigo;

/** Extensão sem ponto, em minúsculas. "MODELO.PDF" → "pdf". */
function extensao(nome: string): string {
  const ponto = nome.lastIndexOf('.');
  return ponto <= 0 ? '' : nome.slice(ponto + 1).toLowerCase();
}

/** Validação local dos exemplos antes do POST (duplicata por conteúdo continua sendo conferida pelo SHA-256 na API). */
/** `mantidos`: exemplos já gravados que continuam (na edição). O total, com os novos, fica entre 1 e 10. */
export function erroExemplos(arquivos: readonly File[], tiposAceitos: readonly string[], tamanhoMax: number | null, mantidos = 0): string | undefined {
  const total = arquivos.length + mantidos;
  if (total === 0) return codigos.EXAMPLES_REQUIRED;
  if (total > MAX_EXEMPLOS) return codigos.TOO_MANY_EXAMPLES;
  const tipos = new Set(tiposAceitos.map((t) => t.toLowerCase()));
  const vistos = new Set<string>();
  for (const arquivo of arquivos) {
    if (arquivo.size <= 0) return codigos.EMPTY_EXAMPLE;
    if (tamanhoMax !== null && arquivo.size > tamanhoMax) return codigos.EXAMPLE_TOO_LARGE;
    if (!tipos.has(extensao(arquivo.name))) return codigos.EXAMPLE_FORMAT_NOT_ACCEPTED;
    const chave = `${arquivo.name}\0${arquivo.size}\0${arquivo.lastModified}`;
    if (vistos.has(chave)) return codigos.DUPLICATED_EXAMPLE;
    vistos.add(chave);
  }
  return undefined;
}

/**
 * Todos os status, uma vez, sem cruzar e cobrindo de min a max com o passo da rota.
 * Faixa em branco usa a mensagem de campo; o resto usa o código do back.
 */
export function erroFaixas(faixas: readonly FaixaForm[], regras: RegrasScore | undefined): string | undefined {
  if (!regras || regras.statuses.length === 0) return codigos.SCORE_STATUSES_NOT_CONFIGURED;
  if (faixas.some((f) => f.min.trim() === '' || f.max.trim() === '')) return strings.errosApi.porCampo.faixas;
  const ids = faixas.map((f) => f.statusId);
  if (new Set(ids).size !== ids.length) return codigos.DUPLICATED_SCORE_STATUS;
  const esperados = regras.statuses.map((s) => s.id);
  if (ids.length !== esperados.length || esperados.some((id) => !ids.includes(id))) return codigos.SCORE_GOALS_MUST_COVER_ALL_STATUSES;

  const minLimite = Math.round(regras.min * 100);
  const maxLimite = Math.round(regras.max * 100);
  const passo = Math.round(regras.passo * 100);
  const ordenadas = [...faixas].sort((a, b) => a.statusId - b.statusId);
  const intervalos: { min: number; max: number }[] = [];
  for (const faixa of ordenadas) {
    const min = centavosDeScore(faixa.min);
    const max = centavosDeScore(faixa.max);
    if (min === null || max === null || min < minLimite || max > maxLimite || min > max) return codigos.INVALID_SCORE_RANGE;
    intervalos.push({ min, max });
  }
  const primeira = intervalos[0];
  const ultima = intervalos[intervalos.length - 1];
  if (!primeira || !ultima) return codigos.SCORE_RANGES_MUST_COVER_0_TO_1;
  for (let i = 1; i < intervalos.length; i++) {
    const anterior = intervalos[i - 1];
    const atual = intervalos[i];
    if (!anterior || !atual) return codigos.SCORE_RANGES_MUST_COVER_0_TO_1;
    if (atual.min <= anterior.max) return codigos.OVERLAPPING_SCORE_RANGES;
  }
  const cobre = primeira.min === minLimite && ultima.max === maxLimite && intervalos.every((atual, i) => i === 0 || atual.min === (intervalos[i - 1]?.max ?? 0) + passo);
  if (!cobre) return codigos.SCORE_RANGES_MUST_COVER_0_TO_1;
  return undefined;
}

/** Centésimos validados de volta para 0–1, na ordem de id. */
export function faixasNumericas(faixas: readonly FaixaForm[]): { statusId: number; min: number; max: number }[] {
  return [...faixas]
    .sort((a, b) => a.statusId - b.statusId)
    .map((f) => ({ statusId: f.statusId, min: (centavosDeScore(f.min) ?? 0) / 100, max: (centavosDeScore(f.max) ?? 0) / 100 }));
}

export function errosDaApiTipo(e: unknown): { campos: ErrosTipo; topo: string | null } {
  if (!(e instanceof ApiError)) return { campos: {}, topo: mensagemDoErro(e) };
  const campo = e.code ? CAMPO_DO_CODIGO[e.code] : undefined;
  if (campo) return { campos: { [campo]: e.mensagem }, topo: null };
  if (e.code === 'VALIDATION_ERROR') {
    const campos: ErrosTipo = {};
    let fora = false;
    for (const c of e.camposComErro) {
      const nosso = CAMPO_DA_API[c];
      if (nosso) campos[nosso] = MENSAGEM[nosso];
      else fora = true;
    }
    return { campos, topo: fora || Object.keys(campos).length === 0 ? e.mensagem : null };
  }
  return { campos: {}, topo: e.mensagem };
}
