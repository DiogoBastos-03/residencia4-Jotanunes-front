import { http as rest, HttpResponse, type HttpResponseResolver } from 'msw';
import { CODIGOS_CONTRATO, PAGE_SIZE_MAX, PREFIXO, type CodigoContrato } from '@/shared/api';
import { cnpjValido, telefoneValido } from '@/shared/lib';
import { env } from '@/shared/config/env';
import { db, documentosDoEnvio, exigenciasDaObra, guidDe, HOJE_MOCK, painelPorObra, submissoesDaEmpresa, versaoDeDocumentoExiste, versoesDoDocumento, type DefinicaoMock, type DocumentoListaMock, type EmpresaMock, type EnvioMock, type FaixaMock, type SituacaoObraMock, type SubmissaoWorkflowMock, type VersaoMock } from './dados';
import { montarZip } from './zip';

/**
 * Handlers do MSW para TODAS as rotas do contrato da API interna (inclusive /health),
 * com as mesmas regras de validação e os mesmos erros. Quais entradas disparam quais
 * erros está em ./README.md.
 */

const API = `${env.apiUrl}${PREFIXO}`;
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ehGuid = (v: unknown): v is string => typeof v === 'string' && GUID.test(v);

// ——— Respostas de erro, nos formatos da seção 2.1 ———

const STATUS_DO_CODIGO: Readonly<Record<CodigoContrato, number>> = {
  ENTERPRISE_NOT_FOUND: 404,
  DOCUMENT_NOT_FOUND: 404,
  REQUIREMENT_NOT_FOUND: 404,
  CNPJ_ALREADY_REGISTERED: 409,
  DOCUMENT_PURGED: 410,
  INVALID_CNPJ: 422,
  INVALID_PHONE: 422,
  INVALID_EMAIL: 422,
  INVALID_ENTERPRISE_NAME: 422,
  ENTERPRISE_TYPE_REQUIRED: 422,
  INVALID_ENTERPRISE_TYPE: 422,
  INVALID_PAGE: 422,
  INVALID_PAGE_SIZE: 422,
  INVALID_CURSOR: 422,
  EMPTY_BATCH: 422,
  BATCH_TOO_LARGE: 422,
  REQUIREMENT_NOT_POSTPONABLE: 422,
  REQUIREMENT_ALREADY_POSTPONED: 422,
  POSTPONEMENT_DEADLINE_IN_PAST: 422,
  REQUIREMENT_NOT_POSTPONED: 422,
  CONSTRUCTION_NOT_FOUND: 404,
  ENTERPRISE_ALREADY_IN_CONSTRUCTION: 409,
  ENTERPRISE_INACTIVE: 422,
  ENTERPRISE_NOT_IN_CONSTRUCTION: 404,
  INVALID_LIMIT_EXPIRES_DAYS: 422,
  ENTERPRISE_ALREADY_FOLLOWS_WORKFLOW: 409,
  ENTERPRISE_TYPE_MISMATCH: 422,
  WORKFLOW_VERSION_NOT_IN_CONSTRUCTION: 422,
  WORKFLOW_VERSION_NOT_FOUND: 404,
  WORKFLOW_SUBMISSION_NOT_FOUND: 404,
  DOCUMENT_SUBMISSION_NOT_FOUND: 404,
  DOCUMENT_SUBMISSION_VERSION_NOT_FOUND: 404,
  DOCUMENT_VERSION_NOT_CURRENT: 422,
  INVALID_STATUS_FOR_APPROVAL: 422,
  INVALID_STATUS_FOR_REJECTION: 422,
  INVALID_STATUS_FOR_REVISION_REQUEST: 422,
  REJECTION_OPTION_REQUIRED: 422,
  REJECTION_OPTION_NOT_FOUND: 422,
  REJECTION_OPTION_INACTIVE: 422,
  DECISION_CONCURRENT_UPDATE: 409,
  DUPLICATED_WORKFLOW: 422,
  DUPLICATED_WORKFLOW_VERSION: 422,
  INVALID_WORKFLOW_VERSION_ASSIGNMENT: 422,
  WORKFLOW_NOT_FOUND: 404,
  WORKFLOW_WITHOUT_VERSION: 500,
  INVALID_WORKFLOW_TYPE: 422,
  INVALID_WORKFLOW_NAME: 422,
  REQUIREMENTS_REQUIRED: 422,
  INVALID_DOCUMENT_REQUIREMENT: 422,
  DUPLICATED_REQUIREMENT: 422,
  INVALID_DISPLAY_ORDER: 422,
  WORKFLOW_ALREADY_IN_CONSTRUCTION: 409,
  CONSTRUCTION_ALREADY_HAS_WORKFLOW_FOR_TYPE: 409,
  DOCUMENT_DEFINITION_NOT_FOUND: 404,
  DOCUMENT_DEFINITION_NAME_ALREADY_EXISTS: 409,
  INVALID_DOCUMENT_DEFINITION_NAME: 422,
  INVALID_DOCUMENT_DEFINITION_DESCRIPTION: 422,
  INVALID_MAX_SIZE: 422,
  EXPIRATION_POLICY_REQUIRED: 422,
  FORMATS_REQUIRED: 422,
  DOCUMENT_FORMAT_NOT_FOUND: 404,
  INVALID_VALIDITY_DAYS: 422,
  INVALID_EXPIRATION_INPUT: 422,
  EXAMPLES_REQUIRED: 422,
  TOO_MANY_EXAMPLES: 422,
  EMPTY_EXAMPLE: 422,
  EXAMPLE_TOO_LARGE: 422,
  EXAMPLE_FORMAT_NOT_ACCEPTED: 422,
  DUPLICATED_EXAMPLE: 422,
  INVALID_SCORE_RANGE: 422,
  SCORE_GOALS_MUST_COVER_ALL_STATUSES: 422,
  SCORE_RANGES_MUST_COVER_0_TO_1: 422,
  SCORE_STATUSES_NOT_CONFIGURED: 422,
  OVERLAPPING_SCORE_RANGES: 422,
  DUPLICATED_SCORE_STATUS: 422,
  STORAGE_UNAVAILABLE: 503,
  INTERNAL_ERROR: 500,
};

/** Title em português, como o back manda (pode mudar; o front decide pelo `code`). */
const TITULO: Readonly<Record<CodigoContrato, string>> = {
  ENTERPRISE_NOT_FOUND: 'Empresa não encontrada.',
  DOCUMENT_NOT_FOUND: 'Documento não encontrado.',
  REQUIREMENT_NOT_FOUND: 'Exigência não encontrada.',
  CNPJ_ALREADY_REGISTERED: 'CNPJ já cadastrado.',
  DOCUMENT_PURGED: 'O arquivo do documento foi expurgado.',
  INVALID_CNPJ: 'CNPJ inválido.',
  INVALID_PHONE: 'Telefone inválido.',
  INVALID_EMAIL: 'E-mail inválido.',
  INVALID_ENTERPRISE_NAME: 'Nome da empresa inválido.',
  ENTERPRISE_TYPE_REQUIRED: 'Informe ao menos um tipo de empresa.',
  INVALID_ENTERPRISE_TYPE: 'Tipo de empresa inválido.',
  INVALID_PAGE: 'Página inválida.',
  INVALID_PAGE_SIZE: 'Tamanho de página inválido.',
  INVALID_CURSOR: 'Cursor inválido.',
  EMPTY_BATCH: 'Nenhum documento informado.',
  BATCH_TOO_LARGE: 'Limite de documentos por lote excedido.',
  REQUIREMENT_NOT_POSTPONABLE: 'A exigência não está pendente nem vencida.',
  REQUIREMENT_ALREADY_POSTPONED: 'A exigência já possui postergação ativa.',
  POSTPONEMENT_DEADLINE_IN_PAST: 'O prazo precisa ser posterior a hoje.',
  REQUIREMENT_NOT_POSTPONED: 'A exigência não possui postergação ativa.',
  CONSTRUCTION_NOT_FOUND: 'Obra não encontrada.',
  ENTERPRISE_ALREADY_IN_CONSTRUCTION: 'Esta empresa já está nesta obra.',
  ENTERPRISE_INACTIVE: 'Empresa inativa.',
  ENTERPRISE_NOT_IN_CONSTRUCTION: 'Esta empresa não está nesta obra.',
  INVALID_LIMIT_EXPIRES_DAYS: 'Prazo de entrega deve estar entre 1 e 9999 dias.',
  ENTERPRISE_ALREADY_FOLLOWS_WORKFLOW: 'A empresa já segue este workflow.',
  ENTERPRISE_TYPE_MISMATCH: 'A empresa não é do tipo deste workflow.',
  WORKFLOW_VERSION_NOT_IN_CONSTRUCTION: 'A versão de workflow não faz parte desta obra.',
  WORKFLOW_VERSION_NOT_FOUND: 'Versão de workflow não encontrada.',
  WORKFLOW_SUBMISSION_NOT_FOUND: 'Envio não encontrado.',
  DOCUMENT_SUBMISSION_NOT_FOUND: 'Documento não encontrado.',
  DOCUMENT_SUBMISSION_VERSION_NOT_FOUND: 'Versão do documento não encontrada.',
  DOCUMENT_VERSION_NOT_CURRENT: 'Esta versão foi substituída por um envio mais recente.',
  INVALID_STATUS_FOR_APPROVAL: 'Só é possível aprovar documentos pendentes.',
  INVALID_STATUS_FOR_REJECTION: 'Só é possível reprovar documentos pendentes.',
  INVALID_STATUS_FOR_REVISION_REQUEST: 'Só é possível solicitar revisão de documentos pendentes.',
  REJECTION_OPTION_REQUIRED: 'Escolha uma opção de reprovação.',
  REJECTION_OPTION_NOT_FOUND: 'Opção de reprovação não encontrada.',
  REJECTION_OPTION_INACTIVE: 'Esta opção de reprovação está desativada.',
  DECISION_CONCURRENT_UPDATE: 'O documento foi alterado por outra decisão. Atualize a fila e tente de novo.',
  DUPLICATED_WORKFLOW: 'A lista não pode ter duas versões do mesmo workflow.',
  DUPLICATED_WORKFLOW_VERSION: 'A mesma versão de workflow não pode aparecer duas vezes na lista.',
  INVALID_WORKFLOW_VERSION_ASSIGNMENT: 'Item da lista inválido.',
  WORKFLOW_NOT_FOUND: 'Workflow não encontrado.',
  WORKFLOW_WITHOUT_VERSION: 'Workflow sem versão cadastrada.',
  INVALID_WORKFLOW_TYPE: 'Tipo de workflow inválido.',
  INVALID_WORKFLOW_NAME: 'Nome do workflow inválido.',
  REQUIREMENTS_REQUIRED: 'A lista deve ter ao menos um documento.',
  INVALID_DOCUMENT_REQUIREMENT: 'Documento da lista inválido.',
  DUPLICATED_REQUIREMENT: 'O mesmo documento não pode aparecer duas vezes na lista.',
  INVALID_DISPLAY_ORDER: 'Dois documentos não podem ter a mesma ordem de exibição.',
  WORKFLOW_ALREADY_IN_CONSTRUCTION: 'Esta obra já usa este workflow.',
  CONSTRUCTION_ALREADY_HAS_WORKFLOW_FOR_TYPE: 'Esta obra já usa um workflow deste tipo.',
  DOCUMENT_DEFINITION_NOT_FOUND: 'Tipo de documento não encontrado.',
  DOCUMENT_DEFINITION_NAME_ALREADY_EXISTS: 'Já existe um tipo de documento com este nome.',
  INVALID_DOCUMENT_DEFINITION_NAME: 'Nome do tipo de documento inválido.',
  INVALID_DOCUMENT_DEFINITION_DESCRIPTION: 'Descrição do tipo de documento inválida.',
  INVALID_MAX_SIZE: 'Tamanho máximo deve estar entre 1 byte e 20MB.',
  EXPIRATION_POLICY_REQUIRED: 'Política de validade é obrigatória.',
  FORMATS_REQUIRED: 'Informe ao menos um formato de documento válido.',
  DOCUMENT_FORMAT_NOT_FOUND: 'Formato de documento não encontrado.',
  INVALID_VALIDITY_DAYS: 'Prazo de validade deve estar entre 1 e 9999 dias.',
  INVALID_EXPIRATION_INPUT: 'Informe um prazo de validade ou que o documento não expira, não os dois.',
  EXAMPLES_REQUIRED: 'Envie ao menos um documento de exemplo.',
  TOO_MANY_EXAMPLES: 'Envie no máximo 10 documentos de exemplo.',
  EMPTY_EXAMPLE: 'O documento de exemplo está vazio.',
  EXAMPLE_TOO_LARGE: 'O documento de exemplo passa do tamanho máximo do tipo de documento.',
  EXAMPLE_FORMAT_NOT_ACCEPTED: 'O documento de exemplo não está em um dos formatos aceitos.',
  DUPLICATED_EXAMPLE: 'O mesmo arquivo não pode ser enviado duas vezes como exemplo.',
  INVALID_SCORE_RANGE: 'A faixa de score deve ficar entre 0 e 1, com até duas casas decimais e mínimo menor ou igual ao máximo.',
  SCORE_GOALS_MUST_COVER_ALL_STATUSES: 'Informe exatamente uma faixa de score para cada status ativo.',
  SCORE_RANGES_MUST_COVER_0_TO_1: 'As faixas de score devem seguir a ordem dos status, começar em 0, terminar em 1 e não ter buraco nem sobreposição.',
  SCORE_STATUSES_NOT_CONFIGURED: 'Nenhum status de score ativo cadastrado.',
  OVERLAPPING_SCORE_RANGES: 'As faixas de score não podem se cruzar, inclusive quando o fim de uma é igual ao início da próxima.',
  DUPLICATED_SCORE_STATUS: 'Cada status de score só pode aparecer uma vez.',
  STORAGE_UNAVAILABLE: 'Storage indisponível: tente enviar os documentos de exemplo de novo.',
  INTERNAL_ERROR: 'Erro interno no servidor.',
};

