import { useId, useLayoutEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { ArrowUpTrayIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { MAX_EXEMPLOS, useArquivoDoExemplo, type ExemploDefinicao } from '@/entities/tipoDocumento';
import { ApiError, mensagemDoErro } from '@/shared/api';
import { cn } from '@/shared/lib';
import { strings } from '@/shared/strings';
import { Button, ErrorState, Icon, IconButton, Modal, Skeleton, Text } from '@/shared/ui';
import { formatarBytes } from '../lib';

const t = strings.drawers.tipoDocumento;

/** Exemplo gravado com o rótulo da tela (o back não devolve o nome do arquivo). */
export type ExemploExistente = ExemploDefinicao & { nome: string };

type UploadExemplosProps = {
  /** Tipo em edição: os exemplos gravados abrem pelo arquivo dele na API. */
  definicaoId?: string;
  /** Exemplos já gravados que continuam (só na edição). Contam no limite de 10. */
  existentes?: readonly ExemploExistente[];
  onRemoverExistente?: (id: string) => void;
  arquivos: File[];
  accept: string;
  desabilitado: boolean;
  erro?: string;
  onAdicionar: (lista: FileList | null) => void;
  onRemover: (indice: number) => void;
};

type Preview = 'imagem' | 'pdf' | 'outro';

/** Remoção à espera de confirmação: um exemplo gravado ou um arquivo ainda não enviado. */
type Remocao = { tipo: 'gravado'; exemplo: ExemploExistente } | { tipo: 'novo'; arquivo: File };

const EXTENSAO_IMAGEM = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg']);

function extensao(nome: string): string {
  const ponto = nome.lastIndexOf('.');
  return ponto <= 0 ? '' : nome.slice(ponto + 1).toLowerCase();
}

function tipoDePreview(arquivo: File): Preview {
  const ext = extensao(arquivo.name);
  if (arquivo.type.startsWith('image/') || EXTENSAO_IMAGEM.has(ext)) return 'imagem';
  if (arquivo.type === 'application/pdf' || ext === 'pdf') return 'pdf';
  return 'outro';
}

function tipoDoBlob(blob: Blob): Preview {
  if (blob.type === 'application/pdf') return 'pdf';
  if (blob.type.startsWith('image/')) return 'imagem';
  return 'outro';
}

/** Uma URL por arquivo, revogada quando a lista muda ou o componente sai. */
function useUrlsDeArquivo(arquivos: readonly Blob[]): ReadonlyMap<Blob, string> {
  const [urls, setUrls] = useState<ReadonlyMap<Blob, string>>(() => new Map());

  useLayoutEffect(() => {
    const mapa = new Map<Blob, string>();
    for (const arquivo of arquivos) mapa.set(arquivo, URL.createObjectURL(arquivo));
    setUrls(mapa);
    return () => {
      for (const url of mapa.values()) URL.revokeObjectURL(url);
    };
  }, [arquivos]);

  return urls;
}

function ConteudoPreview({ nome, tipo, url }: { nome: string; tipo: Preview; url: string | undefined }) {
  if (!url) return null;
  if (tipo === 'imagem') {
    return <img src={url} alt={nome} className="mx-auto max-h-[60vh] w-full rounded-control bg-surface-3 object-contain" />;
  }
  if (tipo === 'pdf') {
    return <iframe title={nome} src={url} className="h-[60vh] w-full rounded-control border border-border bg-surface" />;
  }

  function baixar() {
    const link = document.createElement('a');
    link.href = url ?? '';
    link.download = nome;
    link.click();
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <Text tone="muted">{t.previewSemSuporte}</Text>
      <Button onClick={baixar}>{t.previewBaixar}</Button>
    </div>
  );
}

/** Exemplo gravado: busca o arquivo na API ao abrir e mostra imagem ou PDF. */
function PreviewDoExemplo({ definicaoId, exemplo }: { definicaoId: string; exemplo: ExemploExistente }) {
  const consulta = useArquivoDoExemplo(definicaoId, exemplo.id);
  const blobs = useMemo(() => (consulta.data ? [consulta.data.blob] : []), [consulta.data]);
  const urls = useUrlsDeArquivo(blobs);
  const url = consulta.data ? urls.get(consulta.data.blob) : undefined;

  if (consulta.isPending) {
    return (
      <div role="status">
        <span className="sr-only">{t.previewCarregando}</span>
        <Skeleton className="h-[60vh] w-full" />
      </div>
    );
  }
  if (consulta.error) {
    const indisponivel = consulta.error instanceof ApiError && consulta.error.code === 'STORAGE_UNAVAILABLE';
    return (
      <ErrorState
        framed={false}
        description={indisponivel ? t.previewIndisponivel : mensagemDoErro(consulta.error)}
        onRetry={() => void consulta.refetch()}
      />
    );
  }
  return <ConteudoPreview nome={consulta.data.nomeArquivo} tipo={tipoDoBlob(consulta.data.blob)} url={url} />;
}

/** Área de exemplos: clique ou arrastar, lista em texto e pré-visualização ao clicar na linha. */
export function UploadExemplos({ definicaoId = '', existentes = [], onRemoverExistente, arquivos, accept, desabilitado, erro, onAdicionar, onRemover }: UploadExemplosProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const profundidade = useRef(0);
  const erroId = useId();
  const [arrastando, setArrastando] = useState(false);
  const [aberto, setAberto] = useState<File | null>(null);
  const [retido, setRetido] = useState<File | null>(null);
  const [exemploAberto, setExemploAberto] = useState<ExemploExistente | null>(null);
  const [remocao, setRemocao] = useState<Remocao | null>(null);
  // O texto da confirmação fica durante a animação de saída.
  const [remocaoRetida, setRemocaoRetida] = useState<Remocao | null>(null);
  if (remocao && remocao !== remocaoRetida) setRemocaoRetida(remocao);
  const total = existentes.length + arquivos.length;

  const cheio = total >= MAX_EXEMPLOS;
  const aceita = !desabilitado && !cheio;
  const visivel = aberto !== null && arquivos.includes(aberto) ? aberto : null;
  if (visivel && visivel !== retido) setRetido(visivel);
  const fontes = useMemo(() => (retido && !arquivos.includes(retido) ? [...arquivos, retido] : arquivos), [arquivos, retido]);
  const urls = useUrlsDeArquivo(fontes);
  const instrucao = arrastando && aceita ? t.soltarArquivo : cheio ? t.limiteExemplos(MAX_EXEMPLOS) : t.arrastarArquivo;
  const nomeDaRemocao = remocaoRetida ? (remocaoRetida.tipo === 'gravado' ? remocaoRetida.exemplo.nome : remocaoRetida.arquivo.name) : '';

  function escolher(lista: FileList | null) {
    onAdicionar(lista);
    if (inputRef.current) inputRef.current.value = '';
  }

  function remover(arquivo: File) {
    const indice = arquivos.indexOf(arquivo);
    if (indice < 0) return;
    if (aberto === arquivo) setAberto(null);
    onRemover(indice);
  }

  function confirmarRemocao() {
    if (remocao?.tipo === 'gravado') onRemoverExistente?.(remocao.exemplo.id);
    if (remocao?.tipo === 'novo') remover(remocao.arquivo);
    setRemocao(null);
  }

  function aoEntrar(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    profundidade.current += 1;
    if (aceita && event.dataTransfer.types.includes('Files')) setArrastando(true);
  }

  function aoSobre(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) event.dataTransfer.dropEffect = aceita ? 'copy' : 'none';
  }

  function aoSair(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    profundidade.current -= 1;
    // O leave do pai dispara antes do enter do filho. O microtask vê o saldo final e não apaga o destaque.
    queueMicrotask(() => {
      if (profundidade.current <= 0) {
        profundidade.current = 0;
        setArrastando(false);
      }
    });
  }

  function aoSoltar(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    profundidade.current = 0;
    setArrastando(false);
    if (!aceita) return;
    escolher(event.dataTransfer.files);
  }

  return (
    <fieldset>
      <legend className="mb-2 text-label font-medium text-ink-2">{t.exemplos}</legend>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={accept || undefined}
        tabIndex={-1}
        className="sr-only"
        onChange={(e) => escolher(e.target.files)}
      />
      <div onDragEnter={aoEntrar} onDragOver={aoSobre} onDragLeave={aoSair} onDrop={aoSoltar}>
        <button
          type="button"
          aria-disabled={!aceita}
          aria-invalid={Boolean(erro)}
          aria-describedby={erro ? erroId : undefined}
          onClick={() => {
            if (aceita) inputRef.current?.click();
          }}
          className={cn(
            'focus-ring interactive-color flex w-full flex-col items-center gap-1.5 rounded-control border border-dashed px-4 py-5',
            erro && !(arrastando && aceita)
              ? 'border-danger bg-surface'
              : arrastando && aceita
                ? 'border-action bg-action-soft'
                : 'border-border-strong bg-surface-2',
            aceita && 'hover:border-action',
            !aceita && 'cursor-not-allowed',
            desabilitado && 'opacity-45',
          )}
        >
          <Icon icon={ArrowUpTrayIcon} size={24} className="text-ink-3" />
          <span aria-live="polite">
            <Text as="span" weight="medium">
              {instrucao}
            </Text>
          </span>
          <Text as="span" size="label" tone="faint">
            {t.contadorExemplos(total, MAX_EXEMPLOS)}
          </Text>
        </button>
        {total > 0 && (
          <ul className="mt-2 flex flex-col gap-1.5">
            {existentes.map((exemplo) => (
              <li key={exemplo.id} className="flex items-center gap-2 rounded-control border border-border-strong bg-surface py-1 pl-3 pr-1">
                <button
                  type="button"
                  aria-label={t.visualizarExemplo(exemplo.nome)}
                  disabled={!definicaoId}
                  className="focus-ring flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-control text-left"
                  onClick={() => setExemploAberto(exemplo)}
                >
                  <span className="min-w-0 flex-1 truncate text-body text-ink">{exemplo.nome}</span>
                  <span className="flex-none text-support text-ink-3">{t.exemploGravado}</span>
                </button>
                <IconButton
                  icon={XMarkIcon}
                  label={t.removerExemplo(exemplo.nome)}
                  size="sm"
                  variant="ghost"
                  disabled={desabilitado}
                  onClick={() => setRemocao({ tipo: 'gravado', exemplo })}
                />
              </li>
            ))}
            {arquivos.map((arquivo, indice) => (
              <li
                key={`${arquivo.name}-${arquivo.size}-${arquivo.lastModified}-${indice}`}
                className="flex items-center gap-2 rounded-control border border-border-strong bg-surface py-1 pl-3 pr-1"
              >
                <button
                  type="button"
                  aria-label={t.visualizarExemplo(arquivo.name)}
                  className="focus-ring flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-control text-left"
                  onClick={() => setAberto(arquivo)}
                >
                  <span className="min-w-0 flex-1 truncate text-body text-ink" title={arquivo.name}>
                    {arquivo.name}
                  </span>
                  <span className="flex-none text-support text-ink-3">{formatarBytes(arquivo.size)}</span>
                </button>
                <IconButton
                  icon={XMarkIcon}
                  label={t.removerExemplo(arquivo.name)}
                  size="sm"
                  variant="ghost"
                  disabled={desabilitado}
                  onClick={() => setRemocao({ tipo: 'novo', arquivo })}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
      {erro ? (
        <p id={erroId} role="alert" className="mt-1.5 text-support text-danger">
          {erro}
        </p>
      ) : (
        <p className="mt-1.5 text-label text-ink-4">{t.exemplosHint}</p>
      )}
      <Modal
        open={visivel !== null}
        onClose={() => setAberto(null)}
        size="lg"
        title={retido?.name ?? ''}
        description={retido ? formatarBytes(retido.size) : undefined}
        footer={
          <>
            <Button onClick={() => setAberto(null)}>{t.previewFechar}</Button>
            <Button
              variant="danger"
              disabled={desabilitado || visivel === null}
              onClick={() => {
                if (visivel) setRemocao({ tipo: 'novo', arquivo: visivel });
                setAberto(null);
              }}
            >
              {t.previewRemover}
            </Button>
          </>
        }
      >
        {retido && <ConteudoPreview nome={retido.name} tipo={tipoDePreview(retido)} url={urls.get(retido)} />}
      </Modal>
      <Modal
        open={exemploAberto !== null}
        onClose={() => setExemploAberto(null)}
        size="lg"
        title={exemploAberto?.nome ?? ''}
        footer={
          <>
            <Button onClick={() => setExemploAberto(null)}>{t.previewFechar}</Button>
            <Button
              variant="danger"
              disabled={desabilitado || exemploAberto === null}
              onClick={() => {
                if (exemploAberto) setRemocao({ tipo: 'gravado', exemplo: exemploAberto });
                setExemploAberto(null);
              }}
            >
              {t.previewRemover}
            </Button>
          </>
        }
      >
        {exemploAberto && definicaoId && <PreviewDoExemplo key={exemploAberto.id} definicaoId={definicaoId} exemplo={exemploAberto} />}
      </Modal>
      <Modal
        open={remocao !== null}
        onClose={() => setRemocao(null)}
        title={t.confirmarRemocaoTitulo(nomeDaRemocao)}
        description={remocaoRetida?.tipo === 'gravado' ? t.confirmarRemocaoGravado : t.confirmarRemocaoNovo}
        footer={
          <>
            <Button onClick={() => setRemocao(null)}>{t.confirmarRemocaoCancelar}</Button>
            <Button variant="danger" disabled={desabilitado} onClick={confirmarRemocao}>
              {t.previewRemover}
            </Button>
          </>
        }
      />
    </fieldset>
  );
}
