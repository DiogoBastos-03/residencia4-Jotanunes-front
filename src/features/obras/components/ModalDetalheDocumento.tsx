import type { DocumentoDoEnvio } from '@/entities/envios';
import { formatDate } from '@/shared/lib';
import { strings } from '@/shared/strings';
import { AlertBox, Button, KeyValueList, Modal, Mono, Stack, Text } from '@/shared/ui';

const t = strings.pages.obra.fornecedores.envios.documentos.detalhe;
const vazio = strings.common.emptyValue;

type ModalDetalheDocumentoProps = {
  documento: DocumentoDoEnvio | null;
  onClose: () => void;
};

/** Tokens, observações da IA e os campos do pedido de reenvio. Sem análise, tokens e observações dizem isso. */
export function ModalDetalheDocumento({ documento, onClose }: ModalDetalheDocumentoProps) {
  const analise = documento?.analise ?? null;
  const observacoes = analise?.observacoes ?? [];
  const motivo = documento?.motivo ?? null;

  return (
    <Modal
      open={documento !== null}
      onClose={onClose}
      title={t.titulo}
      size="lg"
      footer={<Button onClick={onClose}>{t.fechar}</Button>}
    >
      {documento && (
        <Stack>
          {motivo && (
            <AlertBox variant="error" title={t.motivo} withIcon>
              <span className="break-words">{motivo}</span>
            </AlertBox>
          )}
          <KeyValueList
            layout="stacked"
            items={[
              { key: 'tokens', label: t.tokens, value: analise ? <Mono>{analise.tokensUsados.toLocaleString('pt-BR')}</Mono> : t.semAnalise },
              ...(motivo ? [] : [{ key: 'motivo', label: t.motivo, value: vazio, full: true }]),
              { key: 'pedido', label: t.pedidoPor, value: documento.pedidoPor ?? vazio },
              { key: 'prazo', label: t.prazo, value: documento.prazo ? <Mono>{formatDate(documento.prazo, 'dateTime')}</Mono> : vazio },
            ]}
          />
          <Stack gap="sm">
            <Text size="label" weight="medium" tone="soft">
              {t.observacoes}
            </Text>
            {analise === null ? (
              <Text tone="muted">{t.semAnalise}</Text>
            ) : observacoes.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {observacoes.map((item, indice) => (
                  <li key={`${item.coluna}-${indice}`} className="min-w-0">
                    <Text size="label" weight="medium" tone="muted">
                      {item.coluna}
                    </Text>
                    <Text size="support">{item.texto}</Text>
                  </li>
                ))}
              </ul>
            ) : (
              <Text size="support">{analise.texto ?? vazio}</Text>
            )}
          </Stack>
        </Stack>
      )}
    </Modal>
  );
}
