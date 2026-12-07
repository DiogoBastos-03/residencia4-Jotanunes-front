import { useEffect, useState, type ComponentProps } from 'react';
import { ChevronDownIcon, ChevronRightIcon, DocumentTextIcon } from '@heroicons/react/24/outline';
import { LIMITE_DECISOES, type DestinoDecisao } from '@/entities/analise';
import { useDocumentosDoEnvio, type DocumentoDoEnvio, type SituacaoEnvio } from '@/entities/envios';
import { useDefinicoesApi } from '@/entities/tipoDocumento';
import { formatDate, useResultado } from '@/shared/lib';
import { strings, type StatusKey } from '@/shared/strings';
import { AsyncContent, Badge, Button, CheckboxBox, EmptyState, Icon, Inline, Mono, SkeletonTable, Stack, Table, Text, type TableColumn } from '@/shared/ui';
import { ModalArquivoDocumento } from './ModalArquivoDocumento';
import { ModalDecisaoDocumento } from './ModalDecisaoDocumento';
import { ModalDetalheDocumento } from './ModalDetalheDocumento';
import { VersoesDoDocumento } from './VersoesDoDocumento';

const t = strings.pages.obra.fornecedores.envios.documentos;
const vazio = strings.common.emptyValue;

const STATUS: Record<SituacaoEnvio, StatusKey> = {
  pendente: 'pendente',
  aprovado: 'aprovado',
  reprovado: 'reprovado',
  cancelado: 'cancelado',
  revisaoSolicitada: 'revisaoSolicitada',
};

