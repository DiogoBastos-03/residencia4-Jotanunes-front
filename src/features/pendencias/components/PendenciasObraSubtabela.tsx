import { usePendenciasDaObra, type ExigenciaPendenteObra, type SituacaoPendencia } from '@/entities/pendencias';
import { formatDate, paths, useResultado } from '@/shared/lib';
import { strings, type StatusKey } from '@/shared/strings';
import { numeroVersao } from '@/shared/strings/pages/exigencias';
import { AsyncContent, Badge, EmptyState, Mono, SkeletonTable, Table, type TableColumn } from '@/shared/ui';

const t = strings.pages.pendencias.detalhe;

const STATUS: Record<SituacaoPendencia, StatusKey> = {
  pendente: 'pendente',
  aVencer: 'venceEmBreve',
  vencida: 'vencido',
  postergada: 'postergado',
};

const COLUNAS: readonly TableColumn<ExigenciaPendenteObra>[] = [
  { key: 'empresa', header: t.colunas.empresa, tone: 'strong', mobile: 'title', cell: (item) => item.fornecedorNome },
  { key: 'documento', header: t.colunas.documento, tone: 'soft', cell: (item) => item.documentoDefinicaoNome },
  { key: 'workflow', header: t.colunas.workflow, tone: 'soft', cell: (item) => item.workflowNome },
  {
    key: 'versao',
    header: t.colunas.versao,
    nowrap: true,
    cell: (item) => <Mono>{t.versao(numeroVersao(item.workflowVersao))}</Mono>,
  },
  { key: 'situacao', header: t.colunas.situacao, mobile: 'badge', cell: (item) => <Badge status={STATUS[item.situacao]} /> },
  { key: 'prazo', header: t.colunas.prazo, nowrap: true, cell: (item) => <Mono>{formatDate(item.prazo)}</Mono> },
];

type PendenciasObraSubtabelaProps = {
  obraId: string;
  obraNome: string;
  situacoesAtivas: readonly SituacaoPendencia[];
};

/** Exigências vigentes da obra, já filtradas pelas situações dos cards. */
export function PendenciasObraSubtabela({ obraId, obraNome, situacoesAtivas }: PendenciasObraSubtabelaProps) {
  const query = useResultado(usePendenciasDaObra(obraId, situacoesAtivas), { empty: [] });
  const comFiltro = situacoesAtivas.length > 0;

  return (
    <AsyncContent
      query={query}
      errorVariant="compact"
      skeleton={<SkeletonTable rows={3} columns={6} />}
      isEmpty={(itens) => itens.length === 0}
      empty={
        <EmptyState
          framed={false}
          className="py-8"
          title={comFiltro ? t.vazioTitle : t.vazioSemFiltroTitle}
          description={comFiltro ? t.vazioDescription : t.vazioSemFiltroDescription}
        />
      }
    >
      {(itens) => (
        <div className="bg-surface">
          <Table
            caption={t.caption(obraNome)}
            columns={COLUNAS}
            rows={itens}
            rowKey={(item) => `${item.fornecedorId}:${item.documentoDefinicaoId}:${item.workflowVersaoId}`}
            density="compact"
            action={{
              label: () => t.abrirFicha,
              describe: (item) => `${item.fornecedorNome} — ${item.workflowNome}`,
              // Sem envio não há documentos a mostrar: a exigência nunca foi enviada.
              disabled: (item) => item.envioId === null,
              to: (item) =>
                item.envioId
                  ? paths.envioDoDocumento(obraId, item.fornecedorId, item.envioId, { lista: item.workflowNome, de: 'pendencias' })
                  : paths.pendencias,
            }}
          />
        </div>
      )}
    </AsyncContent>
  );
}
