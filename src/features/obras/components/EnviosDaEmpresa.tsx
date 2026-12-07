import { useCallback, useEffect, useRef, useState } from 'react';
import { ClipboardDocumentListIcon } from '@heroicons/react/24/outline';
import {
  ORDENACAO_PADRAO,
  useEnviosDaEmpresa,
  type DirecaoEnvios,
  type EnvioFormulario,
  type OrdenarEnviosPor,
  type SituacaoEnvio,
} from '@/entities/envios';
import { ApiError } from '@/shared/api';
import { formatDate, paths, useResultado } from '@/shared/lib';
import { strings, type StatusKey } from '@/shared/strings';
import { numeroVersao } from '@/shared/strings/pages/exigencias';
import { AsyncContent, Badge, EmptyState, ErrorState, FilterBar, Inline, Mono, SkeletonTable, Stack, Table, Text, type TableColumn } from '@/shared/ui';

const t = strings.pages.obra.fornecedores.envios;

const STATUS: Record<SituacaoEnvio, StatusKey> = {
  pendente: 'pendente',
  aprovado: 'aprovado',
  reprovado: 'reprovado',
  cancelado: 'cancelado',
  revisaoSolicitada: 'revisaoSolicitada',
};

const COLUNAS: readonly TableColumn<EnvioFormulario>[] = [
  { key: 'formulario', header: t.colunas.formulario, tone: 'strong', mobile: 'title', cell: (item) => item.workflowNome },
  { key: 'versao', header: t.colunas.versao, nowrap: true, cell: (item) => <Mono>{t.versao(numeroVersao(item.workflowVersao))}</Mono> },
  { key: 'situacao', header: t.colunas.situacao, mobile: 'badge', cell: (item) => <Badge status={STATUS[item.situacao]} /> },
  { key: 'criacao', header: t.colunas.criacao, nowrap: true, cell: (item) => <Mono>{formatDate(item.criadoEm, 'dateTime')}</Mono> },
  { key: 'ultimoEnvio', header: t.colunas.ultimoEnvio, nowrap: true, cell: (item) => <Mono>{formatDate(item.ultimoEnvioEm, 'dateTime')}</Mono> },
];

/** Dispara quando o elemento entra na tela. Fica quieto enquanto `ativo` é falso, para não pedir a próxima página no meio de uma busca. */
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

type EnviosDaEmpresaProps = {
  obraId: string;
  empresaId: string;
  empresaNome: string;
};

/** Formulários que a empresa já enviou nesta obra. A linha abre a página dos documentos; a ordenação recomeça a lista. */
export function EnviosDaEmpresa({ obraId, empresaId, empresaNome }: EnviosDaEmpresaProps) {
  const [ordenacao, setOrdenacao] = useState(ORDENACAO_PADRAO);
  const infinita = useEnviosDaEmpresa(obraId, empresaId, ordenacao);
  const itens = infinita.data?.pages.flatMap((pagina) => pagina.itens);
  const resultado = useResultado({
    data: itens,
    error: itens === undefined ? infinita.error : null,
    isPending: infinita.isPending,
    refetch: () => infinita.refetch(),
  });

  const pedirMais = useCallback(() => {
    if (!infinita.hasNextPage || infinita.isFetchingNextPage || infinita.isFetchNextPageError) return;
    void infinita.fetchNextPage();
  }, [infinita]);
  const seguir = Boolean(infinita.hasNextPage) && !infinita.isFetchingNextPage && !infinita.isFetchNextPageError;
  const sentinela = useAoEntrarNaTela(seguir, pedirMais);

  return (
    <Stack gap="sm">
      <Inline>
        <FilterBar
          label={t.ordenarPor}
          value={ordenacao.ordenarPor}
          onChange={(ordenarPor: OrdenarEnviosPor) => setOrdenacao((atual) => ({ ...atual, ordenarPor }))}
          options={[
            { value: 'ultimoEnvio', label: t.campos.ultimoEnvio },
            { value: 'criacao', label: t.campos.criacao },
            { value: 'situacao', label: t.campos.situacao },
          ]}
        />
        <FilterBar
          label={t.direcao}
          value={ordenacao.direcao}
          onChange={(direcao: DirecaoEnvios) => setOrdenacao((atual) => ({ ...atual, direcao }))}
          options={[
            { value: 'desc', label: t.direcoes.desc },
            { value: 'asc', label: t.direcoes.asc },
          ]}
        />
      </Inline>
      <AsyncContent
        query={resultado}
        errorVariant="compact"
        skeleton={<SkeletonTable rows={4} columns={5} />}
        isEmpty={(lista) => lista.length === 0}
        empty={<EmptyState icon={ClipboardDocumentListIcon} title={t.vazioTitle} description={t.vazioDescription} framed={false} className="py-8" />}
      >
        {(lista) => (
          <Stack gap="sm">
            <Table
              caption={t.caption(empresaNome)}
              columns={COLUNAS}
              rows={lista}
              rowKey={(item) => item.id}
              density="compact"
              action={{
                label: () => t.abrir,
                describe: (item) => item.workflowNome,
                to: (item) => paths.envioDaObra(obraId, empresaId, item.id, { lista: item.workflowNome }),
              }}
            />
            {infinita.isFetchingNextPage && (
              <Text size="support" tone="muted" role="status">
                {t.carregandoMais}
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
    </Stack>
  );
}
