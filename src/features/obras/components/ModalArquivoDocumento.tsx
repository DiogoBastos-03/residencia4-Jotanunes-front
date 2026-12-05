import { useLayoutEffect, useState } from 'react';
import { useArquivoDaVersao } from '@/entities/envios';
import { ApiError } from '@/shared/api';
import { strings } from '@/shared/strings';
import { Button, ErrorState, Modal, Skeleton, Stack, Text } from '@/shared/ui';

const t = strings.pages.obra.fornecedores.envios.documentos.arquivo;

type ModalArquivoDocumentoProps = {
  versaoId: string | null;
  onClose: () => void;
};

type Preview = 'pdf' | 'imagem' | 'outro';

function tipoDe(blob: Blob): Preview {
  if (blob.type === 'application/pdf') return 'pdf';
  if (blob.type.startsWith('image/')) return 'imagem';
  return 'outro';
}

/** Uma URL para o blob, revogada quando ele muda ou o modal sai. */
function useUrlDoBlob(blob: Blob | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useLayoutEffect(() => {
    if (!blob) {
      setUrl(null);
      return;
    }
    const criada = URL.createObjectURL(blob);
    setUrl(criada);
    return () => URL.revokeObjectURL(criada);
  }, [blob]);

  return url;
}

/** Arquivo da versão vigente: PDF e imagem no modal; o resto só baixa. */
export function ModalArquivoDocumento({ versaoId, onClose }: ModalArquivoDocumentoProps) {
  const consulta = useArquivoDaVersao(versaoId);
  const arquivo = consulta.data;
  const url = useUrlDoBlob(arquivo?.blob);
  const tipo = arquivo ? tipoDe(arquivo.blob) : null;
  const aberto = versaoId !== null;

  function baixar() {
    if (!arquivo || !url) return;
    const link = document.createElement('a');
    link.href = url;
    link.download = arquivo.nomeArquivo;
    link.click();
  }

  return (
    <Modal open={aberto} onClose={onClose} title={arquivo?.nomeArquivo ?? t.titulo} size="lg" footer={<Button onClick={onClose}>{t.fechar}</Button>}>
      {aberto && consulta.isPending && (
        <div role="status" className="pb-5">
          <span className="sr-only">{t.carregando}</span>
          <Skeleton className="h-[60vh] w-full" />
        </div>
      )}
      {aberto && consulta.error && (
        <div className="pb-5">
          <ErrorState framed={false} description={consulta.error instanceof ApiError ? consulta.error.mensagem : undefined} onRetry={() => void consulta.refetch()} />
        </div>
      )}
      {aberto && arquivo && url && tipo === 'pdf' && (
        <iframe title={arquivo.nomeArquivo} src={url} className="mb-5 h-[60vh] w-full rounded-control border border-border bg-surface" />
      )}
      {aberto && arquivo && url && tipo === 'imagem' && (
        <img src={url} alt={arquivo.nomeArquivo} className="mx-auto mb-5 max-h-[60vh] w-full rounded-control bg-surface-3 object-contain" />
      )}
      {aberto && arquivo && url && tipo === 'outro' && (
        <Stack gap="sm" className="pb-5">
          <Text tone="muted">{t.semPreview}</Text>
          <Text size="support" weight="medium" className="break-all">
            {arquivo.nomeArquivo}
          </Text>
          <Button onClick={baixar}>{t.baixar}</Button>
        </Stack>
      )}
    </Modal>
  );
}
