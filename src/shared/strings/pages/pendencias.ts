import { dominio } from '../dominio';

/** Painel de pendências (/pendencias). Contagens calculadas pelo back na hora da consulta. */
export const pendenciasPage = {
  title: 'Pendências',
  subtitle: 'Exigências vigentes de cada obra, pela situação do envio mais recente de cada documento.',
  totais: { pendentes: 'Pendentes', aVencer: 'A vencer em 30 dias', vencidas: 'Vencidas', postergadas: 'Postergadas' },
  totaisHint: (n: number) => `em ${dominio.obras(n)}`,
  limparFiltros: 'Limpar filtros',
  caption: 'Pendências por obra',
  colunas: { obra: 'Obra', pendentes: 'Pendentes', aVencer: 'A vencer', vencidas: 'Vencidas', postergadas: 'Postergadas' },
  expandir: (obra: string) => `Ver exigências de ${obra}`,
  recolher: (obra: string) => `Ocultar exigências de ${obra}`,
  detalhe: {
    caption: (obra: string) => `Exigências de ${obra}`,
    colunas: {
      empresa: 'Empresa',
      documento: 'Documento',
      workflow: 'Workflow',
      versao: 'Versão',
      situacao: 'Situação',
      prazo: 'Prazo',
    },
    versao: (n: string) => `v${n}`,
    abrirFornecedor: 'Abrir ficha',
    vazioTitle: 'Nenhuma exigência nesta situação',
    vazioDescription: 'Esta obra não tem exigências vigentes nas situações selecionadas.',
    vazioSemFiltroTitle: 'Nenhuma exigência em aberto',
    vazioSemFiltroDescription: 'As exigências pendentes, a vencer, vencidas ou postergadas desta obra aparecem aqui.',
  },
  nota: 'Pendente: nunca enviada ou com o último envio não aprovado. A vencer: aprovada, vence em até 30 dias. Postergada: com prazo extra ativo.',
  vazioTitle: 'Nenhuma exigência em aberto',
  vazioDescription: 'As obras com lista de exigências vigente aparecem aqui quando houver algo pendente, a vencer, vencido ou postergado.',
  filtroVazioTitle: 'Nenhuma obra nesta situação',
  filtroVazioDescription: 'Nenhuma obra tem exigências nas situações selecionadas.',
} as const;
