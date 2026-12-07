import { momentoDeUtc } from '../lib/datasApi';
import type { DefinicaoDocumento, DefinicaoDocumentoDetalhe, FormatoArquivo, RegrasScore } from './model';
import type { DocumentDefinitionDetail, DocumentDefinitionListItem, DocumentFormat, ScoreRules, UpdateDocumentDefinitionRequest } from './schema';

export function formatoDaApi(dto: DocumentFormat): FormatoArquivo {
  return { id: dto.documentFormatId, nome: dto.name, icone: dto.icon, tipo: dto.type };
}

export function regrasScoreDaApi(dto: ScoreRules): RegrasScore {
  return {
    min: dto.min,
    max: dto.max,
    passo: dto.step,
    statuses: dto.statuses.map((s) => ({ id: s.scoreStatusId, nome: s.name })),
  };
}

export function definicaoDaApi(dto: DocumentDefinitionListItem): DefinicaoDocumento {
  return {
    id: dto.documentDefinitionId,
    nome: dto.name,
    descricao: dto.description,
    tamanhoMaxBytes: dto.maxSizeBytes,
    reaproveitavel: dto.canReuse,
    validadeDias: dto.expiresInDays,
    formatoIds: dto.acceptedFormatIds,
  };
}

export function definicaoDetalheDaApi(dto: DocumentDefinitionDetail): DefinicaoDocumentoDetalhe {
  return {
    ...definicaoDaApi(dto),
    criadoEm: momentoDeUtc(dto.createdAt),
    atualizadoEm: momentoDeUtc(dto.updatedAt),
    exemplos: dto.examples.map((e) => ({ id: e.documentDefinitionExampleId, hash: e.hash ?? null, previewUrl: e.previewUrl ?? null })),
  };
}

export type DadosDefinicao = Omit<DefinicaoDocumento, 'id'>;

/** Uma faixa já validada. min e max são frações de 0 a 1 (0,19 → 0.19). */
export type FaixaScore = { statusId: number; min: number; max: number };

/** O que o POST multipart exige além dos campos editáveis. */
export type DadosCriacaoDefinicao = DadosDefinicao & { exemplos: readonly File[]; faixas: readonly FaixaScore[] };

/** Número com duas casas, montado pelos centésimos para o JSON não ganhar erro de binário. */
function jsonScore(valor: number): string {
  const centavos = Math.round(valor * 100);
  const abs = Math.abs(centavos);
  return `${centavos < 0 ? '-' : ''}${Math.trunc(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/** multipart: exemplos repetidos em `examples` e faixas num JSON em `scoreGoals`. */
export function novaDefinicaoParaForm(d: DadosCriacaoDefinicao): FormData {
  const form = new FormData();
  form.set('name', d.nome.trim());
  form.set('description', d.descricao.trim());
  form.set('maxSizeBytes', String(d.tamanhoMaxBytes));
  form.set('canReuse', d.reaproveitavel ? 'true' : 'false');
  if (d.validadeDias !== null) form.set('expiresInDays', String(d.validadeDias));
  for (const id of d.formatoIds) form.append('acceptedFormatIds', String(id));
  for (const arquivo of d.exemplos) form.append('examples', arquivo, arquivo.name);
  const faixas = [...d.faixas].sort((a, b) => a.statusId - b.statusId);
  form.set(
    'scoreGoals',
    `[${faixas.map((f) => `{"scoreStatusId":${f.statusId},"minScore":${jsonScore(f.min)},"maxScore":${jsonScore(f.max)}}`).join(',')}]`,
  );
  return form;
}

/** Só o que mudou. Validade: dias → expiresInDays; "não vence" → neverExpires (nunca os dois). */
export function edicaoDefinicaoParaApi(atual: DefinicaoDocumento, d: DadosDefinicao): UpdateDocumentDefinitionRequest {
  const corpo: UpdateDocumentDefinitionRequest = {};
  if (d.nome.trim() !== atual.nome) corpo.name = d.nome.trim();
  if (d.descricao.trim() !== atual.descricao) corpo.description = d.descricao.trim();
  if (d.tamanhoMaxBytes !== atual.tamanhoMaxBytes) corpo.maxSizeBytes = d.tamanhoMaxBytes;
  if (d.reaproveitavel !== atual.reaproveitavel) corpo.canReuse = d.reaproveitavel;
  if (d.validadeDias !== atual.validadeDias) {
    if (d.validadeDias === null) corpo.neverExpires = true;
    else corpo.expiresInDays = d.validadeDias;
  }
  const mesmos = d.formatoIds.length === atual.formatoIds.length && d.formatoIds.every((f) => atual.formatoIds.includes(f));
  if (!mesmos) corpo.acceptedFormatIds = d.formatoIds;
  return corpo;
}
