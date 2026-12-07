/**
 * Fábrica central das query keys do TanStack Query. Nada de string solta nas telas:
 * invalide por prefixo (ex.: queryKeys.fornecedores.todos) depois de cada mutação.
 * O link de visualização do acervo NÃO tem key: ele expira em 5 minutos e é pedido a cada clique.
 */
export const queryKeys = {
  health: () => ['health'] as const,
  fornecedores: {
    todos: ['fornecedores'] as const,
    lista: <F extends object>(filtros: F) => ['fornecedores', 'lista', filtros] as const,
    detalhe: (id: string) => ['fornecedores', 'detalhe', id] as const,
    /** Fornecedores de cada obra (?constructionIds=), que dão o vínculo fornecedor ↔ obra. */
    porObras: (obraIds: readonly string[]) => ['fornecedores', 'porObras', obraIds] as const,
  },
  obras: {
    todos: ['obras'] as const,
    lista: <F extends object>(filtros: F) => ['obras', 'lista', filtros] as const,
  },
  /** Listas de exigências (workflows). Tudo sob ['listas']: uma versão nova invalida lista, ficha, versões e obras. */
  listas: {
    todos: ['listas'] as const,
    lista: <F extends object>(filtros: F) => ['listas', 'lista', filtros] as const,
    detalhe: (id: number) => ['listas', 'detalhe', id] as const,
    versoes: (id: number) => ['listas', 'versoes', id] as const,
    daObra: (obraId: string) => ['listas', 'daObra', obraId] as const,
    /** Prefixo de `daEmpresaNaObra`: invalida a lista de qualquer empresa em qualquer obra. */
    daEmpresaNaObraTodos: ['listas', 'daEmpresaNaObra'] as const,
    daEmpresaNaObra: (obraId: string, empresaId: string) => ['listas', 'daEmpresaNaObra', obraId, empresaId] as const,
  },
  tiposDocumento: {
    todos: ['tiposDocumento'] as const,
    /** `obraGlobal` separa o catálogo inteiro (`null`) do filtrado pela barra. */
    lista: (obraGlobal: string | null = null) => ['tiposDocumento', 'lista', obraGlobal] as const,
    detalhe: (id: string) => ['tiposDocumento', 'detalhe', id] as const,
    arquivoExemplo: (definicaoId: string, exemploId: string) => ['tiposDocumento', 'arquivoExemplo', definicaoId, exemploId] as const,
  },
  formatos: () => ['formatos'] as const,
  statusScore: () => ['statusScore'] as const,
  acervo: {
    todos: ['acervo'] as const,
    doFornecedor: <F extends object>(fornecedorId: string, filtros: F) => ['acervo', fornecedorId, filtros] as const,
  },
  pendencias: {
    todos: ['pendencias'] as const,
    /** `obraGlobal` null é o painel de todas as obras. */
    painel: (obraGlobal: string | null = null) => ['pendencias', 'painel', obraGlobal] as const,
    /** Exigências de uma obra. `situacoes` na ordem dos cards (vazia = as quatro). */
    daObra: (obraId: string, situacoes: readonly string[]) => ['pendencias', 'obra', obraId, situacoes] as const,
  },
  /** Decisão de versões de documento. As opções de reprovação mudam pouco; a tela pede só as ativas. */
  analise: {
    opcoesReprovacao: ['analise', 'opcoesReprovacao'] as const,
  },
  /** Envios de formulário de uma empresa numa obra. A ordenação entra na key: o cursor não atravessa uma troca de ordem. */
  envios: {
    todos: ['envios'] as const,
    daEmpresa: (obraId: string, empresaId: string, ordenacao: { ordenarPor: string; direcao: string }) =>
      ['envios', 'empresa', obraId, empresaId, ordenacao] as const,
    documentos: (envioId: string) => ['envios', 'documentos', envioId] as const,
    /** O cursor não atravessa documento: outra linha recomeça na primeira página. */
    versoes: (documentoId: string) => ['envios', 'versoes', documentoId] as const,
    arquivo: (versaoId: string) => ['envios', 'arquivo', versaoId] as const,
    envioDoDocumento: (documentoId: string) => ['envios', 'envioDoDocumento', documentoId] as const,
  },
} as const;