let traco = 0;
const traceId = () => `00-${String(++traco).padStart(32, '0')}-${'0'.repeat(16)}-01`;

function problema(code: CodigoContrato): HttpResponse<string> {
  const status = STATUS_DO_CODIGO[code];
  return new HttpResponse(
    JSON.stringify({ type: `https://tools.ietf.org/html/rfc9110#section-15.5`, title: TITULO[code], status, code, traceId: traceId() }),
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );
}

/** 400 do ASP.NET: sem `code`, title em inglês, `errors` por campo. */
function validacao(errors: Record<string, string[]>): HttpResponse<string> {
  return new HttpResponse(
    JSON.stringify({
      type: 'https://tools.ietf.org/html/rfc9110#section-15.5.1',
      title: 'One or more validation errors occurred.',
      status: 400,
      errors,
      traceId: traceId(),
    }),
    { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
  );
}

/** GUID inválido na URL: 404 sem corpo (a rota exige GUID). */
const naoEncontradoSemCorpo = () => new HttpResponse(null, { status: 404 });

/** Cenário forçado pela /_api (cabeçalho X-Mock-Code, só no mock). */
function forcado(request: Request): HttpResponse<string> | null {
  const code = request.headers.get('X-Mock-Code');
  const valido = CODIGOS_CONTRATO.find((c) => c === code);
  return valido ? problema(valido) : null;
}

type Corpo = { ok: true; valor: unknown } | { ok: false; resposta: HttpResponse<string> };

async function lerCorpo(request: Request): Promise<Corpo> {
  const texto = await request.text();
  try {
    return { ok: true, valor: texto ? JSON.parse(texto) : undefined };
  } catch {
    return { ok: false, resposta: validacao({ $: ['The JSON value could not be parsed.'] }) };
  }
}

function objeto(v: unknown): Record<string, unknown> | null {
  return typeof v === 'object' && v !== null && !Array.isArray(v) ? Object.fromEntries(Object.entries(v)) : null;
}

// ——— Paginação (seção 2.2) ———

type Paginacao = { ok: true; page: number; pageSize: number } | { ok: false; resposta: HttpResponse<string> };

function paginacao(url: URL): Paginacao {
  const ler = (nome: 'page' | 'pageSize', padrao: number) => {
    const bruto = url.searchParams.get(nome);
    if (bruto === null || bruto === '') return { valor: padrao, erro: null };
    return /^-?\d+$/.test(bruto) ? { valor: Number(bruto), erro: null } : { valor: padrao, erro: `The value '${bruto}' is not valid.` };
  };
  const page = ler('page', 1);
  const pageSize = ler('pageSize', 20);
  const erros: Record<string, string[]> = {};
  if (page.erro) erros.page = [page.erro];
  if (pageSize.erro) erros.pageSize = [pageSize.erro];
  if (Object.keys(erros).length) return { ok: false, resposta: validacao(erros) };
  if (page.valor < 1) return { ok: false, resposta: problema('INVALID_PAGE') };
  if (pageSize.valor < 1 || pageSize.valor > PAGE_SIZE_MAX) return { ok: false, resposta: problema('INVALID_PAGE_SIZE') };
  return { ok: true, page: page.valor, pageSize: pageSize.valor };
}

function paginar<T>(itens: readonly T[], page: number, pageSize: number) {
  return { items: itens.slice((page - 1) * pageSize, page * pageSize), totalCount: itens.length, page, pageSize };
}

/** `constructionId` opcional nas listagens. GUID inválido é 400, como o model binding do back. */
function idObraDaQuery(url: URL): { ok: true; id: string | null } | { ok: false; resposta: HttpResponse<string> } {
  const id = url.searchParams.get('constructionId');
  if (id === null) return { ok: true, id: null };
  if (!ehGuid(id)) return { ok: false, resposta: validacao({ constructionId: [`The value '${id}' is not valid.`] }) };
  return { ok: true, id };
}

const porNome = (a: string, b: string) => a.localeCompare(b, 'pt-BR');

// ——— Validações de empresa (atributos → 400; domínio → 422) ———

const TIPOS = ['Material', 'Servico'] as const;
const emailAtributo = (v: string) => /^[^@]+@[^@]+$/.test(v); // [EmailAddress] do .NET: só exige um @ no meio
const emailDominio = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim());

function lerTipos(valor: unknown, erros: Record<string, string[]>): Array<(typeof TIPOS)[number]> | null {
  if (!Array.isArray(valor)) {
    erros.EnterpriseTypes = ['The EnterpriseTypes field is required.'];
    return null;
  }
  const tipos: Array<(typeof TIPOS)[number]> = [];
  valor.forEach((v: unknown, i) => {
    const t = TIPOS.find((x) => x === v);
    if (t) tipos.push(t);
    else erros[`$.enterpriseTypes[${i}]`] = ['The JSON value could not be converted to EnterpriseType.'];
  });
  if (valor.length === 0) erros.EnterpriseTypes = ["The field EnterpriseTypes must be a type with a minimum length of '1'."];
  return tipos;
}

function validarNome(v: unknown, erros: Record<string, string[]>, obrigatorio: boolean) {
  if (v === undefined || v === null) {
    if (obrigatorio) erros.EnterpriseName = ['The EnterpriseName field is required.'];
    return;
  }
  if (typeof v !== 'string' || v.length < 2 || v.length > 255) erros.EnterpriseName = ['The field EnterpriseName must be a string with a minimum length of 2 and a maximum length of 255.'];
}

function validarEmail(v: unknown, erros: Record<string, string[]>, obrigatorio: boolean) {
  if (v === undefined || v === null) {
    if (obrigatorio) erros.Email = ['The Email field is required.'];
    return;
  }
  if (typeof v !== 'string' || !emailAtributo(v)) erros.Email = ['The Email field is not a valid e-mail address.'];
}

const empresaPorId = (id: string) => db.empresas.find((e) => e.enterpriseId === id);
const agoraUtc = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const soDigitos = (v: string) => v.replace(/\D/g, '');

// ——— Handlers ———

type Params = Record<string, string | readonly string[]>;
type Resolver = HttpResponseResolver<Params>;

/** Envolve o handler: aplica o cenário forçado antes de tudo. */
const comCenario =
  (fn: Resolver): Resolver =>
  (info) =>
    forcado(info.request) ?? fn(info);

const param = (params: Params, nome: string) => {
  const v = params[nome];
  return typeof v === 'string' ? v : '';
};


// ——— Módulo workflow (listas de exigências, tipos de documento, formatos) ———
// Mesmas regras e ordem de verificação do código do back (use cases e entidades de src/modules/workflow).

const WF = `${API}/workflow`;
const MAX_TAMANHO = 20 * 1024 * 1024;
const ehInteiro = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
/** [Required] do ASP.NET: string ausente, vazia ou só com espaços é recusada. */
const textoPreenchido = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

const versaoAtual = (workFlowId: number): VersaoMock | undefined =>
  db.versoes.filter((v) => v.workFlowId === workFlowId).sort((a, b) => b.version - a.version)[0];

/** Versões em uso na obra: a maior de cada workflow (ListCurrentByConstructionAsync). */
function usosAtuais(obraId: string): VersaoMock[] {
  const daObra = db.usos.filter((u) => u.constructionId === obraId).flatMap((u) => db.versoes.filter((v) => v.workFlowVersionId === u.workFlowVersionId));
  return daObra.filter((v) => !daObra.some((o) => o.workFlowId === v.workFlowId && o.version > v.version));
}

/** Workflows que a empresa já segue (o acompanhamento não guarda a obra). */
function workflowsSeguidos(empresaId: string): Set<number> {
  const ids = new Set<number>();
  for (const s of db.seguidos) {
    if (s.enterpriseId !== empresaId) continue;
    const wf = db.versoes.find((v) => v.workFlowVersionId === s.workFlowVersionId)?.workFlowId;
    if (wf !== undefined) ids.add(wf);
  }
  return ids;
}

/**
 * Ao sair da obra, encerra o acompanhamento dos workflows que nenhuma outra obra dela usa
 * (CloseEnterpriseConstructionAsync). Chamar com o vínculo ainda presente.
 */
function encerrarSeguidosDaObra(empresaId: string, obraId: string) {
  const outras = db.vinculos.filter((v) => v.enterpriseId === empresaId && v.constructionId !== obraId).map((v) => v.constructionId);
  const emOutra = new Set(outras.flatMap((id) => usosAtuais(id).map((v) => v.workFlowId)));
  const parar = new Set(usosAtuais(obraId).map((v) => v.workFlowId).filter((id) => !emOutra.has(id)));
  db.seguidos = db.seguidos.filter((s) => {
    if (s.enterpriseId !== empresaId) return true;
    const wf = db.versoes.find((v) => v.workFlowVersionId === s.workFlowVersionId)?.workFlowId;
    return wf === undefined || !parar.has(wf);
  });
}

