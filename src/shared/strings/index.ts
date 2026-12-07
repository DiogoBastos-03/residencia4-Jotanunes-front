import { common } from './common';
import { errosApi } from './erros';
import { statusLabels, tagLabels } from './status';
import { ui } from './ui';
import { dominio } from './dominio';
import { eventos } from './eventos';
import { layout } from './layout';
import { analisePage } from './pages/analise';
import { apiPage } from './pages/api';
import { estadosPage } from './pages/estados';
import { obrasPage } from './pages/obras';
import { envioDaObraPage, obraPage } from './pages/obra';
import { fornecedoresPage, modalBloquear, modalEditarContato, modalEditarFornecedor, modalReenviarAcesso } from './pages/fornecedores';
import { modalDesvincular, modalVincular } from './pages/vinculo';
import { fornecedorNovoPage } from './pages/fornecedorNovo';
import { fornecedorPage } from './pages/fornecedor';
import {
  drawerEditarExigencias,
  editorExigencias,
  exigenciasPage,
  listaPage,
  modalRenomearLista,
  modalVincularLista,
  novaListaPage,
} from './pages/exigencias';
import { drawerTipoDocumento, tiposDocumentoPage } from './pages/tiposDocumento';
import { pendenciasPage } from './pages/pendencias';
import { relatoriosPage } from './pages/relatorios';
import { filaPage } from './pages/fila';
import { envioPage } from './pages/envio';
import { componentesPage } from './pages/componentes';
import { naoEncontradaPage } from './pages/naoEncontrada';
import { visaoGeralPage } from './pages/visaoGeral';

/**
 * Todo texto de interface da aplicação. Para trocar o vocabulário do produto,
 * edite estes arquivos — nunca escreva texto direto no JSX.
 */
export const strings = {
  common,
  status: statusLabels,
  tags: tagLabels,
  ui,
  errosApi,
  layout,
  modais: { reenviarAcesso: modalReenviarAcesso, bloquear: modalBloquear, editarFornecedor: modalEditarFornecedor, editarContato: modalEditarContato, vincular: modalVincular, desvincular: modalDesvincular, renomearLista: modalRenomearLista, vincularLista: modalVincularLista },
  drawers: { editarExigencias: drawerEditarExigencias, tipoDocumento: drawerTipoDocumento },
  editorExigencias,
  dominio,
  eventos,
  pages: {
    componentes: componentesPage,
    naoEncontrada: naoEncontradaPage,
    visaoGeral: visaoGeralPage,
    fila: filaPage,
    analise: analisePage,
    envio: envioPage,
    estados: estadosPage,
    api: apiPage,
    obras: obrasPage,
    obra: obraPage,
    envioDaObra: envioDaObraPage,
    fornecedores: fornecedoresPage,
    fornecedorNovo: fornecedorNovoPage,
    fornecedor: fornecedorPage,
    exigencias: exigenciasPage,
    novaLista: novaListaPage,
    lista: listaPage,
    tiposDocumento: tiposDocumentoPage,
    pendencias: pendenciasPage,
    relatorios: relatoriosPage,
  },
} as const;

export type { StatusKey, TagKey } from './status';
