import { useParams, useSearchParams } from 'react-router';
import { DocumentTextIcon } from '@heroicons/react/24/outline';
import { useEnvioDoDocumento } from '@/entities/envios';
import { DocumentosDoEnvio, useObra } from '@/features/obras';
import { paths, useDocumentTitle } from '@/shared/lib';
import { strings } from '@/shared/strings';
import { EmptyState, ErrorState, PageHeader, SkeletonTable, Stack } from '@/shared/ui';

const t = strings.pages.envioDaObra;

/**
 * Documentos de um formulário enviado pelo fornecedor na obra, com a decisão e as versões.
 * Abre da ficha da obra (linha do formulário) e do painel de pendências. A API não tem o detalhe
 * do envio: o nome da lista vem na URL (?lista=) e os nomes da obra e do fornecedor, da ficha da obra.
 * Pelas pendências a URL traz o documento (…/documentos/:documentoId): o formulário sai das versões dele.
 */
export function EnvioDaObraPage() {
  const { id: obraId = '', empresaId = '', envioId: envioDaUrl = '', documentoId = '' } = useParams();
  const doDocumento = useEnvioDoDocumento(envioDaUrl ? '' : documentoId);
  const envioId = envioDaUrl || doDocumento.data || '';
  const [params] = useSearchParams();
  const ficha = useObra(obraId).data;
  const lista = params.get('lista') || t.titulo;
  const obraNome = ficha?.obra.nome;
  const fornecedorNome = ficha?.fornecedores.find((f) => f.id === empresaId)?.razaoSocial;
  useDocumentTitle(lista);

  const back =
    params.get('de') === 'pendencias'
      ? { to: paths.pendencias, label: t.voltarPendencias }
      : { to: paths.obra(obraId), label: obraNome ?? t.voltarObraGenerico };

  return (
    <Stack>
      <PageHeader
        level="subpage"
        back={back}
        title={lista}
        subtitle={fornecedorNome && obraNome ? t.subtitulo(fornecedorNome, obraNome) : undefined}
      />
      {envioId ? (
        <DocumentosDoEnvio envioId={envioId} formularioNome={lista} />
      ) : doDocumento.isError ? (
        <ErrorState onRetry={() => void doDocumento.refetch()} />
      ) : doDocumento.data === null ? (
        <EmptyState icon={DocumentTextIcon} title={t.semEnvioTitle} description={t.semEnvioDescription} />
      ) : (
        <SkeletonTable rows={3} columns={8} />
      )}
    </Stack>
  );
}