/** 400 dos itens de workflowVersions. Item nulo não entra aqui: o serviço recusa com 422. */
function validarWorkflowVersions(v: unknown, erros: Record<string, string[]>) {
  if (v === undefined || v === null) return;
  if (!Array.isArray(v)) {
    erros['$.workflowVersions'] = ['The JSON value could not be converted to System.Collections.Generic.List`1[Api.Modules.Construction.Presentation.Dto.EnterpriseWorkflowVersionRequest].'];
    return;
  }
  v.forEach((item, i) => {
    if (item === null) return;
    const o = objeto(item);
    if (!o) {
      erros[`$.workflowVersions[${i}]`] = ['The JSON value could not be converted to Api.Modules.Construction.Presentation.Dto.EnterpriseWorkflowVersionRequest.'];
      return;
    }
    if (o.workflowVersionId === undefined || o.workflowVersionId === null) erros[`WorkflowVersions[${i}].WorkflowVersionId`] = ['A versão do workflow é obrigatória.'];
    else if (!ehGuid(o.workflowVersionId)) erros[`$.workflowVersions[${i}].workflowVersionId`] = ['The JSON value could not be converted to System.Nullable`1[System.Guid].'];
    if (o.limitExpiresDays === undefined || o.limitExpiresDays === null) erros[`WorkflowVersions[${i}].LimitExpiresDays`] = ['O prazo de entrega é obrigatório.'];
    else if (!ehInteiro(o.limitExpiresDays)) erros[`$.workflowVersions[${i}].limitExpiresDays`] = ['The JSON value could not be converted to System.Nullable`1[System.Int32].'];
    else if (o.limitExpiresDays < 1 || o.limitExpiresDays > 9999) erros[`WorkflowVersions[${i}].LimitExpiresDays`] = ['O prazo de entrega deve estar entre 1 e 9999 dias.'];
  });
}

/**
 * AssignEnterpriseToWorkflowVersionsAsync, na mesma ordem do serviço.
 * Lista vazia não chega aqui. Devolve o erro, ou null se gravou o acompanhamento.
 */
function atribuirWorkflows(empresaId: string, obraId: string, lista: unknown[]): HttpResponse<string> | null {
  if (lista.some((item) => objeto(item) === null)) return problema('INVALID_WORKFLOW_VERSION_ASSIGNMENT');
  const itens = lista.map((item) => {
    const o = objeto(item)!;
    return { workFlowVersionId: String(o.workflowVersionId), limitExpiresDays: Number(o.limitExpiresDays) };
  });
  if (new Set(itens.map((i) => i.workFlowVersionId)).size !== itens.length) return problema('DUPLICATED_WORKFLOW_VERSION');
  const versoes = itens.map((i) => db.versoes.find((v) => v.workFlowVersionId === i.workFlowVersionId));
  if (versoes.some((v) => v === undefined)) return problema('WORKFLOW_VERSION_NOT_FOUND');
  const encontradas = versoes.filter((v): v is VersaoMock => v !== undefined);
  if (new Set(encontradas.map((v) => v.workFlowId)).size !== encontradas.length) return problema('DUPLICATED_WORKFLOW');
  const empresa = empresaPorId(empresaId);
  if (!empresa) return problema('ENTERPRISE_NOT_FOUND');
  for (const versao of encontradas) {
    const w = db.workflows.find((x) => x.workFlowId === versao.workFlowId);
    if (!w) return problema('WORKFLOW_NOT_FOUND');
    if (!empresa.types.includes(w.type)) return problema('ENTERPRISE_TYPE_MISMATCH');
  }
  const naObra = new Set(usosAtuais(obraId).map((v) => v.workFlowVersionId));
  if (encontradas.some((v) => !naObra.has(v.workFlowVersionId))) return problema('WORKFLOW_VERSION_NOT_IN_CONSTRUCTION');
  const seguidos = workflowsSeguidos(empresaId);
  if (encontradas.some((v) => seguidos.has(v.workFlowId))) return problema('ENTERPRISE_ALREADY_FOLLOWS_WORKFLOW');
  for (const versao of encontradas) db.seguidos.push({ enterpriseId: empresaId, workFlowVersionId: versao.workFlowVersionId });
  return null;
}

function definicaoParaApi(d: DefinicaoMock, comDatas: boolean) {
  const { createdAt, updatedAt, examples, scoreGoals, ...resto } = d;
  return comDatas ? { ...resto, createdAt, updatedAt, examples, scoreGoals } : resto;
}

function versaoParaApi(v: VersaoMock) {
  return { workFlowVersionId: v.workFlowVersionId, version: v.version, documents: [...v.documents].sort((a, b) => a.displayOrder - b.displayOrder), createdAt: v.createdAt };
}

/** Itens de documento: 400 de campo obrigatório por item (Documents[i].X), como o model binding faz. */
function validarDocumentos(v: unknown, erros: Record<string, string[]>): unknown[] {
  if (!Array.isArray(v) || v.length === 0) {
    erros.Documents = [v === undefined || v === null ? 'A lista de documentos é obrigatória.' : 'Informe ao menos um documento.'];
    return [];
  }
  v.forEach((item, i) => {
    const o = objeto(item);
    if (!o) return; // item nulo segue: o domínio recusa com INVALID_DOCUMENT_REQUIREMENT
    if (o.documentDefinitionId === undefined || o.documentDefinitionId === null) erros[`Documents[${i}].DocumentDefinitionId`] = ['O tipo de documento é obrigatório.'];
    else if (!ehGuid(o.documentDefinitionId)) erros[`$.documents[${i}].documentDefinitionId`] = ['The JSON value could not be converted to System.Nullable`1[System.Guid].'];
    if (o.displayOrder === undefined || o.displayOrder === null) erros[`Documents[${i}].DisplayOrder`] = ['A ordem de exibição é obrigatória.'];
    else if (!ehInteiro(o.displayOrder)) erros[`$.documents[${i}].displayOrder`] = ['The JSON value could not be converted to System.Nullable`1[System.Int32].'];
    if (o.required === undefined || o.required === null) erros[`Documents[${i}].Required`] = ['Informe se o documento é obrigatório.'];
    else if (typeof o.required !== 'boolean') erros[`$.documents[${i}].required`] = ['The JSON value could not be converted to System.Nullable`1[System.Boolean].'];
  });
  return v;
}

/** DocumentRequirement + WorkFlowVersion.ValidateRequirements + EnsureDocumentsExistAsync. */
function requisitos(lista: unknown[]): { ok: true; docs: DocumentoListaMock[] } | { ok: false; resposta: HttpResponse<string> } {
  const docs: DocumentoListaMock[] = [];
  for (const item of lista) {
    const o = objeto(item);
    if (!o || o.documentDefinitionId === '00000000-0000-0000-0000-000000000000') return { ok: false, resposta: problema('INVALID_DOCUMENT_REQUIREMENT') };
    if (ehInteiro(o.displayOrder) && o.displayOrder < 0) return { ok: false, resposta: problema('INVALID_DISPLAY_ORDER') };
    docs.push({ documentDefinitionId: String(o.documentDefinitionId), displayOrder: Number(o.displayOrder), required: o.required === true });
  }
  if (new Set(docs.map((d) => d.documentDefinitionId)).size !== docs.length) return { ok: false, resposta: problema('DUPLICATED_REQUIREMENT') };
  if (new Set(docs.map((d) => d.displayOrder)).size !== docs.length) return { ok: false, resposta: problema('INVALID_DISPLAY_ORDER') };
  if (docs.some((d) => !db.definicoes.some((x) => x.documentDefinitionId === d.documentDefinitionId))) return { ok: false, resposta: problema('DOCUMENT_DEFINITION_NOT_FOUND') };
  return { ok: true, docs: docs.sort((a, b) => a.displayOrder - b.displayOrder) };
}

/** EnsureConstructionCanUseTypeAsync: obra existe → já usa este workflow → já tem um do tipo. */
function obraPodeUsar(obraId: string, tipo: 'Material' | 'Servico', workFlowId: number | null): HttpResponse<string> | null {
  if (!db.obras.some((o) => o.constructionId === obraId)) return problema('CONSTRUCTION_NOT_FOUND');
  const atuais = usosAtuais(obraId);
  if (workFlowId !== null && atuais.some((v) => v.workFlowId === workFlowId)) return problema('WORKFLOW_ALREADY_IN_CONSTRUCTION');
  if (atuais.some((v) => db.workflows.find((w) => w.workFlowId === v.workFlowId)?.type === tipo)) return problema('CONSTRUCTION_ALREADY_HAS_WORKFLOW_FOR_TYPE');
  return null;
}

/** Empresas da obra que seguem a lista: ativas e com o tipo dela (ConstructionAssignmentBuilder). */
function empresasQueSeguem(obraId: string, tipo: 'Material' | 'Servico'): string[] {
  const daObra = new Set(db.vinculos.filter((v) => v.constructionId === obraId).map((v) => v.enterpriseId));
  return db.empresas.filter((e) => daObra.has(e.enterpriseId) && e.active && e.types.includes(tipo)).map((e) => e.enterpriseId);
}

const novaVersaoId = () => guidDe('5', db.proximaVersao++);

/** Enum na query: o model binding aceita o nome (sem diferenciar maiúsculas) ou o número. */
function tipoDaQuery(v: string): 'Material' | 'Servico' | null {
  const t = v.trim().toLowerCase();
  return t === 'material' || t === '1' ? 'Material' : t === 'servico' || t === '2' ? 'Servico' : null;
}

function validarDefinicao(b: Record<string, unknown>, erros: Record<string, string[]>, criando: boolean) {
  if (criando && !textoPreenchido(b.name)) erros.Name = ['O nome é obrigatório.'];
  else if (typeof b.name === 'string' && b.name.length > 100) erros.Name = ['O nome deve ter no máximo 100 caracteres.'];
  if (criando && typeof b.description !== 'string') erros.Description = ['A descrição é obrigatória.'];
  else if (typeof b.description === 'string' && b.description.length > 255) erros.Description = ['A descrição deve ter no máximo 255 caracteres.'];
  if (criando && (b.maxSizeBytes === undefined || b.maxSizeBytes === null)) erros.MaxSizeBytes = ['O tamanho máximo é obrigatório.'];
  if (criando && (b.canReuse === undefined || b.canReuse === null)) erros.CanReuse = ['Informe se o documento pode ser reaproveitado.'];
  if (b.acceptedFormatIds !== undefined && b.acceptedFormatIds !== null) {
    if (!Array.isArray(b.acceptedFormatIds) || b.acceptedFormatIds.length === 0) erros.AcceptedFormatIds = ['Informe ao menos um formato aceito.'];
  } else if (criando) erros.AcceptedFormatIds = ['Informe ao menos um formato aceito.'];
}

const formatosDe = (v: unknown): number[] => (Array.isArray(v) ? v.filter(ehInteiro) : []);

/** Os cinco status do schema.sql, na ordem do id. O GET só devolve os ativos. */
const STATUS_SCORE = [
  { scoreStatusId: 1, name: 'Muito baixo', active: true },
  { scoreStatusId: 2, name: 'Baixo', active: true },
  { scoreStatusId: 3, name: 'Medio', active: true },
  { scoreStatusId: 4, name: 'Alto', active: true },
  { scoreStatusId: 5, name: 'Excelente', active: true },
];

/** Duas casas: 0,19 vira 19. Mais casas ou número inválido vira null. */
function centavosScore(valor: unknown): number | null {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return null;
  const centavos = Math.round(valor * 100);
  if (Math.abs(valor * 100 - centavos) > 1e-6) return null;
  return centavos;
}

