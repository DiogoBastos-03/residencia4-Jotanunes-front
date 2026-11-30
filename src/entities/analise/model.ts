/** Destino de uma versão pendente. A API só grava a partir de Pendente. */
export type DestinoDecisao = 'aprovado' | 'reprovado' | 'revisaoSolicitada';

/** Uma versão vigente na chamada de lote. Comentário e opção só entram quando existem. */
export type ItemDecisao = {
  versaoId: string;
  destino: DestinoDecisao;
  /** Comentário interno. Ausente quando o campo fica em branco. */
  comentario?: string;
  /** Obrigatório ao reprovar. Ignorado nos outros destinos. */
  opcaoReprovacaoId?: number;
};

export type FalhaDecisao = {
  versaoId: string;
  codigo: string;
  mensagem: string;
};

export type ResultadoDecisao = {
  aprovados: number;
  reprovados: number;
  revisoes: number;
  falhas: FalhaDecisao[];
};

/** Opção ativa de `tb_rejection_option`. O texto é o que a tela mostra. */
export type OpcaoReprovacao = {
  id: number;
  motivo: string;
  ativa: boolean;
};

/** A rota aceita de 1 a 50 decisões por chamada. */
export const LIMITE_DECISOES = 50;
