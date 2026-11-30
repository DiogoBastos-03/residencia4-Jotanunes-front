import type { DocumentScope, DocumentSubmissionStatus } from '@/entities/acervo/schema';
import type { EnterpriseType } from '@/entities/fornecedor/schema';
import { DEFINICOES, EMPRESAS, FUNCIONARIOS, HOJE_MOCK, OBRAS, VINCULOS } from './fixtures';

export { HOJE_MOCK };

/**
 * Banco em memória do MSW, montado a partir de ./fixtures.ts no formato da API.
 * As mutações (cadastro, edição, postergação) vivem aqui e somem no F5.
 * As telas leem estes dados pela rede, como leriam da API real.
 */

const pad12 = (n: number) => String(n).padStart(12, '0');
/** GUIDs estáveis por família: e… empresa, c… obra, d… definição de documento, 5… envio. */
export const guidDe = (familia: 'e' | 'c' | 'd' | '5', n: number) => `${familia}0000000-0000-4000-8000-${pad12(n)}`;

export type EmpresaMock = {
  enterpriseId: string;
  enterpriseName: string;
  cnpj: string;
  phone: string;
  email: string;
  types: EnterpriseType[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ObraMock = { constructionId: string; constructionName: string };

export type EnvioMock = {
  documentSubmissionId: string;
  enterpriseId: string;
  scope: DocumentScope;
  employeeName: string | null;
  employeeCpf: string | null;
  documentDefinitionId: string;
  documentDefinitionName: string;
  status: DocumentSubmissionStatus;
  competency: string | null;
  expiresAt: string | null;
  lastSendAt: string;
  /** Arquivo removido do storage: view-url dá 410 e o lote o deixa de fora. */
  purged: boolean;
};

export type PostergacaoMock = { deadlineAt: string; reason: string | undefined };

// ——— Módulo workflow: formatos, tipos de documento, listas (workflows), versões e uso nas obras ———

export type FormatoMock = { documentFormatId: number; name: string; icon: string; type: string; active: boolean };
export type ExemploMock = { documentDefinitionExampleId: string; hash: string; previewUrl: string };
export type FaixaMock = { scoreStatusId: number; scoreStatusName: string; minScore: number; maxScore: number };

/** As mesmas faixas do seed.sql: 0–1, passo de 0,01, sem borda compartilhada. */
export const FAIXAS_SEED: readonly FaixaMock[] = [
  { scoreStatusId: 1, scoreStatusName: 'Muito baixo', minScore: 0, maxScore: 0.19 },
  { scoreStatusId: 2, scoreStatusName: 'Baixo', minScore: 0.2, maxScore: 0.39 },
  { scoreStatusId: 3, scoreStatusName: 'Medio', minScore: 0.4, maxScore: 0.59 },
  { scoreStatusId: 4, scoreStatusName: 'Alto', minScore: 0.6, maxScore: 0.79 },
  { scoreStatusId: 5, scoreStatusName: 'Excelente', minScore: 0.8, maxScore: 1 },
];

export type DefinicaoMock = {
  documentDefinitionId: string;
  name: string;
  description: string;
  maxSizeBytes: number;
  canReuse: boolean;
  expiresInDays: number | null;
  acceptedFormatIds: number[];
  createdAt: string;
  updatedAt: string;
  /** Só o GET de detalhe devolve. O seed não tem arquivo no storage. */
  examples: ExemploMock[];
  scoreGoals: FaixaMock[];
};
export type DocumentoListaMock = { documentDefinitionId: string; displayOrder: number; required: boolean };
export type WorkflowMock = { workFlowId: number; name: string; type: 'Material' | 'Servico'; createdAt: string; updatedAt: string };
export type VersaoMock = { workFlowVersionId: string; workFlowId: number; version: number; documents: DocumentoListaMock[]; createdAt: string };
/** Linha de tb_construction_workflow: a obra usa aquela versão. A versão "atual" da obra é a maior por workflow. */
export type UsoObraMock = { constructionId: string; workFlowVersionId: string };
/** Acompanhamento aberto: a empresa segue a versão. O vínculo não guarda a obra. */
export type SeguimentoMock = { enterpriseId: string; workFlowVersionId: string };

/** FNV-1a: o mesmo índice dá sempre o mesmo envio. */
function sorteio(...partes: Array<string | number>): number {
  let h = 0x811c9dc5;
  for (const c of partes.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return h;
}

function somarDias(dia: string, n: number): string {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const utc = (dia: string, hora = '10:00') => `${dia}T${hora}:00Z`;

/** Antes disto, o arquivo foi expurgado (para DOCUMENT_PURGED ser alcançável). */
const LIMITE_EXPURGO = '2024-06-01';

const ENTERPRISE = DEFINICOES.map((d, i) => ({ ...d, id: guidDe('d', i + 1) })).filter((d) => d.escopo === 'Enterprise');
const EMPLOYEE = DEFINICOES.map((d, i) => ({ ...d, id: guidDe('d', i + 1) })).filter((d) => d.escopo === 'Employee');

/**
 * Situação de cada definição de empresa para uma empresa. Sorteio fixo por (empresa, definição):
 * aprovado (válido, vencendo ou vencido), em análise, reprovado, nunca enviado, ou aprovado
 * antigo e expurgado.
 */
type Sorteada = { status: DocumentSubmissionStatus; enviadoEm: string; validade: string | null } | null;
function sortearEnvio(empresa: number, definicao: number): Sorteada {
  const r = sorteio(empresa, definicao) % 20;
  if (r < 2) return null;
  if (r === 2) return { status: 'Approved', enviadoEm: '2024-03-12', validade: somarDias(HOJE_MOCK, -400) };
  if (r < 5) return { status: 'Pending', enviadoEm: somarDias(HOJE_MOCK, -(1 + (r % 5))), validade: null };
  if (r < 7) return { status: 'Rejected', enviadoEm: somarDias(HOJE_MOCK, -(3 + r)), validade: null };
  if (r < 9) return { status: 'Approved', enviadoEm: somarDias(HOJE_MOCK, -380), validade: somarDias(HOJE_MOCK, -(5 + r)) };
  if (r < 12) return { status: 'Approved', enviadoEm: somarDias(HOJE_MOCK, -330), validade: somarDias(HOJE_MOCK, 3 + r) };
  return { status: 'Approved', enviadoEm: somarDias(HOJE_MOCK, -(20 + r * 9)), validade: somarDias(HOJE_MOCK, 60 + r * 11) };
}

function montar() {
  const empresas: EmpresaMock[] = EMPRESAS.map((e, i) => {
    const criado = utc(e.desde, '12:00');
    return {
      enterpriseId: guidDe('e', i + 1),
      enterpriseName: e.nome,
      cnpj: e.cnpj,
      phone: `813${String(2000000 + i * 7919).slice(-7)}`,
      email: `contato@${e.dominio}`,
      types: [e.tipo],
      active: !e.bloqueada,
      createdAt: criado,
      updatedAt: criado,
    };
  });
  const obras: ObraMock[] = OBRAS.map((nome, i) => ({ constructionId: guidDe('c', i + 1), constructionName: nome }));
  const vinculos = VINCULOS.flatMap(([e, c]) => {
    const empresa = empresas[e];
    const obra = obras[c];
    return empresa && obra ? [{ enterpriseId: empresa.enterpriseId, constructionId: obra.constructionId }] : [];
  });

  let seq = 0;
  const envios: EnvioMock[] = [];
  empresas.forEach((empresa, i) => {
    ENTERPRISE.forEach((def, j) => {
      const s = sortearEnvio(i, j);
      if (!s) return;
      envios.push({
        documentSubmissionId: guidDe('5', ++seq),
        enterpriseId: empresa.enterpriseId,
        scope: 'Enterprise',
        employeeName: null,
        employeeCpf: null,
        documentDefinitionId: def.id,
        documentDefinitionName: def.nome,
        status: s.status,
        competency: null,
        expiresAt: s.validade ? utc(s.validade, '00:00') : null,
        lastSendAt: utc(s.enviadoEm),
        purged: s.enviadoEm < LIMITE_EXPURGO,
      });
    });
    // Documentos de funcionário só nas empresas de serviço.
    if (!empresa.types.includes('Servico')) return;
    FUNCIONARIOS.slice(0, 2 + (i % 4)).forEach((nome, k) => {
      EMPLOYEE.forEach((def, j) => {
        const r = sorteio(i, k, j, 'func') % 10;
        const enviadoEm = somarDias(HOJE_MOCK, -(2 + r * 7));
        envios.push({
          documentSubmissionId: guidDe('5', ++seq),
          enterpriseId: empresa.enterpriseId,
          scope: 'Employee',
          employeeName: nome,
          employeeCpf: `***.${String(100 + ((i * 37 + k * 11) % 900))}.${String(100 + ((i * 53 + k * 7) % 900))}-**`,
          documentDefinitionId: def.id,
          documentDefinitionName: def.nome,
          status: r < 6 ? 'Approved' : r < 8 ? 'Pending' : 'Rejected',
          competency: enviadoEm.slice(0, 7),
          expiresAt: r < 6 ? utc(somarDias(HOJE_MOCK, 30 + r * 40), '00:00') : null,
          lastSendAt: utc(enviadoEm),
          purged: false,
        });
      });
    });
  });

  return { empresas, obras, vinculos, envios };
}

const FORMATOS: FormatoMock[] = [
  { documentFormatId: 1, name: 'PDF', icon: 'file-pdf', type: 'pdf', active: true },
  { documentFormatId: 2, name: 'PNG', icon: 'file-image', type: 'png', active: true },
  { documentFormatId: 3, name: 'JPEG', icon: 'file-image', type: 'jpeg', active: true },
  { documentFormatId: 4, name: 'JPG', icon: 'file-image', type: 'jpg', active: true },
];

/** Os mesmos ids do acervo (guidDe('d', n)): tipo de documento é um só no back. */
function montarWorkflow() {
  const criado = '2026-01-01T00:00:00Z';
  const definicoes: DefinicaoMock[] = DEFINICOES.map((d, i) => ({
    documentDefinitionId: guidDe('d', i + 1),
    name: d.nome,
    description: '',
    maxSizeBytes: 5 * 1024 * 1024,
    canReuse: d.escopo === 'Enterprise',
    expiresInDays: i % 3 === 0 ? null : i % 3 === 1 ? 180 : 365,
    acceptedFormatIds: d.escopo === 'Employee' ? [1, 2, 3, 4] : [1],
    createdAt: criado,
    updatedAt: criado,
    examples: [],
    scoreGoals: [...FAIXAS_SEED],
  }));
  const doc = (n: number, ordem: number, required = true): DocumentoListaMock => ({ documentDefinitionId: guidDe('d', n), displayOrder: ordem, required });
  const workflows: WorkflowMock[] = [
    { workFlowId: 1, name: 'Material padrão', type: 'Material', createdAt: criado, updatedAt: criado },
    { workFlowId: 2, name: 'Serviço padrão', type: 'Servico', createdAt: criado, updatedAt: criado },
  ];
  const versoes: VersaoMock[] = [
    { workFlowVersionId: guidDe('5', 9001), workFlowId: 1, version: 1, documents: [doc(1, 1), doc(2, 2), doc(3, 3)], createdAt: criado },
    { workFlowVersionId: guidDe('5', 9002), workFlowId: 2, version: 1, documents: [doc(1, 1), doc(3, 2), doc(4, 3), doc(6, 4), doc(8, 5), doc(9, 6, false)], createdAt: criado },
  ];
  const usos: UsoObraMock[] = [
    { constructionId: guidDe('c', 1), workFlowVersionId: guidDe('5', 9002) },
    { constructionId: guidDe('c', 1), workFlowVersionId: guidDe('5', 9001) },
    { constructionId: guidDe('c', 2), workFlowVersionId: guidDe('5', 9002) },
  ];
  return { formatos: FORMATOS, definicoes, workflows, versoes, usos };
}

const inicial = montar();
const workflow = montarWorkflow();

/** Estado mutável do mock (some no F5). */
export const db = {
  empresas: inicial.empresas,
  obras: inicial.obras,
  vinculos: inicial.vinculos,
  envios: inicial.envios,
  postergacoes: new Map<string, PostergacaoMock>(),
  proximoId: inicial.empresas.length + 1,
  formatos: workflow.formatos,
  definicoes: workflow.definicoes,
  workflows: workflow.workflows,
  versoes: workflow.versoes,
  usos: workflow.usos,
  seguidos: [] as SeguimentoMock[],
  proximoWorkflowId: 3,
  proximaVersao: 9003,
};

export type SituacaoObraMock = 'Pending' | 'Upcoming' | 'Expired' | 'Postponed';

/** Linha do detalhe da obra, no formato de GET /pending-panel/constructions/{id}. */
export type ExigenciaObraMock = {
  enterpriseId: string;
  enterpriseName: string;
  workFlowId: number;
  workFlowName: string;
  workFlowVersionId: string;
  workFlowVersion: number;
  documentDefinitionId: string;
  documentDefinitionName: string;
  documentSubmissionId: string | null;
  situation: SituacaoObraMock;
  expiresAt: string;
};

export type LinhaPainelMock = {
  constructionId: string;
  constructionName: string;
  pendingCount: number;
  upcomingCount: number;
  expiredCount: number;
  postponedCount: number;
};

/** Envio mais recente do tipo na empresa (o mock não separa envio por obra). */
function envioMaisRecente(enterpriseId: string, documentDefinitionId: string): EnvioMock | undefined {
  return db.envios
    .filter((envio) => envio.enterpriseId === enterpriseId && envio.documentDefinitionId === documentDefinitionId)
    .sort((a, b) => (a.lastSendAt < b.lastSendAt ? 1 : a.lastSendAt > b.lastSendAt ? -1 : a.documentSubmissionId < b.documentSubmissionId ? 1 : -1))[0];
}

/**
 * Exigências vigentes de uma obra. Obra inexistente → null. A classificação segue o painel do back:
 * aprovada na janela de 30 dias → a vencer; aprovada e válida → fora da lista; postergação ativa;
 * aprovada vencida → vencida; o resto → pendente.
 */
export function exigenciasDaObra(constructionId: string): ExigenciaObraMock[] | null {
  if (!db.obras.some((obra) => obra.constructionId === constructionId)) return null;
  const limite = somarDias(HOJE_MOCK, 30);
  const prazoPendente = somarDias(HOJE_MOCK, 15);
  const versoes = db.usos.flatMap((uso) => {
    if (uso.constructionId !== constructionId) return [];
    const versao = db.versoes.find((item) => item.workFlowVersionId === uso.workFlowVersionId);
    const workflow = versao ? db.workflows.find((item) => item.workFlowId === versao.workFlowId) : undefined;
    return versao && workflow ? [{ versao, workflow }] : [];
  });
  const empresas = db.vinculos.flatMap((vinculo) => {
    if (vinculo.constructionId !== constructionId) return [];
    const empresa = db.empresas.find((item) => item.enterpriseId === vinculo.enterpriseId);
    return empresa ? [empresa] : [];
  });

  const itens: ExigenciaObraMock[] = [];
  for (const empresa of empresas) {
    const escolhida = new Map<string, { workflowId: number; workflowNome: string; versao: VersaoMock; definicao: DefinicaoMock }>();
    for (const { versao, workflow } of versoes) {
      if (!empresa.types.includes(workflow.type)) continue;
      for (const documento of versao.documents) {
        const definicao = db.definicoes.find((item) => item.documentDefinitionId === documento.documentDefinitionId);
        if (!definicao) continue;
        const atual = escolhida.get(definicao.documentDefinitionId);
        const melhor =
          !atual || workflow.workFlowId < atual.workflowId || (workflow.workFlowId === atual.workflowId && versao.version < atual.versao.version);
        if (melhor) escolhida.set(definicao.documentDefinitionId, { workflowId: workflow.workFlowId, workflowNome: workflow.name, versao, definicao });
      }
    }

    for (const escolha of escolhida.values()) {
      const envio = envioMaisRecente(empresa.enterpriseId, escolha.definicao.documentDefinitionId);
      const validade = envio?.expiresAt?.slice(0, 10) ?? null;
      const postergacao = envio ? db.postergacoes.get(envio.documentSubmissionId) : undefined;
      const aprovado = envio?.status === 'Approved';
      let situation: SituacaoObraMock;
      let expiresAt: string;
      if (aprovado && validade !== null && validade >= HOJE_MOCK && validade <= limite) {
        situation = 'Upcoming';
        expiresAt = validade;
      } else if (aprovado && (validade === null || validade >= HOJE_MOCK)) {
        continue;
      } else if (postergacao && postergacao.deadlineAt >= HOJE_MOCK) {
        situation = 'Postponed';
        expiresAt = postergacao.deadlineAt;
      } else if (aprovado && validade !== null) {
        situation = 'Expired';
        expiresAt = validade;
      } else {
        situation = 'Pending';
        expiresAt = prazoPendente;
      }
      itens.push({
        enterpriseId: empresa.enterpriseId,
        enterpriseName: empresa.enterpriseName,
        workFlowId: escolha.workflowId,
        workFlowName: escolha.workflowNome,
        workFlowVersionId: escolha.versao.workFlowVersionId,
        workFlowVersion: escolha.versao.version,
        documentDefinitionId: escolha.definicao.documentDefinitionId,
        documentDefinitionName: escolha.definicao.name,
        documentSubmissionId: envio?.documentSubmissionId ?? null,
        situation,
        expiresAt,
      });
    }
  }

  return itens.sort(
    (a, b) =>
      a.expiresAt.localeCompare(b.expiresAt) ||
      a.enterpriseName.localeCompare(b.enterpriseName, 'pt-BR', { sensitivity: 'base' }) ||
      a.documentDefinitionName.localeCompare(b.documentDefinitionName, 'pt-BR', { sensitivity: 'base' }) ||
      a.documentDefinitionId.localeCompare(b.documentDefinitionId),
  );
}

/** Uma linha por obra que tenha ao menos uma exigência em aberto. */
export function painelPorObra(): LinhaPainelMock[] {
  const linhas: LinhaPainelMock[] = [];
  for (const obra of db.obras) {
    const itens = exigenciasDaObra(obra.constructionId) ?? [];
    const conta = { pendingCount: 0, upcomingCount: 0, expiredCount: 0, postponedCount: 0 };
    for (const item of itens) {
      if (item.situation === 'Pending') conta.pendingCount += 1;
      else if (item.situation === 'Upcoming') conta.upcomingCount += 1;
      else if (item.situation === 'Expired') conta.expiredCount += 1;
      else conta.postponedCount += 1;
    }
    if (conta.pendingCount + conta.upcomingCount + conta.expiredCount + conta.postponedCount > 0) {
      linhas.push({ constructionId: obra.constructionId, constructionName: obra.constructionName, ...conta });
    }
  }
  return linhas.sort((a, b) => a.constructionName.localeCompare(b.constructionName, 'pt-BR'));
}

const STATUS_SUBMISSAO = ['Pending', 'Approved', 'Rejected', 'Cancelled', 'RevisionRequired'] as const;

export type SubmissaoWorkflowMock = {
  workflowSubmissionId: string;
  workflowName: string;
  workflowVersion: number;
  status: (typeof STATUS_SUBMISSAO)[number];
  createdAt: string;
  lastSubmittedAt: string;
};

/**
 * Formulários já enviados pela empresa nesta obra. Os dois existem e não há vínculo → lista vazia.
 * A obra que abre primeiro na lista (Centro Clínico, índice 4) tem 25 envios, para o scroll passar de uma página.
 */
export function submissoesDaEmpresa(constructionId: string, enterpriseId: string): SubmissaoWorkflowMock[] {
  const ligada = db.vinculos.some((vinculo) => vinculo.constructionId === constructionId && vinculo.enterpriseId === enterpriseId);
  if (!ligada || db.workflows.length === 0) return [];
  const quantidade = constructionId === guidDe('c', 5) ? 25 : sorteio(constructionId, enterpriseId, 'qtd') % 5;
  const itens: SubmissaoWorkflowMock[] = [];
  for (let i = 0; i < quantidade; i++) {
    const workflow = db.workflows[i % db.workflows.length];
    if (!workflow) continue;
    const versao = db.versoes.filter((item) => item.workFlowId === workflow.workFlowId).sort((a, b) => b.version - a.version)[0];
    const diaCriacao = somarDias(HOJE_MOCK, -(30 - (i % 25)));
    const diaEnvio = somarDias(diaCriacao, i % 4);
    const hora = String(8 + (i % 10)).padStart(2, '0');
    const marca = sorteio(constructionId, enterpriseId, i).toString(16).padStart(8, '0');
    itens.push({
      workflowSubmissionId: `a8000000-0000-4000-8000-${marca}${String(i + 1).padStart(4, '0')}`,
      workflowName: workflow.name,
      workflowVersion: versao?.version ?? 1,
      status: STATUS_SUBMISSAO[i % STATUS_SUBMISSAO.length] ?? 'Pending',
      createdAt: `${diaCriacao}T10:00:00`,
      lastSubmittedAt: `${diaEnvio}T${hora}:05:00`,
    });
  }
  return itens;
}

const OBSERVACAO_COLUNAS = JSON.stringify([
  { nmColumn: 'cpf', observation: 'CPF 103.594.565-70 é válido.' },
  { nmColumn: 'rg', observation: 'RG RA-320008966455 é inválido.' },
  { nmColumn: 'nome', observation: 'Valor informado: ADSON LUÍS RODRIGUES DE ALMEIDA. Sem validação algorítmica.' },
]);

type IaDocumentoMock = {
  tokensUsed: number;
  observation: string;
  score: number;
  scoreStatus: { scoreStatusId: number; name: string; minScore: number; maxScore: number } | null;
};

export type DocumentoEnvioMock = {
  documentSubmissionId: string;
  documentDefinitionId: string;
  workflowVersionDocumentId: string;
  workflowSubmissionId: string;
  expiresAt: string | null;
  createdAt: string;
  lastSendAt: string;
  deadlineAt: string | null;
  reason: string | null;
  requestedBy: string | null;
  version: {
    documentSubmissionVersionId: string;
    status: (typeof STATUS_SUBMISSAO)[number];
    isCurrent: boolean;
    createdAt: string;
    ia: IaDocumentoMock | null;
  } | null;
};

function acharSubmissao(workflowSubmissionId: string): SubmissaoWorkflowMock | undefined {
  for (const vinculo of db.vinculos) {
    const achada = submissoesDaEmpresa(vinculo.constructionId, vinculo.enterpriseId).find((item) => item.workflowSubmissionId === workflowSubmissionId);
    if (achada) return achada;
  }
  return undefined;
}

const ID_DOCUMENTO = /^d([0-3])000000-0000-4000-8000-([0-9a-f]{12})$/i;
const ID_VERSAO = /^e([123])([0-9a-f]{6})-0000-4000-8000-([0-9a-f]{12})$/i;

/** `d{n}000000-…-{cauda}`. n=0 existe e não tem versão; 1, 2 e 3 são os documentos do envio. */
function documentoPelaId(documentSubmissionId: string): { n: number; cauda: string; envio: SubmissaoWorkflowMock } | null {
  const match = ID_DOCUMENTO.exec(documentSubmissionId);
  if (!match?.[1] || !match[2]) return null;
  const envio = acharSubmissao(`a8000000-0000-4000-8000-${match[2].toLowerCase()}`);
  if (!envio) return null;
  return { n: Number(match[1]), cauda: match[2].toLowerCase(), envio };
}

function idVersao(n: number, indice: number, cauda: string): string {
  return `e${n}${indice.toString(16).padStart(6, '0')}-0000-4000-8000-${cauda}`;
}

function criadaEmVersao(envio: SubmissaoWorkflowMock, indice: number): string {
  const dia = somarDias(envio.lastSubmittedAt.slice(0, 10), -indice);
  const hora = envio.lastSubmittedAt.slice(11, 16);
  return `${dia}T${hora}:00`;
}

function faixaDoScore(score: number) {
  const faixa = FAIXAS_SEED.find((item) => score >= item.minScore && score <= item.maxScore);
  return faixa ? { scoreStatusId: faixa.scoreStatusId, name: faixa.scoreStatusName, minScore: faixa.minScore, maxScore: faixa.maxScore } : null;
}

function cascaDocumento(envio: SubmissaoWorkflowMock, n: 1 | 2 | 3, cauda: string): Omit<DocumentoEnvioMock, 'version'> {
  const comum = {
    documentSubmissionId: `d${n}000000-0000-4000-8000-${cauda}`,
    documentDefinitionId: guidDe('d', n),
    workflowVersionDocumentId: guidDe('5', 9100 + n),
    workflowSubmissionId: envio.workflowSubmissionId,
    createdAt: envio.createdAt,
    lastSendAt: envio.lastSubmittedAt,
  };
  if (n === 2) return { ...comum, expiresAt: envio.lastSubmittedAt, deadlineAt: null, reason: null, requestedBy: null };
  if (n === 3) {
    return {
      ...comum,
      expiresAt: null,
      deadlineAt: envio.lastSubmittedAt,
      reason: 'A segunda página está ilegível.',
      requestedBy: 'Analista',
    };
  }
  return { ...comum, expiresAt: null, deadlineAt: null, reason: null, requestedBy: null };
}

function iaDaVersao(n: 1 | 2 | 3, indice: number): IaDocumentoMock | null {
  if (n === 2) return null;
  if (indice === 0) {
    if (n === 1) return { tokensUsed: 1200, observation: OBSERVACAO_COLUNAS, score: 0.45, scoreStatus: faixaDoScore(0.45) };
    return { tokensUsed: 860, observation: 'Valor informado sem colunas identificadas.', score: 0.82, scoreStatus: faixaDoScore(0.82) };
  }
  if (indice % 5 === 0) return null;
  if (indice === 7) return { tokensUsed: 400, observation: 'Score fora das faixas deste tipo.', score: 0.55, scoreStatus: null };
  const score = Number(((indice % 10) / 10).toFixed(2));
  return { tokensUsed: 200 + indice, observation: `Análise da versão anterior ${indice}.`, score, scoreStatus: faixaDoScore(score) };
}

function versaoNoIndice(envio: SubmissaoWorkflowMock, n: 1 | 2 | 3, indice: number, cauda: string): NonNullable<DocumentoEnvioMock['version']> {
  const status = indice === 0 ? (n === 1 ? envio.status : n === 2 ? 'Approved' : 'RevisionRequired') : (STATUS_SUBMISSAO[indice % STATUS_SUBMISSAO.length] ?? 'Pending');
  return {
    documentSubmissionVersionId: idVersao(n, indice, cauda),
    status,
    isCurrent: indice === 0,
    createdAt: indice === 0 ? envio.lastSubmittedAt : criadaEmVersao(envio, indice),
    ia: iaDaVersao(n, indice),
  };
}

const TOTAL_VERSOES = { 1: 25, 2: 1, 3: 3 } as const;

/**
 * Versões do documento, da mais nova para a mais antiga.
 * Documento que não é d0–d3 de um envio gerado → null (404).
 * d0 de um envio gerado existe e volta lista vazia.
 */
export function versoesDoDocumento(documentSubmissionId: string): DocumentoEnvioMock[] | null {
  const achado = documentoPelaId(documentSubmissionId);
  if (!achado) return null;
  if (achado.n === 0) return [];
  const n = achado.n as 1 | 2 | 3;
  const casca = cascaDocumento(achado.envio, n, achado.cauda);
  return Array.from({ length: TOTAL_VERSOES[n] }, (_, indice) => ({ ...casca, version: versaoNoIndice(achado.envio, n, indice, achado.cauda) }));
}

/**
 * A versão vigente é `e{n}000000-…`. As antigas trocam os 6 hex seguintes pelo índice.
 * GUID fora desse formato, ou além da quantidade daquele documento, não existe.
 */
export function versaoDeDocumentoExiste(documentSubmissionVersionId: string): boolean {
  const match = ID_VERSAO.exec(documentSubmissionVersionId);
  if (!match?.[1] || !match[2] || !match[3]) return false;
  const n = Number(match[1]);
  const indice = Number.parseInt(match[2], 16);
  const versoes = versoesDoDocumento(`d${n}000000-0000-4000-8000-${match[3].toLowerCase()}`);
  const versao = versoes?.[indice];
  return versao?.version?.documentSubmissionVersionId.toLowerCase() === documentSubmissionVersionId.toLowerCase();
}

/**
 * Documentos do envio, no formato do GET …/submissions/{id}/documents.
 * Envio que o sorteio não gerou → null (404). Sempre três linhas: com análise em colunas,
 * sem análise e com texto puro mais o pedido de reenvio. Cada linha é a versão vigente do histórico.
 */
export function documentosDoEnvio(workflowSubmissionId: string): DocumentoEnvioMock[] | null {
  const envio = acharSubmissao(workflowSubmissionId);
  if (!envio) return null;
  const cauda = workflowSubmissionId.slice(-12);
  return [1, 2, 3].flatMap((n) => {
    const atual = versoesDoDocumento(`d${n}000000-0000-4000-8000-${cauda}`)?.[0];
    return atual ? [atual] : [];
  });
}