/** DefineScoreGoals: repetido, todos os ativos, sem cruzar, de 0 a 1 com passo 0,01. */
function validarFaixas(valor: unknown): CodigoContrato | null {
  const ativos = STATUS_SCORE.filter((s) => s.active).map((s) => s.scoreStatusId);
  if (ativos.length === 0) return 'SCORE_STATUSES_NOT_CONFIGURED';
  if (!Array.isArray(valor)) return 'SCORE_GOALS_MUST_COVER_ALL_STATUSES';
  const ids = valor.map((item) => (objeto(item)?.scoreStatusId));
  if (ids.some((id) => !ehInteiro(id))) return 'SCORE_GOALS_MUST_COVER_ALL_STATUSES';
  if (new Set(ids).size !== ids.length) return 'DUPLICATED_SCORE_STATUS';
  if (ids.length !== ativos.length || ativos.some((id) => !ids.includes(id))) return 'SCORE_GOALS_MUST_COVER_ALL_STATUSES';
  const ordenadas = [...valor].sort((a, b) => Number(objeto(a)?.scoreStatusId) - Number(objeto(b)?.scoreStatusId));
  const intervalos: { min: number; max: number }[] = [];
  for (const item of ordenadas) {
    const faixa = objeto(item);
    const min = centavosScore(faixa?.minScore);
    const max = centavosScore(faixa?.maxScore);
    if (min === null || max === null || min < 0 || max > 100 || min > max) return 'INVALID_SCORE_RANGE';
    intervalos.push({ min, max });
  }
  const primeira = intervalos[0];
  const ultima = intervalos[intervalos.length - 1];
  if (!primeira || !ultima) return 'SCORE_RANGES_MUST_COVER_0_TO_1';
  for (let i = 1; i < intervalos.length; i++) {
    const anterior = intervalos[i - 1];
    const atual = intervalos[i];
    if (!anterior || !atual) return 'SCORE_RANGES_MUST_COVER_0_TO_1';
    if (atual.min <= anterior.max) return 'OVERLAPPING_SCORE_RANGES';
  }
  const cobre = primeira.min === 0 && ultima.max === 100 && intervalos.every((atual, i) => i === 0 || atual.min === (intervalos[i - 1]?.max ?? 0) + 1);
  return cobre ? null : 'SCORE_RANGES_MUST_COVER_0_TO_1';
}

/** O detalhe devolve o nome do status junto da faixa, na ordem do id. */
function faixasPersistidas(valor: unknown): FaixaMock[] {
  if (!Array.isArray(valor)) return [];
  return valor
    .map((item) => {
      const faixa = objeto(item);
      const scoreStatusId = Number(faixa?.scoreStatusId);
      return {
        scoreStatusId,
        scoreStatusName: STATUS_SCORE.find((s) => s.scoreStatusId === scoreStatusId)?.name ?? '',
        minScore: Number(faixa?.minScore),
        maxScore: Number(faixa?.maxScore),
      };
    })
    .sort((a, b) => a.scoreStatusId - b.scoreStatusId);
}

async function validarExemplos(arquivos: readonly File[], formatoIds: readonly number[], tamanhoMax: number): Promise<CodigoContrato | null> {
  if (arquivos.length === 0) return 'EXAMPLES_REQUIRED';
  if (arquivos.length > 10) return 'TOO_MANY_EXAMPLES';
  const tipos = new Set(db.formatos.filter((f) => f.active && formatoIds.includes(f.documentFormatId)).map((f) => f.type.toLowerCase()));
  const hashes = new Set<string>();
  for (const arquivo of arquivos) {
    if (arquivo.size <= 0) return 'EMPTY_EXAMPLE';
    if (arquivo.size > tamanhoMax) return 'EXAMPLE_TOO_LARGE';
    const ponto = arquivo.name.lastIndexOf('.');
    const extensao = ponto <= 0 ? '' : arquivo.name.slice(ponto + 1).toLowerCase();
    if (!tipos.has(extensao)) return 'EXAMPLE_FORMAT_NOT_ACCEPTED';
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await arquivo.arrayBuffer()))].map((b) => b.toString(16).padStart(2, '0')).join('');
    if (hashes.has(hash)) return 'DUPLICATED_EXAMPLE';
    hashes.add(hash);
  }
  return null;
}

// GET …/submissions. O cursor é opaco e carrega a ordenação: o de outra ordem, vazio ou ilegível é INVALID_CURSOR.
const ORDEM_ENVIO = ['LastSubmittedAt', 'CreatedAt', 'Status'] as const;
const DIRECAO_ENVIO = ['Asc', 'Desc'] as const;
type OrdemEnvio = (typeof ORDEM_ENVIO)[number];
type DirecaoEnvio = (typeof DIRECAO_ENVIO)[number];

function cursorEnvio(ordem: OrdemEnvio, direcao: DirecaoEnvio, offset: number): string {
  return btoa(`v1|${ordem}|${direcao}|${offset}`);
}

function offsetDoCursor(bruto: string, ordem: OrdemEnvio, direcao: DirecaoEnvio): number | null {
  let texto: string;
  try {
    texto = atob(bruto);
  } catch {
    return null;
  }
  const [versao, ordenacao, sentido, brutoOffset] = texto.split('|');
  if (versao !== 'v1' || ordenacao !== ordem || sentido !== direcao || brutoOffset === undefined || !/^\d+$/.test(brutoOffset)) return null;
  return Number(brutoOffset);
}

function consultaEnvios(url: URL): { ok: true; ordem: OrdemEnvio; direcao: DirecaoEnvio; limit: number; offset: number } | { ok: false; resposta: HttpResponse<string> } {
  const erros: Record<string, string[]> = {};
  const ordemBruta = url.searchParams.get('sortBy');
  const direcaoBruta = url.searchParams.get('sortDirection');
  const ordem = ordemBruta === null ? 'LastSubmittedAt' : ORDEM_ENVIO.find((item) => item === ordemBruta);
  const direcao = direcaoBruta === null ? 'Desc' : DIRECAO_ENVIO.find((item) => item === direcaoBruta);
  if (ordemBruta !== null && !ordem) erros.sortBy = [`The value '${ordemBruta}' is not valid.`];
  if (direcaoBruta !== null && !direcao) erros.sortDirection = [`The value '${direcaoBruta}' is not valid.`];
  const limitBruto = url.searchParams.get('limit');
  let limit = 20;
  if (limitBruto !== null && limitBruto !== '') {
    if (!/^-?\d+$/.test(limitBruto)) erros.limit = [`The value '${limitBruto}' is not valid.`];
    else limit = Number(limitBruto);
  }
  if (Object.keys(erros).length || !ordem || !direcao) return { ok: false, resposta: validacao(erros) };
  if (limit < 1 || limit > PAGE_SIZE_MAX) return { ok: false, resposta: problema('INVALID_PAGE_SIZE') };
  const cursor = url.searchParams.get('cursor');
  if (cursor === null) return { ok: true, ordem, direcao, limit, offset: 0 };
  const offset = offsetDoCursor(cursor, ordem, direcao);
  if (offset === null) return { ok: false, resposta: problema('INVALID_CURSOR') };
  return { ok: true, ordem, direcao, limit, offset };
}

function cursorVersao(documentoId: string, offset: number): string {
  return btoa(`v1|${documentoId}|${offset}`);
}

function offsetDoCursorVersao(bruto: string, documentoId: string): number | null {
  let texto: string;
  try {
    texto = atob(bruto);
  } catch {
    return null;
  }
  const [versao, id, brutoOffset] = texto.split('|');
  if (versao !== 'v1' || id !== documentoId || brutoOffset === undefined || !/^\d+$/.test(brutoOffset)) return null;
  return Number(brutoOffset);
}

function consultaVersoes(url: URL, documentoId: string): { ok: true; limit: number; offset: number } | { ok: false; resposta: HttpResponse<string> } {
  const erros: Record<string, string[]> = {};
  const limitBruto = url.searchParams.get('limit');
  let limit = 20;
  if (limitBruto !== null && limitBruto !== '') {
    if (!/^-?\d+$/.test(limitBruto)) erros.limit = [`The value '${limitBruto}' is not valid.`];
    else limit = Number(limitBruto);
  }
  if (Object.keys(erros).length) return { ok: false, resposta: validacao(erros) };
  if (limit < 1 || limit > PAGE_SIZE_MAX) return { ok: false, resposta: problema('INVALID_PAGE_SIZE') };
  const cursor = url.searchParams.get('cursor');
  if (cursor === null) return { ok: true, limit, offset: 0 };
  const offset = offsetDoCursorVersao(cursor, documentoId);
  if (offset === null) return { ok: false, resposta: problema('INVALID_CURSOR') };
  return { ok: true, limit, offset };
}

/** PDF mínimo, com xref em bytes ASCII, para o iframe do mock abrir um arquivo de verdade. */
function pdfMinimo(texto: string): Uint8Array<ArrayBuffer> {
  const stream = `BT /F1 18 Tf 72 700 Td (${texto}) Tj ET`;
  const objetos = [
    '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n',
    '2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj\n',
    '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n',
    `4 0 obj<</Length ${stream.length}>>stream\n${stream}\nendstream\nendobj\n`,
    '5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\n',
  ];
  let corpo = '%PDF-1.4\n';
  const offsets = [0];
  for (const objeto of objetos) {
    offsets.push(corpo.length);
    corpo += objeto;
  }
  const startxref = corpo.length;
  corpo += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) corpo += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  corpo += `trailer<</Size ${objetos.length + 1}/Root 1 0 R>>\nstartxref\n${startxref}\n%%EOF`;
  const bytes = new Uint8Array(new ArrayBuffer(corpo.length));
  for (let i = 0; i < corpo.length; i += 1) bytes[i] = corpo.charCodeAt(i);
  return bytes;
}

