import { useId, useLayoutEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { ArrowUpTrayIcon, DocumentIcon, DocumentTextIcon, EyeIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { MAX_EXEMPLOS } from '@/entities/tipoDocumento';
import { cn } from '@/shared/lib';
import { strings } from '@/shared/strings';
import { Button, Icon, IconButton, Modal, Text } from '@/shared/ui';
import { formatarBytes } from '../lib';

const t = strings.drawers.tipoDocumento;

type UploadExemplosProps = {
  arquivos: File[];
  accept: string;
  desabilitado: boolean;
  erro?: string;
  onAdicionar: (lista: FileList | null) => void;
  onRemover: (indice: number) => void;
};

type Preview = 'imagem' | 'pdf' | 'outro';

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

/** Uma URL por arquivo, revogada quando a lista muda ou o componente sai. */
function useUrlsDeArquivo(arquivos: readonly File[]): ReadonlyMap<File, string> {
  const [urls, setUrls] = useState<ReadonlyMap<File, string>>(() => new Map());

  useLayoutEffect(() => {
    const mapa = new Map<File, string>();
    for (const arquivo of arquivos) mapa.set(arquivo, URL.createObjectURL(arquivo));
    setUrls(mapa);
    return () => {
      for (const url of mapa.values()) URL.revokeObjectURL(url);
    };
  }, [arquivos]);

  return urls;
}

function Miniatura({ arquivo, url }: { arquivo: File; url: string | undefined }) {
  if (tipoDePreview(arquivo) === 'imagem' && url) {
    return <img src={url} alt="" draggable={false} className="size-10 flex-none rounded-control object-cover" />;
  }
  const icone = tipoDePreview(arquivo) === 'pdf' ? DocumentTextIcon : DocumentIcon;
  return (
    <span className="flex size-10 flex-none items-center justify-center rounded-control bg-surface-3 text-ink-3">
      <Icon icon={icone} size={20} />
    </span>
  );
}

function ConteudoPreview({ arquivo, url }: { arquivo: File; url: string | undefined }) {
  const tipo = tipoDePreview(arquivo);
  if (!url) return null;
  if (tipo === 'imagem') {
    return <img src={url} alt={arquivo.name} className="mx-auto max-h-[60vh] w-full rounded-control bg-surface-3 object-contain" />;
  }
  if (tipo === 'pdf') {
    return <iframe title={arquivo.name} src={url} className="h-[60vh] w-full rounded-control border border-border bg-surface" />;
  }
  return (
    <div className="flex flex-col items-start gap-3">
      <Text tone="muted">{t.previewSemSuporte}</Text>
      <Button onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}>{t.previewAbrir}</Button>
    </div>
  );
}

/** Área de exemplos: clique ou arrastar, lista com miniatura e pré-visualização. */
export function UploadExemplos({ arquivos, accept, desabilitado, erro, onAdicionar, onRemover }: UploadExemplosProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const profundidade = useRef(0);
  const erroId = useId();
  const [arrastando, setArrastando] = useState(false);
  const [aberto, setAberto] = useState<File | null>(null);
  const [retido, setRetido] = useState<File | null>(null);

  const cheio = arquivos.length >= MAX_EXEMPLOS;
  const aceita = !desabilitado && !cheio;
  const visivel = aberto !== null && arquivos.includes(aberto) ? aberto : null;
  if (visivel && visivel !== retido) setRetido(visivel);
  const fontes = useMemo(() => (retido && !arquivos.includes(retido) ? [...arquivos, retido] : arquivos), [arquivos, retido]);
  const urls = useUrlsDeArquivo(fontes);
  const instrucao = arrastando && aceita ? t.soltarArquivo : cheio ? t.limiteExemplos(MAX_EXEMPLOS) : t.arrastarArquivo;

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
            {t.contadorExemplos(arquivos.length, MAX_EXEMPLOS)}
          </Text>
        </button>
        {arquivos.length > 0 && (
          <ul className="mt-2 flex flex-col gap-1.5">
            {arquivos.map((arquivo, indice) => (
              <li
                key={`${arquivo.name}-${arquivo.size}-${arquivo.lastModified}-${indice}`}
                className="flex items-center gap-2 rounded-control border border-border-strong bg-surface px-2 py-1.5"
              >
                <button
                  type="button"
                  className="focus-ring flex min-w-0 flex-1 items-center gap-2 rounded-control text-left"
                  onClick={() => setAberto(arquivo)}
                >
                  <Miniatura arquivo={arquivo} url={urls.get(arquivo)} />
                  <span className="min-w-0 flex-1 truncate text-body text-ink" title={arquivo.name}>
                    {arquivo.name}
                  </span>
                  <span className="flex-none text-support text-ink-3">{formatarBytes(arquivo.size)}</span>
                </button>
                <IconButton icon={EyeIcon} label={t.visualizarExemplo(arquivo.name)} size="sm" variant="ghost" onClick={() => setAberto(arquivo)} />
                <IconButton
                  icon={XMarkIcon}
                  label={t.removerExemplo(arquivo.name)}
                  size="sm"
                  variant="ghost"
                  disabled={desabilitado}
                  onClick={() => remover(arquivo)}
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
            <Button disabled={desabilitado || visivel === null} onClick={() => visivel && remover(visivel)}>
              {t.previewRemover}
            </Button>
            <Button variant="primary" onClick={() => setAberto(null)}>
              {t.previewFechar}
            </Button>
          </>
        }
      >
        {retido && <ConteudoPreview arquivo={retido} url={urls.get(retido)} />}
      </Modal>
    </fieldset>
  );
}
