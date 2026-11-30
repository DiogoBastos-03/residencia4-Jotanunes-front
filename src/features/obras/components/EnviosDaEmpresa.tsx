import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDownIcon, ChevronRightIcon, ClipboardDocumentListIcon } from '@heroicons/react/24/outline';
import {
  ORDENACAO_PADRAO,
  useEnviosDaEmpresa,
  type DirecaoEnvios,
  type EnvioFormulario,
  type OrdenarEnviosPor,
  type SituacaoEnvio,
} from '@/entities/envios';
import { ApiError } from '@/shared/api';
import { formatDate, useResultado } from '@/shared/lib';
import { strings, type StatusKey } from '@/shared/strings';
import { numeroVersao } from '@/shared/strings/pages/exigencias';
import { AsyncContent, Badge, EmptyState, ErrorState, FilterBar, Icon, Inline, Mono, SkeletonTable, Stack, Table, Text, type TableColumn } from '@/shared/ui';
import { DocumentosDoEnvio } from './DocumentosDoEnvio';

const t = strings.pages.obra.fornecedores.envios;

const STATUS: Record<SituacaoEnvio, StatusKey> = {
  pendente: 'pendente',
  aprovado: 'aprovado',
  reprovado: 'reprovado',
  cancelado: 'cancelado',
  revisaoSolicitada: 'revisaoSolicitada',
};

function colunasDoEnvio(aberta: string | null, alternar: (id: string) => void): readonly TableColumn<EnvioFormulario>[] {
  return [
    {
      key: 'formulario',
      header: t.colunas.formulario,
      tone: 'strong',
      mobile: 'title',
      cell: (item) => {
        const aberto = aberta === item.id;
        return (
          <button
            type="button"
            aria-expanded={aberto}
            aria-label={aberto ? t.recolher(item.workflowNome) : t.expandir(item.workflowNome)}
            onClick={() => alternar(item.id)}
            className="focus-ring inline-flex max-w-full items-center gap-2 rounded-control text-left font-medium text-ink"
          >
            <Icon icon={aberto ? ChevronDownIcon : ChevronRightIcon} size={16} className="row-affordance" />
            <span className="min-w-0">{item.workflowNome}</span>
          </button>
        );
      },
    },
    { key: 'versao', header: t.colunas.versao, nowrap: true, cell: (item) => <Mono>{t.versao(numeroVersao(item.workflowVersao))}</Mono> },
    { key: 'situacao', header: t.colunas.situacao, mobile: 'badge', cell: (item) => <Badge status={STATUS[item.situacao]} /> },
    { key: 'criacao', header: t.colunas.criacao, nowrap: true, cell: (item) => <Mono>{formatDate(item.criadoEm, 'dateTime')}</Mono> },
    { key: 'ultimoEnvio', header: t.colunas.ultimoEnvio, nowrap: true, cell: (item) => <Mono>{formatDate(item.ultimoEnvioEm, 'dateTime')}</Mono> },
  ];
}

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

/** Formulários que a empresa já enviou nesta obra. A linha abre os documentos; a ordenação recomeça a lista. */
export function EnviosDaEmpresa({ obraId, empresaId, empresaNome }: EnviosDaEmpresaProps) {
  const [ordenacao, setOrdenacao] = useState(ORDENACAO_PADRAO);
  const [aberto, setAberto] = useState<string | null>(null);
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

  function alternar(id: string) {
    setAberto((atual) => (atual === id ? null : id));
  }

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
              columns={colunasDoEnvio(aberto, alternar)}
              rows={lista}
              rowKey={(item) => item.id}
              density="compact"
              expanded={{
                isExpanded: (item) => aberto === item.id,
                onToggle: (item) => alternar(item.id),
                render: (item) => <DocumentosDoEnvio envioId={item.id} formularioNome={item.workflowNome} />,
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