const handlersWorkflow = [
  rest.get(`${WF}/document-formats`, comCenario(() =>
    HttpResponse.json(db.formatos.filter((f) => f.active).sort((a, b) => porNome(a.name, b.name)).map(({ active: _a, ...f }) => f)),
  )),

  rest.get(`${WF}/score-statuses`, comCenario(() =>
    HttpResponse.json({
      min: 0,
      max: 1,
      step: 0.01,
      statuses: STATUS_SCORE.filter((s) => s.active).map(({ scoreStatusId, name }) => ({ scoreStatusId, name })),
    }),
  )),

  rest.get(`${WF}/document-definitions`, comCenario(({ request }) => {
    const url = new URL(request.url);
    const obra = idObraDaQuery(url);
    if (!obra.ok) return obra.resposta;
    const p = paginacao(url);
    if (!p.ok) return p.resposta;
    const nome = url.searchParams.get('name')?.toLowerCase() ?? '';
    const daObra = obra.id === null ? null : new Set(usosAtuais(obra.id).flatMap((v) => v.documents.map((d) => d.documentDefinitionId)));
    const lista = db.definicoes.filter((d) => d.name.toLowerCase().includes(nome) && (daObra === null || daObra.has(d.documentDefinitionId))).sort((a, b) => porNome(a.name, b.name));
    return HttpResponse.json(paginar(lista.map((d) => definicaoParaApi(d, false)), p.page, p.pageSize));
  })),

  rest.get(`${WF}/document-definitions/:id`, comCenario(({ params }) => {
    const id = param(params, 'id');
    if (!ehGuid(id)) return naoEncontradoSemCorpo();
    const d = db.definicoes.find((x) => x.documentDefinitionId === id);
    return d ? HttpResponse.json(definicaoParaApi(d, true)) : problema('DOCUMENT_DEFINITION_NOT_FOUND');
  })),

  // CreateDocumentDefinitionUseCase: multipart. 400 de form → validade e entidade → nome (409) → formatos (404) → exemplos e faixas (422).
  rest.post(`${WF}/document-definitions`, comCenario(async ({ request }) => {
    const tipo = request.headers.get('content-type') ?? '';
    if (!tipo.includes('multipart/form-data')) return validacao({ $: ['The request content type must be multipart/form-data.'] });
    const form = await request.formData();
    const scoreBruto = form.get('scoreGoals');
    let scoreGoals: unknown;
    if (typeof scoreBruto !== 'string' || scoreBruto === '') return validacao({ ScoreGoals: ['As faixas de score são obrigatórias.'] });
    try {
      scoreGoals = JSON.parse(scoreBruto);
    } catch {
      return validacao({ ScoreGoals: ['Faixas de score em JSON inválido.'] });
    }
    if (!Array.isArray(scoreGoals) || scoreGoals.some((g) => { const o = objeto(g); return o?.scoreStatusId === undefined || o.minScore === undefined || o.maxScore === undefined; })) {
      return validacao({ ScoreGoals: ['Cada faixa de score precisa de scoreStatusId, minScore e maxScore.'] });
    }
    const exemplos = form.getAll('examples').filter((item): item is File => item instanceof File);
    if (exemplos.length === 0) return validacao({ Examples: ['Envie ao menos um documento de exemplo.'] });
    const idsBrutos = form.getAll('acceptedFormatIds').map((v) => Number(v));
    const expiresBruto = form.get('expiresInDays');
    const maxBruto = form.get('maxSizeBytes');
    const reusoBruto = form.get('canReuse');
    const b: Record<string, unknown> = {
      name: form.get('name'),
      description: form.get('description'),
      maxSizeBytes: typeof maxBruto === 'string' && maxBruto !== '' ? Number(maxBruto) : null,
      canReuse: reusoBruto === null ? null : reusoBruto === 'true',
      expiresInDays: typeof expiresBruto === 'string' && expiresBruto !== '' ? Number(expiresBruto) : null,
      acceptedFormatIds: idsBrutos.every((n) => Number.isInteger(n)) ? idsBrutos : [],
    };
    const erros: Record<string, string[]> = {};
    validarDefinicao(b, erros, true);
    if (Object.keys(erros).length) return validacao(erros);
    const dias = b.expiresInDays;
    if (dias !== undefined && dias !== null && (!ehInteiro(dias) || dias < 1 || dias > 9999)) return problema('INVALID_VALIDITY_DAYS');
    const nome = String(b.name).trim();
    const tamanho = Number(b.maxSizeBytes);
    if (!Number.isFinite(tamanho) || tamanho <= 0 || tamanho > MAX_TAMANHO) return problema('INVALID_MAX_SIZE');
    const formatos = [...new Set(formatosDe(b.acceptedFormatIds))];
    if (formatos.length === 0 || formatos.some((f) => f <= 0)) return problema('FORMATS_REQUIRED');
    if (db.definicoes.some((d) => d.name === nome)) return problema('DOCUMENT_DEFINITION_NAME_ALREADY_EXISTS');
    if (formatos.some((f) => !db.formatos.some((x) => x.documentFormatId === f && x.active))) return problema('DOCUMENT_FORMAT_NOT_FOUND');
    const exemploInvalido = await validarExemplos(exemplos, formatos, tamanho);
    if (exemploInvalido) return problema(exemploInvalido);
    const faixaInvalida = validarFaixas(scoreGoals);
    if (faixaInvalida) return problema(faixaInvalida);
    const agora = agoraUtc();
    const nova: DefinicaoMock = {
      documentDefinitionId: crypto.randomUUID(),
      name: nome,
      description: String(b.description).trim(),
      maxSizeBytes: tamanho,
      canReuse: b.canReuse === true,
      expiresInDays: ehInteiro(dias) ? dias : null,
      acceptedFormatIds: formatos,
      createdAt: agora,
      updatedAt: agora,
      examples: exemplos.map((arquivo) => ({
        documentDefinitionExampleId: crypto.randomUUID(),
        hash: `${arquivo.name}:${arquivo.size}`,
        previewUrl: `https://mock.local/examples/${crypto.randomUUID()}`,
      })),
      scoreGoals: faixasPersistidas(scoreGoals),
    };
    db.definicoes.push(nova);
    return HttpResponse.json({ documentDefinitionId: nova.documentDefinitionId }, { status: 201 });
  })),

  // UpdateDocumentDefinitionUseCase: 400 → validade + "não vence" juntos (422) → validade → 404 → nada a mudar (204) → entidade → nome → formatos novos ativos.
  rest.patch(`${WF}/document-definitions/:id`, comCenario(async ({ request, params }) => {
    const id = param(params, 'id');
    if (!ehGuid(id)) return naoEncontradoSemCorpo();
    const corpo = await lerCorpo(request);
    if (!corpo.ok) return corpo.resposta;
    const b = objeto(corpo.valor) ?? {};
    const erros: Record<string, string[]> = {};
    validarDefinicao(b, erros, false);
    if (Object.keys(erros).length) return validacao(erros);
    const dias = b.expiresInDays;
    if (dias !== undefined && dias !== null && b.neverExpires === true) return problema('INVALID_EXPIRATION_INPUT');
    if (dias !== undefined && dias !== null && (!ehInteiro(dias) || dias < 1 || dias > 9999)) return problema('INVALID_VALIDITY_DAYS');
    const d = db.definicoes.find((x) => x.documentDefinitionId === id);
    if (!d) return problema('DOCUMENT_DEFINITION_NOT_FOUND');
    const nada = [b.name, b.description, b.maxSizeBytes, b.canReuse, b.acceptedFormatIds].every((v) => v === undefined || v === null) && (dias === undefined || dias === null) && b.neverExpires !== true;
    if (nada) return new HttpResponse(null, { status: 204 });
    const nome = typeof b.name === 'string' ? b.name.trim() : d.name;
    if (typeof b.name === 'string' && (nome === '' || nome.length > 100)) return problema('INVALID_DOCUMENT_DEFINITION_NAME');
    if (typeof b.maxSizeBytes === 'number' && (b.maxSizeBytes <= 0 || b.maxSizeBytes > MAX_TAMANHO)) return problema('INVALID_MAX_SIZE');
    const formatos = b.acceptedFormatIds !== undefined && b.acceptedFormatIds !== null ? [...new Set(formatosDe(b.acceptedFormatIds))] : d.acceptedFormatIds;
    if (formatos.length === 0 || formatos.some((f) => f <= 0)) return problema('FORMATS_REQUIRED');
    if (typeof b.name === 'string' && db.definicoes.some((x) => x.name === nome && x.documentDefinitionId !== id)) return problema('DOCUMENT_DEFINITION_NAME_ALREADY_EXISTS');
    const adicionados = formatos.filter((f) => !d.acceptedFormatIds.includes(f));
    if (adicionados.some((f) => !db.formatos.some((x) => x.documentFormatId === f && x.active))) return problema('DOCUMENT_FORMAT_NOT_FOUND');
    Object.assign(d, {
      name: nome,
      description: typeof b.description === 'string' ? b.description.trim() : d.description,
      maxSizeBytes: typeof b.maxSizeBytes === 'number' ? b.maxSizeBytes : d.maxSizeBytes,
      canReuse: typeof b.canReuse === 'boolean' ? b.canReuse : d.canReuse,
      expiresInDays: ehInteiro(dias) ? dias : b.neverExpires === true ? null : d.expiresInDays,
      acceptedFormatIds: formatos,
      updatedAt: agoraUtc(),
    });
    return new HttpResponse(null, { status: 204 });
  })),

  rest.get(`${WF}/workflows`, comCenario(({ request }) => {
    const url = new URL(request.url);
    const tipoBruto = url.searchParams.get('type');
    const tipo = tipoBruto === null || tipoBruto === '' ? null : tipoDaQuery(tipoBruto);
    if (tipoBruto && !tipo) return validacao({ type: [`The value '${tipoBruto}' is not valid.`] });
    const obra = idObraDaQuery(url);
    if (!obra.ok) return obra.resposta;
    const p = paginacao(url);
    if (!p.ok) return p.resposta;
    const nome = url.searchParams.get('name')?.toLowerCase() ?? '';
    const naObra = obra.id === null ? null : new Set(usosAtuais(obra.id).map((v) => v.workFlowId));
    const lista = db.workflows
      .filter((w) => (!tipo || w.type === tipo) && w.name.toLowerCase().includes(nome) && (naObra === null || naObra.has(w.workFlowId)))
      .sort((a, b) => porNome(a.name, b.name))
      .map((w) => ({ workFlowId: w.workFlowId, name: w.name, type: w.type }));
    return HttpResponse.json(paginar(lista, p.page, p.pageSize));
  })),

  rest.get(`${WF}/workflows/:id`, comCenario(({ params }) => {
    const id = Number(param(params, 'id'));
    if (!Number.isInteger(id)) return naoEncontradoSemCorpo();
    const w = db.workflows.find((x) => x.workFlowId === id);
    if (!w) return problema('WORKFLOW_NOT_FOUND');
    const v = versaoAtual(id);
    if (!v) return problema('WORKFLOW_WITHOUT_VERSION');
    return HttpResponse.json({ workFlowId: w.workFlowId, name: w.name, type: w.type, createdAt: w.createdAt, updatedAt: w.updatedAt, currentVersion: versaoParaApi(v) });
  })),

  rest.get(`${WF}/workflows/:id/versions`, comCenario(({ params }) => {
    const id = Number(param(params, 'id'));
    if (!Number.isInteger(id)) return naoEncontradoSemCorpo();
    if (!db.workflows.some((x) => x.workFlowId === id)) return problema('WORKFLOW_NOT_FOUND');
    return HttpResponse.json(db.versoes.filter((v) => v.workFlowId === id).sort((a, b) => a.version - b.version).map(versaoParaApi));
  })),

  // CreateWorkflowUseCase: 400 (inclui prazo obrigatório com obra) → nome → requisitos → documentos existem → obra (prazo, existe, tipo) → grava.
  rest.post(`${WF}/workflows`, comCenario(async ({ request }) => {
    const corpo = await lerCorpo(request);
    if (!corpo.ok) return corpo.resposta;
    const b = objeto(corpo.valor) ?? {};
    const erros: Record<string, string[]> = {};
    if (!textoPreenchido(b.name)) erros.Name = ['O nome é obrigatório.'];
    else if (b.name.length > 150) erros.Name = ['O nome deve ter no máximo 150 caracteres.'];
    if (b.type === undefined || b.type === null) erros.Type = ['O tipo do workflow é obrigatório.'];
    else if (b.type !== 'Material' && b.type !== 'Servico') erros['$.type'] = ['The JSON value could not be converted to System.Nullable`1[Api.Modules.Workflow.Domain.Enums.WorkFlowEnterpriseType].'];
    const lista = validarDocumentos(b.documents, erros);
    const obraId = b.constructionId === undefined || b.constructionId === null ? null : b.constructionId;
    if (obraId !== null && !ehGuid(obraId)) erros['$.constructionId'] = ['The JSON value could not be converted to System.Nullable`1[System.Guid].'];
    if (Object.keys(erros).length) return validacao(erros);
    // IValidatableObject: só roda depois que os atributos passaram.
    if (obraId !== null) {
      if (b.limitExpiresDays === undefined || b.limitExpiresDays === null) return validacao({ LimitExpiresDays: ['O prazo de entrega é obrigatório quando a obra é informada.'] });
      if (!ehInteiro(b.limitExpiresDays) || b.limitExpiresDays < 1 || b.limitExpiresDays > 9999) return validacao({ LimitExpiresDays: ['O prazo de entrega deve estar entre 1 e 9999 dias.'] });
    }
    const tipo = b.type === 'Material' ? 'Material' : 'Servico';
    const r = requisitos(lista);
    if (!r.ok) return r.resposta;
    if (obraId !== null) {
      const recusa = obraPodeUsar(String(obraId), tipo, null);
      if (recusa) return recusa;
    }
    const agora = agoraUtc();
    const id = db.proximoWorkflowId++;
    db.workflows.push({ workFlowId: id, name: String(b.name).trim(), type: tipo, createdAt: agora, updatedAt: agora });
    const versao: VersaoMock = { workFlowVersionId: novaVersaoId(), workFlowId: id, version: 1, documents: r.docs, createdAt: agora };
    db.versoes.push(versao);
    const empresas = obraId !== null ? empresasQueSeguem(String(obraId), tipo) : [];
    if (obraId !== null) db.usos.push({ constructionId: String(obraId), workFlowVersionId: versao.workFlowVersionId });
    return HttpResponse.json({ workFlowId: id, workFlowVersionId: versao.workFlowVersionId, assignedEnterpriseIds: empresas }, { status: 201 });
  })),

  rest.patch(`${WF}/workflows/:id`, comCenario(async ({ request, params }) => {
    const id = Number(param(params, 'id'));
    if (!Number.isInteger(id)) return naoEncontradoSemCorpo();
    const corpo = await lerCorpo(request);
    if (!corpo.ok) return corpo.resposta;
    const b = objeto(corpo.valor) ?? {};
    if (!textoPreenchido(b.name)) return validacao({ Name: ['O nome é obrigatório.'] });
    if (b.name.length > 150) return validacao({ Name: ['O nome deve ter no máximo 150 caracteres.'] });
    const w = db.workflows.find((x) => x.workFlowId === id);
    if (!w) return problema('WORKFLOW_NOT_FOUND');
    w.name = b.name.trim();
    w.updatedAt = agoraUtc();
    return new HttpResponse(null, { status: 204 });
  })),

  // UpdateWorkflowRequirementsUseCase: igual à vigente → devolve a vigente; senão versão + 1, e as obras que usavam a vigente passam para a nova.
  rest.put(`${WF}/workflows/:id/requirements`, comCenario(async ({ request, params }) => {
    const id = Number(param(params, 'id'));
    if (!Number.isInteger(id)) return naoEncontradoSemCorpo();
    const corpo = await lerCorpo(request);
    if (!corpo.ok) return corpo.resposta;
    const b = objeto(corpo.valor) ?? {};
    const erros: Record<string, string[]> = {};
    const lista = validarDocumentos(b.documents, erros);
    if (Object.keys(erros).length) return validacao(erros);
    if (!db.workflows.some((x) => x.workFlowId === id)) return problema('WORKFLOW_NOT_FOUND');
    const atual = versaoAtual(id);
    if (!atual) return problema('WORKFLOW_WITHOUT_VERSION');
    const r = requisitos(lista);
    if (!r.ok) return r.resposta;
    const igual =
      atual.documents.length === r.docs.length &&
      [...atual.documents].sort((a, b) => a.displayOrder - b.displayOrder).every((d, i) => {
        const n = r.docs[i];
        return n !== undefined && n.documentDefinitionId === d.documentDefinitionId && n.displayOrder === d.displayOrder && n.required === d.required;
      });
    if (igual) return HttpResponse.json({ workFlowId: id, workFlowVersionId: atual.workFlowVersionId, version: atual.version });
    const nova: VersaoMock = { workFlowVersionId: novaVersaoId(), workFlowId: id, version: atual.version + 1, documents: r.docs, createdAt: agoraUtc() };
    db.versoes.push(nova);
    for (const u of db.usos.filter((x) => x.workFlowVersionId === atual.workFlowVersionId)) db.usos.push({ constructionId: u.constructionId, workFlowVersionId: nova.workFlowVersionId });
    // MoveTo: o acompanhamento aberto passa para a versão nova. O mock não guarda encerramento, então troca o id.
    for (const s of db.seguidos) {
      if (s.workFlowVersionId === atual.workFlowVersionId) s.workFlowVersionId = nova.workFlowVersionId;
    }
    return HttpResponse.json({ workFlowId: id, workFlowVersionId: nova.workFlowVersionId, version: nova.version });
  })),

  rest.get(`${WF}/constructions/:obraId/workflows`, comCenario(({ params }) => {
    const obraId = param(params, 'obraId');
    if (!ehGuid(obraId)) return naoEncontradoSemCorpo();
    if (!db.obras.some((o) => o.constructionId === obraId)) return problema('CONSTRUCTION_NOT_FOUND');
    return HttpResponse.json(
      usosAtuais(obraId).flatMap((v) => {
        const w = db.workflows.find((x) => x.workFlowId === v.workFlowId);
        return w ? [{ workFlowId: w.workFlowId, name: w.name, type: w.type, workFlowVersionId: v.workFlowVersionId, version: v.version }] : [];
      }),
    );
  })),

  // ListConstructionEnterpriseWorkflowsUseCase: 404 obra → 404 empresa → workflows atuais, com assigned.
  rest.get(`${WF}/constructions/:constructionId/enterprises/:enterpriseId/workflows`, comCenario(({ params }) => {
    const obraId = param(params, 'constructionId');
    const empresaId = param(params, 'enterpriseId');
    if (!ehGuid(obraId) || !ehGuid(empresaId)) return naoEncontradoSemCorpo();
    if (!db.obras.some((o) => o.constructionId === obraId)) return problema('CONSTRUCTION_NOT_FOUND');
    if (!empresaPorId(empresaId)) return problema('ENTERPRISE_NOT_FOUND');
    const seguidos = workflowsSeguidos(empresaId);
    return HttpResponse.json(
      usosAtuais(obraId)
        .flatMap((v) => {
          const w = db.workflows.find((x) => x.workFlowId === v.workFlowId);
          return w
            ? [{ workFlowId: w.workFlowId, name: w.name, type: w.type, workFlowVersionId: v.workFlowVersionId, assigned: seguidos.has(w.workFlowId) }]
            : [];
        })
        .sort((a, b) => porNome(a.name, b.name) || a.workFlowId - b.workFlowId),
    );
  })),

  // 404 sem corpo (GUID) → 404 obra → 404 empresa → 400 da query → 422 limit/cursor → página.
  rest.get(`${WF}/constructions/:constructionId/enterprises/:enterpriseId/submissions`, comCenario(({ request, params }) => {
    const obraId = param(params, 'constructionId');
    const empresaId = param(params, 'enterpriseId');
    if (!ehGuid(obraId) || !ehGuid(empresaId)) return naoEncontradoSemCorpo();
    if (!db.obras.some((o) => o.constructionId === obraId)) return problema('CONSTRUCTION_NOT_FOUND');
    if (!empresaPorId(empresaId)) return problema('ENTERPRISE_NOT_FOUND');
    const consulta = consultaEnvios(new URL(request.url));
    if (!consulta.ok) return consulta.resposta;
    const campo = (item: SubmissaoWorkflowMock) => (consulta.ordem === 'CreatedAt' ? item.createdAt : consulta.ordem === 'Status' ? item.status : item.lastSubmittedAt);
    const ordenados = submissoesDaEmpresa(obraId, empresaId).sort((a, b) => {
      const cmp = campo(a).localeCompare(campo(b)) || a.workflowSubmissionId.localeCompare(b.workflowSubmissionId);
      return consulta.direcao === 'Desc' ? -cmp : cmp;
    });
    const items = ordenados.slice(consulta.offset, consulta.offset + consulta.limit);
    const nextCursor = consulta.offset + consulta.limit < ordenados.length ? cursorEnvio(consulta.ordem, consulta.direcao, consulta.offset + consulta.limit) : null;
    return HttpResponse.json({ items, nextCursor });
  })),

  // ListWorkflowSubmissionDocumentsUseCase: GUID inválido → 404 sem corpo; envio inexistente → 404.
  rest.get(`${WF}/submissions/:workflowSubmissionId/documents`, comCenario(({ params }) => {
    const envioId = param(params, 'workflowSubmissionId');
    if (!ehGuid(envioId)) return naoEncontradoSemCorpo();
    const documentos = documentosDoEnvio(envioId);
    if (!documentos) return problema('WORKFLOW_SUBMISSION_NOT_FOUND');
    return HttpResponse.json(documentos);
  })),

  // Histórico do documento: GUID inválido → 404 sem corpo; documento fora dos envios → 404; senão a página para trás no tempo.
  rest.get(`${WF}/document-submissions/:documentSubmissionId/versions`, comCenario(({ request, params }) => {
    const documentoId = param(params, 'documentSubmissionId');
    if (!ehGuid(documentoId)) return naoEncontradoSemCorpo();
    const versoes = versoesDoDocumento(documentoId);
    if (!versoes) return problema('DOCUMENT_SUBMISSION_NOT_FOUND');
    const consulta = consultaVersoes(new URL(request.url), documentoId);
    if (!consulta.ok) return consulta.resposta;
    const items = versoes.slice(consulta.offset, consulta.offset + consulta.limit);
    const nextCursor = consulta.offset + consulta.limit < versoes.length ? cursorVersao(documentoId, consulta.offset + consulta.limit) : null;
    return HttpResponse.json({ items, nextCursor });
  })),

  // GetDocumentVersionFileUseCase: GUID inválido → 404 sem corpo; versão fora dos envios → 404; senão o PDF.
  rest.get(`${API}/document-submission-versions/:documentSubmissionVersionId/file`, comCenario(({ params }) => {
    const versaoId = param(params, 'documentSubmissionVersionId');
    if (!ehGuid(versaoId)) return naoEncontradoSemCorpo();
    if (!versaoDeDocumentoExiste(versaoId)) return problema('DOCUMENT_SUBMISSION_VERSION_NOT_FOUND');
    const nome = `documento_${versaoId}.pdf`;
    return new HttpResponse(pdfMinimo('Documento de demonstracao'), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${nome}"; filename*=UTF-8''${nome}`,
      },
    });
  })),

  // AssignWorkflowToConstructionUseCase: 400 → prazo → workflow (404) → versão → obra (404, 409, 409) → grava.
  rest.post(`${WF}/constructions/:obraId/workflows`, comCenario(async ({ request, params }) => {
    const obraId = param(params, 'obraId');
    if (!ehGuid(obraId)) return naoEncontradoSemCorpo();
    const corpo = await lerCorpo(request);
    if (!corpo.ok) return corpo.resposta;
    const b = objeto(corpo.valor) ?? {};
    const erros: Record<string, string[]> = {};
    if (b.workFlowId === undefined || b.workFlowId === null) erros.WorkFlowId = ['O workflow é obrigatório.'];
    else if (!ehInteiro(b.workFlowId)) erros['$.workFlowId'] = ['The JSON value could not be converted to System.Nullable`1[System.Int32].'];
    if (b.limitExpiresDays === undefined || b.limitExpiresDays === null) erros.LimitExpiresDays = ['O prazo de entrega é obrigatório.'];
    else if (!ehInteiro(b.limitExpiresDays) || b.limitExpiresDays < 1 || b.limitExpiresDays > 9999) erros.LimitExpiresDays = ['O prazo de entrega deve estar entre 1 e 9999 dias.'];
    if (Object.keys(erros).length) return validacao(erros);
    const w = db.workflows.find((x) => x.workFlowId === b.workFlowId);
    if (!w) return problema('WORKFLOW_NOT_FOUND');
    const atual = versaoAtual(w.workFlowId);
    if (!atual) return problema('WORKFLOW_WITHOUT_VERSION');
    const recusa = obraPodeUsar(obraId, w.type, w.workFlowId);
    if (recusa) return recusa;
    db.usos.push({ constructionId: obraId, workFlowVersionId: atual.workFlowVersionId });
    return HttpResponse.json({ workFlowVersionId: atual.workFlowVersionId, assignedEnterpriseIds: empresasQueSeguem(obraId, w.type) }, { status: 201 });
  })),
];

