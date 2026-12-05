import { useState } from 'react';
import { CheckCircleIcon, ChevronDownIcon, ChevronRightIcon } from '@heroicons/react/24/outline';
import {
  contagemDaSituacao,
  situacoesCanonicas,
  usePainelPendencias,
  type LinhaPendencias,
  type SituacaoPendencia,
} from '@/entities/pendencias';
import { PendenciasObraSubtabela } from '@/features/pendencias';
import { useDocumentTitle, useResultado } from '@/shared/lib';
import { strings } from '@/shared/strings';
import {
  AsyncContent,
  Button,
  EmptyState,
  Icon,
  Inline,
  Metric,
  MetricStrip,
  Mono,
  PageHeader,
  SkeletonMetricStrip,
  SkeletonTable,
  Stack,
  Table,
  Text,
  type TableColumn,
  type Tone,
} from '@/shared/ui';

const t = strings.pages.pendencias;

const numero = (n: number) => <Mono className={n === 0 ? 'text-ink-4' : undefined}>{n}</Mono>;

const CARDS: readonly { situacao: SituacaoPendencia; label: string; tone?: Tone }[] = [
  { situacao: 'pendente', label: t.totais.pendentes, tone: 'warn' },
  { situacao: 'aVencer', label: t.totais.aVencer, tone: 'pending' },
  { situacao: 'vencida', label: t.totais.vencidas, tone: 'danger' },
  { situacao: 'postergada', label: t.totais.postergadas },
];

/**
 * GET /pending-panel: uma linha por obra com exigência vigente. O clique abre as exigências
 * daquela obra (GET /pending-panel/constructions/{id}), filtradas pelos cards.
 */
export function PendenciasPage() {
  useDocumentTitle(t.title);
  const query = useResultado(usePainelPendencias(), { empty: [] });
  const [situacoesAtivas, setSituacoesAtivas] = useState<readonly SituacaoPendencia[]>([]);
  const [obrasAbertas, setObrasAbertas] = useState<ReadonlySet<string>>(() => new Set());

  function alternarSituacao(situacao: SituacaoPendencia) {
    setSituacoesAtivas((atual) => situacoesCanonicas(atual.includes(situacao) ? atual.filter((item) => item !== situacao) : [...atual, situacao]));
  }

  function alternarObra(obraId: string) {
    setObrasAbertas((atual) => {
      const proximo = new Set(atual);
      if (proximo.has(obraId)) proximo.delete(obraId);
      else proximo.add(obraId);
      return proximo;
    });
  }

  const colunas: readonly TableColumn<LinhaPendencias>[] = [
    {
      key: 'obra',
      header: t.colunas.obra,
      tone: 'strong',
      mobile: 'title',
      cell: (linha) => {
        const aberta = obrasAbertas.has(linha.obraId);
        return (
          <button
            type="button"
            aria-expanded={aberta}
            aria-label={aberta ? t.recolher(linha.obraNome) : t.expandir(linha.obraNome)}
            onClick={() => alternarObra(linha.obraId)}
            className="focus-ring inline-flex max-w-full items-center gap-2 rounded-control text-left font-medium text-ink"
          >
            <Icon icon={aberta ? ChevronDownIcon : ChevronRightIcon} size={16} className="row-affordance" />
            <span className="min-w-0">{linha.obraNome}</span>
          </button>
        );
      },
    },
    { key: 'pendentes', header: t.colunas.pendentes, nowrap: true, cell: (linha) => numero(linha.pendentes) },
    { key: 'aVencer', header: t.colunas.aVencer, nowrap: true, cell: (linha) => numero(linha.aVencer) },
    { key: 'vencidas', header: t.colunas.vencidas, nowrap: true, cell: (linha) => numero(linha.vencidas) },
    { key: 'postergadas', header: t.colunas.postergadas, nowrap: true, cell: (linha) => numero(linha.postergadas) },
  ];

  return (
    <Stack>
      <PageHeader title={t.title} subtitle={t.subtitle} />
      <AsyncContent
        query={query}
        skeleton={
          <Stack>
            <SkeletonMetricStrip />
            <SkeletonTable rows={5} columns={5} />
          </Stack>
        }
        isEmpty={(linhas) => linhas.length === 0}
        empty={<EmptyState icon={CheckCircleIcon} title={t.vazioTitle} description={t.vazioDescription} />}
      >
        {(linhas) => {
          const soma = (situacao: SituacaoPendencia) => linhas.reduce((total, linha) => total + contagemDaSituacao(linha, situacao), 0);
          const com = (situacao: SituacaoPendencia) => linhas.filter((linha) => contagemDaSituacao(linha, situacao) > 0).length;
          const visiveis =
            situacoesAtivas.length === 0 ? linhas : linhas.filter((linha) => situacoesAtivas.some((situacao) => contagemDaSituacao(linha, situacao) > 0));
          return (
            <Stack>
              <MetricStrip>
                {CARDS.map((card) => (
                  <Metric
                    key={card.situacao}
                    label={card.label}
                    tone={card.tone}
                    value={soma(card.situacao)}
                    hint={t.totaisHint(com(card.situacao))}
                    active={situacoesAtivas.includes(card.situacao)}
                    onClick={() => alternarSituacao(card.situacao)}
                  />
                ))}
              </MetricStrip>
              {situacoesAtivas.length > 0 && (
                <Inline justify="end">
                  <Button variant="link" size="sm" onClick={() => setSituacoesAtivas([])}>
                    {t.limparFiltros}
                  </Button>
                </Inline>
              )}
              {visiveis.length === 0 ? (
                <EmptyState
                  title={t.filtroVazioTitle}
                  description={t.filtroVazioDescription}
                  action={
                    <Button variant="secondary" onClick={() => setSituacoesAtivas([])}>
                      {t.limparFiltros}
                    </Button>
                  }
                />
              ) : (
                <Table
                  caption={t.caption}
                  columns={colunas}
                  rows={visiveis}
                  rowKey={(linha) => linha.obraId}
                  expanded={{
                    isExpanded: (linha) => obrasAbertas.has(linha.obraId),
                    onToggle: (linha) => alternarObra(linha.obraId),
                    render: (linha) => (
                      <PendenciasObraSubtabela obraId={linha.obraId} obraNome={linha.obraNome} situacoesAtivas={situacoesAtivas} />
                    ),
                  }}
                />
              )}
              <Text size="support" tone="faint">
                {t.nota}
              </Text>
            </Stack>
          );
        }}
      </AsyncContent>
    </Stack>
  );
}
