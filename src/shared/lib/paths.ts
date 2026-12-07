import { PARAM_ORIGEM, serializarOrigem, type Origem } from './origem';

function comOrigem(caminho: string, origem?: Origem): string {
  return origem && origem.tipo !== 'fila' ? `${caminho}?${PARAM_ORIGEM}=${encodeURIComponent(serializarOrigem(origem))}` : caminho;
}

/** Endereços das rotas. Use estas funções em vez de montar URL à mão. */
export const paths = {
  visaoGeral: '/',
  fila: '/fila',
  /** Análise de um documento da empresa, lembrando de onde veio. */
  analise: (id: string, origem?: Origem) => comOrigem(`/fila/${id}`, origem),
  /** Envio de documentos de funcionário (vários arquivos), lembrando de onde veio. */
  envio: (id: string, origem?: Origem) => comOrigem(`/fila/envio/${id}`, origem),
  obras: '/obras',
  obra: (id: string, aba?: string) => (aba ? `/obras/${id}?aba=${aba}` : `/obras/${id}`),
  /** Documentos de um formulário enviado. `lista` é o nome para o título; `de` diz para onde o voltar leva. */
  envioDaObra: (obraId: string, empresaId: string, envioId: string, opcoes: { lista?: string; de?: 'pendencias' } = {}) => {
    const query = new URLSearchParams();
    if (opcoes.lista) query.set('lista', opcoes.lista);
    if (opcoes.de) query.set('de', opcoes.de);
    const busca = query.toString();
    return `/obras/${obraId}/fornecedores/${empresaId}/envios/${envioId}${busca ? `?${busca}` : ''}`;
  },
  /** A mesma página, a partir de um documento enviado (o painel de pendências só tem o id do documento). */
  envioDoDocumento: (obraId: string, empresaId: string, documentoId: string, opcoes: { lista?: string; de?: 'pendencias' } = {}) =>
    paths.envioDaObra(obraId, empresaId, documentoId, opcoes).replace('/envios/', '/documentos/'),
  fornecedores: '/fornecedores',
  novoFornecedor: '/fornecedores/novo',
  fornecedor: (id: string, aba?: string) => (aba ? `/fornecedores/${id}?aba=${aba}` : `/fornecedores/${id}`),
  exigencias: '/exigencias',
  novaLista: '/exigencias/nova',
  lista: (id: string | number) => `/exigencias/${id}`,
  tiposDocumento: '/tipos-de-documento',
  pendencias: '/pendencias',
  relatorios: '/relatorios',
  estados: '/_estados',
  componentes: '/_componentes',
  api: '/_api',
  /** Endereço da origem, na aba em que estava. */
  origem: (origem: Origem): string =>
    origem.tipo === 'fila' ? '/fila' : origem.tipo === 'fornecedor' ? paths.fornecedor(origem.id, origem.aba) : paths.obra(origem.id, origem.aba),
} as const;