export const handlers = [
  ...handlersWorkflow,
  rest.get(`${env.apiUrl}/health`, () => new HttpResponse('Healthy', { headers: { 'Content-Type': 'text/plain' } })),

  // 4.1 Cadastrar empresa
  rest.post(
    `${API}/enterprises`,
    comCenario(async ({ request }) => {
      const corpo = await lerCorpo(request);
      if (!corpo.ok) return corpo.resposta;
      const b = objeto(corpo.valor) ?? {};
      const erros: Record<string, string[]> = {};
      validarNome(b.enterpriseName, erros, true);
      if (typeof b.cnpj !== 'string' || b.cnpj.length < 14 || b.cnpj.length > 18) erros.Cnpj = ['The field Cnpj must be a string with a minimum length of 14 and a maximum length of 18.'];
      // [Required] do ASP.NET recusa também a string vazia (conferido na API publicada).
      if (typeof b.phone !== 'string' || b.phone.trim() === '') erros.Phone = ['The Phone field is required.'];
      validarEmail(b.email, erros, true);
      const tipos = lerTipos(b.enterpriseTypes, erros);
      if (Object.keys(erros).length) return validacao(erros);

      const nome = typeof b.enterpriseName === 'string' ? b.enterpriseName.trim() : '';
      const cnpj = typeof b.cnpj === 'string' ? soDigitos(b.cnpj) : '';
      const phone = typeof b.phone === 'string' ? b.phone : '';
      const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
      if (nome.length < 2) return problema('INVALID_ENTERPRISE_NAME');
      if (!cnpjValido(cnpj)) return problema('INVALID_CNPJ');
      if (!telefoneValido(phone) || /[^\d\s()-]/.test(phone)) return problema('INVALID_PHONE');
      if (!emailDominio(email)) return problema('INVALID_EMAIL');
      if (!tipos || tipos.length === 0) return problema('ENTERPRISE_TYPE_REQUIRED');
      if (db.empresas.some((e) => e.cnpj === cnpj)) return problema('CNPJ_ALREADY_REGISTERED');

      const agora = agoraUtc();
      const nova: EmpresaMock = {
        enterpriseId: guidDe('e', db.proximoId++),
        enterpriseName: nome,
        cnpj,
        phone: soDigitos(phone),
        email,
        types: [...new Set(tipos)],
        active: true,
        createdAt: agora,
        updatedAt: agora,
      };
      db.empresas.push(nova);
      return HttpResponse.json(
        { enterpriseId: nova.enterpriseId },
        { status: 201, headers: { Location: `${PREFIXO}/enterprises/${nova.enterpriseId}` } },
      );
    }),
  ),

  // 4.2 Listar empresas
  rest.get(
    `${API}/enterprises`,
    comCenario(({ request }) => {
      const url = new URL(request.url);
      const erros: Record<string, string[]> = {};
      const type = url.searchParams.get('type');
      const tipo = type === null ? null : (TIPOS.find((t) => t.toLowerCase() === type.toLowerCase()) ?? null);
      if (type !== null && !tipo) erros.type = [`The value '${type}' is not valid.`];
      const active = url.searchParams.get('active');
      if (active !== null && !/^(true|false)$/i.test(active)) erros.active = [`The value '${active}' is not valid.`];
      const obras = url.searchParams.getAll('constructionIds');
      obras.forEach((o, i) => {
        if (!ehGuid(o)) erros[`constructionIds[${i}]`] = [`The value '${o}' is not valid.`];
      });
      if (Object.keys(erros).length) return validacao(erros);
      const p = paginacao(url);
      if (!p.ok) return p.resposta;

      const ligadas = new Set(db.vinculos.filter((v) => obras.includes(v.constructionId)).map((v) => v.enterpriseId));
      const lista = db.empresas
        .filter((e) => !tipo || e.types.includes(tipo))
        .filter((e) => active === null || e.active === (active.toLowerCase() === 'true'))
        .filter((e) => obras.length === 0 || ligadas.has(e.enterpriseId))
        .sort((a, b) => porNome(a.enterpriseName, b.enterpriseName))
        .map((e) => ({ enterpriseId: e.enterpriseId, enterpriseName: e.enterpriseName, cnpj: e.cnpj, types: e.types, active: e.active }));
      return HttpResponse.json(paginar(lista, p.page, p.pageSize));
    }),
  ),

  // 4.3 Detalhe
  rest.get(
    `${API}/enterprises/:enterpriseId`,
    comCenario(({ params }) => {
      const id = param(params, 'enterpriseId');
      if (!ehGuid(id)) return naoEncontradoSemCorpo();
      const e = empresaPorId(id);
      return e ? HttpResponse.json(e) : problema('ENTERPRISE_NOT_FOUND');
    }),
  ),

  // 4.4 Editar dados
  rest.patch(
    `${API}/enterprises/:enterpriseId`,
    comCenario(async ({ request, params }) => {
      const id = param(params, 'enterpriseId');
      if (!ehGuid(id)) return naoEncontradoSemCorpo();
      const corpo = await lerCorpo(request);
      if (!corpo.ok) return corpo.resposta;
      const b = objeto(corpo.valor) ?? {};
      const erros: Record<string, string[]> = {};
      validarNome(b.enterpriseName, erros, false);
      validarEmail(b.email, erros, false);
      if (b.phone !== undefined && b.phone !== null && typeof b.phone !== 'string') erros.Phone = ['The Phone field is not valid.'];
      if (Object.keys(erros).length) return validacao(erros);
      const e = empresaPorId(id);
      if (!e) return problema('ENTERPRISE_NOT_FOUND');
      if (typeof b.enterpriseName === 'string' && b.enterpriseName.trim().length < 2) return problema('INVALID_ENTERPRISE_NAME');
      if (typeof b.phone === 'string' && (!telefoneValido(b.phone) || /[^\d\s()-]/.test(b.phone))) return problema('INVALID_PHONE');
      if (typeof b.email === 'string' && !emailDominio(b.email)) return problema('INVALID_EMAIL');
      if (typeof b.enterpriseName === 'string') e.enterpriseName = b.enterpriseName.trim();
      if (typeof b.phone === 'string') e.phone = soDigitos(b.phone);
      if (typeof b.email === 'string') e.email = b.email.trim().toLowerCase();
      if (Object.keys(b).length) e.updatedAt = agoraUtc();
      return new HttpResponse(null, { status: 204 });
    }),
  ),

  // 4.5 Trocar tipos
  rest.put(
    `${API}/enterprises/:enterpriseId/types`,
    comCenario(async ({ request, params }) => {
      const id = param(params, 'enterpriseId');
      if (!ehGuid(id)) return naoEncontradoSemCorpo();
      const corpo = await lerCorpo(request);
      if (!corpo.ok) return corpo.resposta;
      const erros: Record<string, string[]> = {};
      const tipos = lerTipos((objeto(corpo.valor) ?? {}).enterpriseTypes, erros);
      if (Object.keys(erros).length) return validacao(erros);
      const e = empresaPorId(id);
      if (!e) return problema('ENTERPRISE_NOT_FOUND');
      if (!tipos || tipos.length === 0) return problema('ENTERPRISE_TYPE_REQUIRED');
      e.types = [...new Set(tipos)];
      e.updatedAt = agoraUtc();
      return new HttpResponse(null, { status: 204 });
    }),
  ),

  // 4.6 Ativar / desativar
  rest.patch(
    `${API}/enterprises/:enterpriseId/status`,
    comCenario(async ({ request, params }) => {
      const id = param(params, 'enterpriseId');
      if (!ehGuid(id)) return naoEncontradoSemCorpo();
      const corpo = await lerCorpo(request);
      if (!corpo.ok) return corpo.resposta;
      const active = (objeto(corpo.valor) ?? {}).active;
      if (typeof active !== 'boolean') return validacao({ Active: ['The Active field is required.'] });
      const e = empresaPorId(id);
      if (!e) return problema('ENTERPRISE_NOT_FOUND');
      if (e.active !== active) {
        e.active = active;
        e.updatedAt = agoraUtc();
      }
      return new HttpResponse(null, { status: 204 });
    }),
  ),

  // 5.1 Obras
  rest.get(
    `${API}/constructions`,
    comCenario(({ request }) => {
      const url = new URL(request.url);
      const enterpriseId = url.searchParams.get('enterpriseId');
      if (enterpriseId !== null && !ehGuid(enterpriseId)) return validacao({ enterpriseId: [`The value '${enterpriseId}' is not valid.`] });
      const obra = idObraDaQuery(url);
      if (!obra.ok) return obra.resposta;
      const p = paginacao(url);
      if (!p.ok) return p.resposta;
      const daEmpresa = new Set(db.vinculos.filter((v) => v.enterpriseId === enterpriseId).map((v) => v.constructionId));
      const lista = db.obras
        .filter((o) => enterpriseId === null || daEmpresa.has(o.constructionId))
        .filter((o) => obra.id === null || o.constructionId === obra.id)
        .sort((a, b) => porNome(a.constructionName, b.constructionName));
      return HttpResponse.json(paginar(lista, p.page, p.pageSize));
    }),
  ),

  // Vínculo empresa ↔ obra — mesmas regras e mesma ordem de verificação do back
  // (AddEnterpriseToConstructionUseCase e WorkflowAssignmentServiceImpl):
  // 400 de validação → 404 obra → 409 já vinculada → 404 empresa → 422 empresa inativa
  // → se vierem workflowVersions, as regras do acompanhamento → 201 sem corpo.
  rest.post(
    `${API}/construction/constructions/:constructionId/enterprises`,
    comCenario(async ({ request, params }) => {
      const obraId = param(params, 'constructionId');
      if (!ehGuid(obraId)) return naoEncontradoSemCorpo();
      const corpo = await lerCorpo(request);
      if (!corpo.ok) return corpo.resposta;
      const b = objeto(corpo.valor) ?? {};
      const erros: Record<string, string[]> = {};
      if (b.enterpriseId === undefined || b.enterpriseId === null) erros.EnterpriseId = ['A empresa é obrigatória.'];
      else if (!ehGuid(b.enterpriseId)) erros['$.enterpriseId'] = ['The JSON value could not be converted to System.Nullable`1[System.Guid].'];
      validarWorkflowVersions(b.workflowVersions, erros);
      if (Object.keys(erros).length) return validacao(erros);

      const empresaId = typeof b.enterpriseId === 'string' ? b.enterpriseId : '';
      if (!db.obras.some((o) => o.constructionId === obraId)) return problema('CONSTRUCTION_NOT_FOUND');
      if (db.vinculos.some((v) => v.constructionId === obraId && v.enterpriseId === empresaId)) return problema('ENTERPRISE_ALREADY_IN_CONSTRUCTION');
      const empresa = empresaPorId(empresaId);
      if (!empresa) return problema('ENTERPRISE_NOT_FOUND');
      if (!empresa.active) return problema('ENTERPRISE_INACTIVE');

      const versoes = b.workflowVersions;
      if (Array.isArray(versoes) && versoes.length > 0) {
        const recusa = atribuirWorkflows(empresaId, obraId, versoes);
        if (recusa) return recusa;
      }

      db.vinculos.push({ enterpriseId: empresaId, constructionId: obraId });
      return new HttpResponse(null, { status: 201, headers: { Location: `${API}/constructions?enterpriseId=${empresaId}` } });
    }),
  ),
  rest.delete(
    `${API}/construction/constructions/:constructionId/enterprises/:enterpriseId`,
    comCenario(({ params }) => {
      const obraId = param(params, 'constructionId');
      const empresaId = param(params, 'enterpriseId');
      if (!ehGuid(obraId) || !ehGuid(empresaId)) return naoEncontradoSemCorpo();
      // Como no back: só confere o vínculo (obra inexistente também dá ENTERPRISE_NOT_IN_CONSTRUCTION).
      const i = db.vinculos.findIndex((v) => v.constructionId === obraId && v.enterpriseId === empresaId);
      if (i < 0) return problema('ENTERPRISE_NOT_IN_CONSTRUCTION');
      encerrarSeguidosDaObra(empresaId, obraId);
      db.vinculos.splice(i, 1);
      return new HttpResponse(null, { status: 204 });
    }),
  ),

  // 6.1 Acervo
  rest.get(
    `${API}/enterprises/:enterpriseId/archive`,
    comCenario(({ request, params }) => {
      const id = param(params, 'enterpriseId');
      if (!ehGuid(id)) return naoEncontradoSemCorpo();
      const url = new URL(request.url);
      const erros: Record<string, string[]> = {};
      const def = url.searchParams.get('documentDefinitionId');
      if (def !== null && !ehGuid(def)) erros.documentDefinitionId = [`The value '${def}' is not valid.`];
      const scope = url.searchParams.get('scope');
      if (scope !== null && !['Enterprise', 'Employee'].includes(scope)) erros.scope = [`The value '${scope}' is not valid.`];
      const status = url.searchParams.get('status');
      if (status !== null && !['Pending', 'Approved', 'Rejected', 'RevisionRequired', 'Cancelled'].includes(status)) erros.status = [`The value '${status}' is not valid.`];
      const obra = idObraDaQuery(url);
      if (!obra.ok) return obra.resposta;
      if (Object.keys(erros).length) return validacao(erros);
      if (!empresaPorId(id)) return problema('ENTERPRISE_NOT_FOUND');
      const competency = url.searchParams.get('competency');
      const ligada = obra.id !== null && db.vinculos.some((v) => v.enterpriseId === id && v.constructionId === obra.id);
      const definicoesDaObra =
        obra.id === null || !ligada ? null : new Set(usosAtuais(obra.id).flatMap((v) => v.documents.map((d) => d.documentDefinitionId)));

      const docs = db.envios.filter(
        (e) =>
          e.enterpriseId === id &&
          (def === null || e.documentDefinitionId === def) &&
          (scope === null || e.scope === scope) &&
          (status === null || e.status === status) &&
          (competency === null || e.competency === competency) &&
          (definicoesDaObra === null ? obra.id === null : definicoesDaObra.has(e.documentDefinitionId)),
      );
      const doc = (e: EnvioMock) => ({
        documentSubmissionId: e.documentSubmissionId,
        documentDefinitionId: e.documentDefinitionId,
        documentDefinitionName: e.documentDefinitionName,
        status: e.status,
        competency: e.competency,
        expiresAt: e.expiresAt,
        lastSendAt: e.lastSendAt,
      });
      const grupos: unknown[] = [];
      const daEmpresa = docs.filter((d) => d.scope === 'Enterprise');
      if (daEmpresa.length) grupos.push({ scope: 'Enterprise', employeeCpf: null, employeeName: null, documents: daEmpresa.map(doc) });
      const pessoas = new Map<string, EnvioMock[]>();
      for (const d of docs.filter((x) => x.scope === 'Employee')) {
        const chave = `${d.employeeName ?? ''}|${d.employeeCpf ?? ''}`;
        pessoas.set(chave, [...(pessoas.get(chave) ?? []), d]);
      }
      for (const lista of pessoas.values()) {
        const primeiro = lista[0];
        if (primeiro) grupos.push({ scope: 'Employee', employeeCpf: primeiro.employeeCpf, employeeName: primeiro.employeeName, documents: lista.map(doc) });
      }
      return HttpResponse.json(grupos);
    }),
  ),

  // 6.2 Link de visualização (vale 5 minutos)
  rest.get(
    `${API}/enterprises/:enterpriseId/archive/documents/:documentSubmissionId/view-url`,
    comCenario(({ params }) => {
      const id = param(params, 'enterpriseId');
      const docId = param(params, 'documentSubmissionId');
      if (!ehGuid(id) || !ehGuid(docId)) return naoEncontradoSemCorpo();
      const envio = db.envios.find((e) => e.documentSubmissionId === docId && e.enterpriseId === id);
      if (!envio) return problema('DOCUMENT_NOT_FOUND');
      if (envio.purged) return problema('DOCUMENT_PURGED');
      const expira = new Date(Date.now() + 5 * 60_000).toISOString().replace(/\.\d{3}Z$/, 'Z');
      return HttpResponse.json({ url: `https://storage.mock.local/documentos/${docId}.pdf?X-Amz-Expires=300&X-Amz-Signature=mock`, expiresAt: expira });
    }),
  ),

  // 6.3 Download em lote (.zip)
  rest.post(
    `${API}/enterprises/:enterpriseId/archive/documents/batch-download`,
    comCenario(async ({ request, params }) => {
      const id = param(params, 'enterpriseId');
      if (!ehGuid(id)) return naoEncontradoSemCorpo();
      const corpo = await lerCorpo(request);
      if (!corpo.ok) return corpo.resposta;
      const ids = (objeto(corpo.valor) ?? {}).documentSubmissionIds;
      if (!Array.isArray(ids)) return validacao({ DocumentSubmissionIds: ['The DocumentSubmissionIds field is required.'] });
      const invalidos: Record<string, string[]> = {};
      ids.forEach((v: unknown, i) => {
        if (!ehGuid(v)) invalidos[`$.documentSubmissionIds[${i}]`] = ['The JSON value could not be converted to System.Guid.'];
      });
      if (Object.keys(invalidos).length) return validacao(invalidos);
      const unicos = [...new Set(ids.filter(ehGuid))];
      if (unicos.length === 0) return problema('EMPTY_BATCH');
      if (unicos.length > 50) return problema('BATCH_TOO_LARGE');
      const envios = unicos.map((d) => db.envios.find((e) => e.documentSubmissionId === d && e.enterpriseId === id));
      if (envios.some((e) => !e)) return problema('DOCUMENT_NOT_FOUND');
      const presentes = envios.filter((e): e is EnvioMock => e !== undefined);
      const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      const arquivos = presentes
        .filter((e) => !e.purged)
        .map((e) => ({ nome: `${slug(e.documentDefinitionName)}-${e.documentSubmissionId}.pdf`, conteudo: `Arquivo de demonstração do envio ${e.documentSubmissionId}.` }));
      const expurgados = presentes.filter((e) => e.purged);
      if (expurgados.length) {
        arquivos.push({
          nome: 'manifesto.txt',
          conteudo: ['Documentos que não entraram (arquivo expurgado):', ...expurgados.map((e) => `- ${e.documentDefinitionName} (${e.documentSubmissionId})`)].join('\n'),
        });
      }
      return new HttpResponse(montarZip(arquivos), {
        headers: { 'Content-Type': 'application/zip', 'Content-Disposition': "attachment; filename=documentos.zip; filename*=UTF-8''documentos.zip" },
      });
    }),
  ),

  // 7.1 Painel de pendências — uma linha por obra.
  rest.get(`${API}/pending-panel`, comCenario(({ request }) => {
    const obra = idObraDaQuery(new URL(request.url));
    if (!obra.ok) return obra.resposta;
    const linhas = painelPorObra();
    return HttpResponse.json(obra.id === null ? linhas : linhas.filter((linha) => linha.constructionId === obra.id));
  })),

  // 7.1.1 Exigências vigentes de uma obra. `situation` repetido filtra; omitido devolve as quatro.
  rest.get(
    `${API}/pending-panel/constructions/:constructionId`,
    comCenario(({ request, params }) => {
      const constructionId = param(params, 'constructionId');
      if (!ehGuid(constructionId)) return naoEncontradoSemCorpo();
      const itens = exigenciasDaObra(constructionId);
      if (!itens) return problema('CONSTRUCTION_NOT_FOUND');
      const situacoes = new URL(request.url).searchParams.getAll('situation');
      const conhecidas = new Set<SituacaoObraMock>(['Pending', 'Upcoming', 'Expired', 'Postponed']);
      const pedidas = situacoes.filter((situacao): situacao is SituacaoObraMock => conhecidas.has(situacao as SituacaoObraMock));
      return HttpResponse.json(pedidas.length > 0 ? itens.filter((item) => pedidas.includes(item.situation)) : itens);
    }),
  ),

  // 7.2 Postergar
  rest.post(
    `${API}/pending-panel/requirements/:documentSubmissionId/postpone`,
    comCenario(async ({ request, params }) => {
      const docId = param(params, 'documentSubmissionId');
      if (!ehGuid(docId)) return naoEncontradoSemCorpo();
      const corpo = await lerCorpo(request);
      if (!corpo.ok) return corpo.resposta;
      const b = objeto(corpo.valor) ?? {};
      const erros: Record<string, string[]> = {};
      const deadline = b.deadlineAt;
      if (typeof deadline !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(deadline) || Number.isNaN(Date.parse(`${deadline}T00:00:00Z`))) {
        erros.DeadlineAt = ['The DeadlineAt field must be a date in the format YYYY-MM-DD.'];
      }
      // [Required, StringLength(500)]: ausente, vazio ou só espaços dá 400.
      if (typeof b.reason !== 'string' || b.reason.trim() === '') erros.Reason = ['The Reason field is required.'];
      else if (b.reason.length > 500) erros.Reason = ['The field Reason must be a string with a maximum length of 500.'];
      if (Object.keys(erros).length || typeof deadline !== 'string') return validacao(erros);
      // PostponeRequirementUseCase: envio existe e é o mais recente do tipo (404) → já postergada →
      // só pendente ou vencida → prazo posterior a hoje (Postponement.Create). Qualquer escopo vale.
      const envio = db.envios.find((e) => e.documentSubmissionId === docId);
      const maisRecente =
        envio !== undefined &&
        !db.envios.some(
          (o) => o.enterpriseId === envio.enterpriseId && o.documentDefinitionId === envio.documentDefinitionId && o.employeeName === envio.employeeName && o.lastSendAt > envio.lastSendAt,
        );
      if (!envio || !maisRecente) return problema('REQUIREMENT_NOT_FOUND');
      const postergada = db.postergacoes.get(docId);
      if (postergada && postergada.deadlineAt >= HOJE_MOCK) return problema('REQUIREMENT_ALREADY_POSTPONED');
      const vencida = envio.expiresAt !== null && envio.expiresAt.slice(0, 10) < HOJE_MOCK;
      const pendente = envio.status === 'Pending' || envio.status === 'Rejected' || envio.status === 'Cancelled';
      if (!pendente && !(envio.status === 'Approved' && vencida)) return problema('REQUIREMENT_NOT_POSTPONABLE');
      if (deadline <= HOJE_MOCK) return problema('POSTPONEMENT_DEADLINE_IN_PAST');
      db.postergacoes.set(docId, { deadlineAt: deadline, reason: typeof b.reason === 'string' ? b.reason.trim() : undefined });
      return new HttpResponse(null, { status: 204 });
    }),
  ),

  // 7.3 Cancelar postergação
  rest.post(
    `${API}/pending-panel/requirements/:documentSubmissionId/cancel-postponement`,
    comCenario(({ params }) => {
      const docId = param(params, 'documentSubmissionId');
      if (!ehGuid(docId)) return naoEncontradoSemCorpo();
      if (!db.envios.some((e) => e.documentSubmissionId === docId)) return problema('REQUIREMENT_NOT_FOUND');
      if (!db.postergacoes.delete(docId)) return problema('REQUIREMENT_NOT_POSTPONED');
      return new HttpResponse(null, { status: 204 });
    }),
  ),
];
