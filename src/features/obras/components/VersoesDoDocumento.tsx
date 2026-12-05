import { useCallback, useEffect, useRef, useState } from 'react';
import { DocumentTextIcon } from '@heroicons/react/24/outline';
import { useVersoesDoDocumento, type SituacaoEnvio, type VersaoDoDocumento } from '@/entities/envios';
import { ApiError } from '@/shared/api';
import { formatDate, useResultado } from '@/shared/lib';
import { strings, type StatusKey } from '@/shared/strings';
import { AsyncContent, Badge, Button, EmptyState, ErrorState, Mono, SkeletonTable, Stack, Table, Text, type TableColumn } from '@/shared/ui';
import { ModalArquivoDocumento } from './ModalArquivoDocumento';

const t = strings.pages.obra.fornecedores.envios.documentos;
const v = t.versoes;
const vazio = strings.common.emptyValue;

const STATUS: Record<SituacaoEnvio, StatusKey> = {
  pendente: 'pendente',
  aprovado: 'aprovado',
  reprovado: 'reprovado',
  cancelado: 'cancelado',
  revisaoSolicitada: 'revisaoSolicitada',
};

function scoreDe(item: VersaoDoDocumento): string {
  if (!item.analise) return vazio;
  return item.analise.score.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Sem análise, o traço vazio. Com score fora de faixa, o rótulo fica em branco. */
function faixaDe(item: VersaoDoDocumento): string {
  if (!item.analise) return vazio;
  return item.analise.faixa?.nome ?? '';
}

/** Dispara quando o elemento entra na tela. Fica quieto enquanto `ativo` é falso. */
function useAoEntrarNaTela(ativo: boolean, aoEntrar: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const callback = useRef(aoEntrar);
  callback.current = aoEntrar;
  useEffect(() => {
    const el = ref.current;
    if (!el || !ativo) return;
    const obs = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) callback.current();
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, [ativo]);
  return ref;
}

type VersoesDoDocumentoProps = {
  documentoId: string;
  enviadoEm: string;
};

/** Histórico do documento, da mais nova para a mais antiga. O scroll pede a página seguinte com o mesmo limite. */
export function VersoesDoDocumento({ documentoId, enviadoEm }: VersoesDoDocumentoProps) {
  const infinita = useVersoesDoDocumento(documentoId);
  const itens = infinita.data?.pages.flatMap((pagina) => pagina.itens);
  const resultado = useResultado({
    data: itens,
    error: itens === undefined ? infinita.error : null,
    isPending: infinita.isPending,
    refetch: () => infinita.refetch(),
  });
  const [arquivo, setArquivo] = useState<string | null>(null);
  const quando = formatDate(enviadoEm, 'dateTime');

  const pedirMais = useCallback(() => {
    if (!infinita.hasNextPage || infinita.isFetchingNextPage || infinita.isFetchNextPageError) return;
    void infinita.fetchNextPage();
  }, [infinita]);
  const seguir = Boolean(infinita.hasNextPage) && !infinita.isFetchingNextPage && !infinita.isFetchNextPageError;
  const sentinela = useAoEntrarNaTela(seguir, pedirMais);

  const colunas: readonly TableColumn<VersaoDoDocumento>[] = [
    { key: 'criadaEm', header: v.colunas.criadaEm, tone: 'strong', mobile: 'title', nowrap: true, cell: (item) => <Mono>{formatDate(item.criadaEm, 'dateTime')}</Mono> },
    {
      key: 'vigente',
      header: v.colunas.vigente,
      nowrap: true,
      cell: (item) =>
        item.vigente ? (
          <span className="rounded-badge bg-ok-bg px-1.5 py-0.5 text-label font-medium text-ok">{v.vigente}</span>
        ) : (
          <Text as="span" size="support" tone="muted">
            {v.historico}
          </Text>
        ),
    },
    { key: 'situacao', header: v.colunas.situacao, mobile: 'badge', cell: (item) => <Badge status={STATUS[item.situacao]} /> },
    { key: 'score', header: v.colunas.score, nowrap: true, cell: (item) => <Mono>{scoreDe(item)}</Mono> },
    { key: 'faixa', header: v.colunas.faixa, cell: (item) => faixaDe(item) },
    {
      key: 'acoes',
      header: v.colunas.acoes,
      nowrap: true,
      cell: (item) => (
        <Button size="sm" variant="tertiary" onClick={() => setArquivo(item.id)}>
          {t.verArquivo}
        </Button>
      ),
    },
  ];

  return (
    <>
      <AsyncContent
        query={resultado}
        errorVariant="compact"
        skeleton={<SkeletonTable rows={3} columns={6} />}
        isEmpty={(lista) => lista.length === 0}
        empty={<EmptyState icon={DocumentTextIcon} title={v.vazioTitle} description={v.vazioDescription} framed={false} className="py-8" />}
      >
        {(lista) => (
          <Stack gap="sm" className="bg-surface">
            {lista[0] && (
              <Text size="support" tone="muted">
                {v.motivo(lista[0].motivo ?? vazio, lista[0].pedidoPor ?? vazio)}
              </Text>
            )}
            <Table caption={v.caption(quando)} columns={colunas} rows={lista} rowKey={(item) => item.id} density="compact" rowClick={false} />
            {infinita.isFetchingNextPage && (
              <Text size="support" tone="muted" role="status">
                {v.carregandoMais}
              </Text>
            )}
            {infinita.isFetchNextPageError && (
              <ErrorState
                variant="compact"
                description={infinita.error instanceof ApiError ? infinita.error.mensagem : undefined}
                onRetry={() => void infinita.fetchNextPage()}
              />
            )}
            <div ref={sentinela} className="h-px" aria-hidden />
          </Stack>
        )}
      </AsyncContent>
      <ModalArquivoDocumento versaoId={arquivo} onClose={() => setArquivo(null)} />
    </>
  );
}