function scoreDe(item: DocumentoDoEnvio): string {
  if (!item.analise) return vazio;
  return item.analise.score.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** A decisão só vale para a versão vigente que ainda está pendente. */
function versaoPendente(item: DocumentoDoEnvio): string | null {
  if (item.situacao !== 'pendente' || item.versaoId === null) return null;
  return item.versaoId;
}

function CaixaSelecao({ label, ...rest }: { label: string } & ComponentProps<typeof CheckboxBox>) {
  return (
    <label className="inline-flex size-8 items-center justify-center" onClick={(event) => event.stopPropagation()}>
      <CheckboxBox aria-label={label} {...rest} />
    </label>
  );
}

type DocumentosDoEnvioProps = {
  envioId: string;
  formularioNome: string;
};

/** Documentos da versão vigente do envio. A linha abre o histórico; a barra decide os pendentes marcados. */
export function DocumentosDoEnvio({ envioId, formularioNome }: DocumentosDoEnvioProps) {
  const consulta = useDocumentosDoEnvio(envioId);
  const query = useResultado(consulta);
  // O catálogo inteiro, sem a obra da barra: o documento pode ser de um tipo que a obra filtrada não lista.
  const definicoes = useDefinicoesApi({ semFiltroGlobal: true });
  const nomes = new Map((definicoes.data?.itens ?? []).map((d) => [d.id, d.nome]));
  const nomeDe = (item: DocumentoDoEnvio) => nomes.get(item.definicaoId) ?? (definicoes.isPending ? t.carregandoNome : t.semNome);
  const [detalhe, setDetalhe] = useState<DocumentoDoEnvio | null>(null);
  const [arquivo, setArquivo] = useState<string | null>(null);
  const [aberto, setAberto] = useState<string | null>(null);
  const [selecionados, setSelecionados] = useState<ReadonlySet<string>>(() => new Set());
  const [destino, setDestino] = useState<DestinoDecisao | null>(null);
  const [lote, setLote] = useState<readonly string[]>([]);

  const documentos = consulta.data;
  useEffect(() => {
    if (!documentos) return;
    const validos = new Set(documentos.flatMap((item) => {
      const id = versaoPendente(item);
      return id ? [id] : [];
    }));
    setSelecionados((atual) => {
      let mudou = false;
      const proximo = new Set<string>();
      atual.forEach((id) => {
        if (validos.has(id)) proximo.add(id);
        else mudou = true;
      });
      return mudou ? proximo : atual;
    });
  }, [documentos]);

  const idsPendentes = (documentos ?? []).flatMap((item) => {
    const id = versaoPendente(item);
    return id ? [id] : [];
  });
  const todosMarcados = idsPendentes.length > 0 && idsPendentes.every((id) => selecionados.has(id));
  const algunsMarcados = !todosMarcados && idsPendentes.some((id) => selecionados.has(id));
  const podeDecidir = selecionados.size > 0 && selecionados.size <= LIMITE_DECISOES;

  function alternar(id: string) {
    setSelecionados((atual) => {
      const proximo = new Set(atual);
      if (proximo.has(id)) proximo.delete(id);
      else proximo.add(id);
      return proximo;
    });
  }

  function abrir(proximo: DestinoDecisao) {
    if (!podeDecidir) return;
    setLote([...selecionados]);
    setDestino(proximo);
  }

  function alternarLinha(id: string) {
    setAberto((atual) => (atual === id ? null : id));
  }

  const colunas: readonly TableColumn<DocumentoDoEnvio>[] = [
    {
      key: 'selecao',
      header: (
        <CaixaSelecao
          label={t.decisao.selecionarTodos}
          checked={todosMarcados}
          indeterminate={algunsMarcados}
          disabled={idsPendentes.length === 0}
          onChange={() => setSelecionados(todosMarcados ? new Set() : new Set(idsPendentes))}
        />
      ),
      mobileLabel: t.decisao.selecionar,
      width: 'w-12',
      cell: (item) => {
        const id = versaoPendente(item);
        return (
          <CaixaSelecao
            label={t.decisao.selecionarUm(nomeDe(item))}
            checked={id !== null && selecionados.has(id)}
            disabled={id === null}
            onChange={() => id && alternar(id)}
          />
        );
      },
    },
    {
      key: 'documento',
      header: t.colunas.documento,
      tone: 'strong',
      mobile: 'title',
      cell: (item) => {
        const linhaAberta = aberto === item.id;
        const nome = nomeDe(item);
        return (
          <button
            type="button"
            aria-expanded={linhaAberta}
            aria-label={linhaAberta ? t.recolher(nome) : t.expandir(nome)}
            onClick={() => alternarLinha(item.id)}
            className="focus-ring inline-flex max-w-full items-center gap-2 rounded-control text-left font-medium text-ink"
          >
            <Icon icon={linhaAberta ? ChevronDownIcon : ChevronRightIcon} size={16} className="row-affordance" />
            <span className="min-w-0">{nome}</span>
          </button>
        );
      },
    },
    { key: 'ultimoEnvio', header: t.colunas.ultimoEnvio, nowrap: true, cell: (item) => <Mono>{formatDate(item.ultimoEnvioEm, 'dateTime')}</Mono> },
    { key: 'validade', header: t.colunas.validade, nowrap: true, cell: (item) => <Mono>{item.validade ? formatDate(item.validade, 'dateTime') : vazio}</Mono> },
    { key: 'situacao', header: t.colunas.situacao, mobile: 'badge', cell: (item) => (item.situacao ? <Badge status={STATUS[item.situacao]} /> : vazio) },
    { key: 'score', header: t.colunas.score, nowrap: true, cell: (item) => <Mono>{scoreDe(item)}</Mono> },
    { key: 'faixa', header: t.colunas.faixa, cell: (item) => item.analise?.faixa?.nome ?? vazio },
    {
      key: 'acoes',
      header: t.colunas.acoes,
      nowrap: true,
      cell: (item) => (
        <Inline gap="xs" wrap={false}>
          <Button size="sm" variant="tertiary" disabled={item.versaoId === null} onClick={() => item.versaoId && setArquivo(item.versaoId)}>
            {t.verArquivo}
          </Button>
          <Button size="sm" variant="tertiary" onClick={() => setDetalhe(item)}>
            {t.detalhes}
          </Button>
        </Inline>
      ),
    },
  ];

  return (
    <>
      {/* w-0 + min-w-full: a tabela aninhada não alarga a linha do formulário; se não couber, rola aqui dentro. */}
      <div className="w-0 min-w-full overflow-x-auto">
        <AsyncContent
          query={query}
          errorVariant="compact"
          skeleton={<SkeletonTable rows={3} columns={8} />}
          isEmpty={(itens) => itens.length === 0}
          empty={<EmptyState icon={DocumentTextIcon} title={t.vazioTitle} description={t.vazioDescription} framed={false} className="py-8" />}
        >
          {(itens) => (
            <Stack gap="sm" className="bg-surface">
              <Inline justify="between">
                <Text size="support" tone="muted">
                  {t.decisao.selecionados(selecionados.size)}
                </Text>
                <Inline gap="xs">
                  <Button size="sm" variant="secondary" disabled={!podeDecidir} onClick={() => abrir('aprovado')}>
                    {t.decisao.aprovar}
                  </Button>
                  <Button size="sm" variant="secondary" disabled={!podeDecidir} onClick={() => abrir('reprovado')}>
                    {t.decisao.reprovar}
                  </Button>
                  <Button size="sm" variant="secondary" disabled={!podeDecidir} onClick={() => abrir('revisaoSolicitada')}>
                    {t.decisao.reenviar}
                  </Button>
                </Inline>
              </Inline>
              {selecionados.size > LIMITE_DECISOES && (
                <Text size="support" tone="muted" role="status">
                  {t.decisao.limite(LIMITE_DECISOES)}
                </Text>
              )}
              <Table
                caption={t.caption(formularioNome)}
                columns={colunas}
                rows={itens}
                rowKey={(item) => item.id}
                density="compact"
                expanded={{
                  isExpanded: (item) => aberto === item.id,
                  onToggle: (item) => alternarLinha(item.id),
                  render: (item) => <VersoesDoDocumento documentoId={item.id} documentoNome={nomeDe(item)} />,
                }}
              />
            </Stack>
          )}
        </AsyncContent>
      </div>
      <ModalDecisaoDocumento
        destino={destino}
        versaoIds={lote}
        envioId={envioId}
        onClose={() => setDestino(null)}
        onGravados={(ids) => {
          setSelecionados((atual) => {
            const proximo = new Set(atual);
            ids.forEach((id) => proximo.delete(id));
            return proximo;
          });
        }}
      />
      <ModalDetalheDocumento documento={detalhe} onClose={() => setDetalhe(null)} />
      <ModalArquivoDocumento versaoId={arquivo} onClose={() => setArquivo(null)} />
    </>
  );
}
