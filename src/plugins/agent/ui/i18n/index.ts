import { createTranslator, type Catalogs } from '@salesforce/metadata-core-sdk/i18n';

/**
 * Agent-plugin chrome strings, bundled per locale. Only UI chrome lives here —
 * authored agent content (subagent labels, action/topic names, instructions) is
 * user-owned and is always shown as written.
 *
 * The French/German/Spanish/Japanese values are UNREVIEWED drafts pending the
 * Localization team's translation pass.
 */
export const agentCatalogs: Catalogs = {
  en: {
    'nav.backToGraph': 'Back to graph',
    'nav.goBack': 'Go Back',
    'canvas.detailLabel': 'Subagent detail canvas — drag or wheel to pan, pinch or +/- to zoom',
    'graph.label': 'Agent script overview graph',
    'flow.label': 'Reasoning flow',
    'info.more': 'More info',
    'selection.clear': 'Clear selection',
    'action.close': 'Close',
  },
  fr: {
    'nav.backToGraph': 'Retour au graphe',
    'nav.goBack': 'Retour',
    'canvas.detailLabel':
      'Canevas de détail du sous-agent — glisser ou molette pour déplacer, pincer ou +/- pour zoomer',
    'graph.label': 'Graphe de vue d’ensemble du script d’agent',
    'flow.label': 'Flux de raisonnement',
    'info.more': 'Plus d’infos',
    'selection.clear': 'Effacer la sélection',
    'action.close': 'Fermer',
  },
  de: {
    'nav.backToGraph': 'Zurück zum Diagramm',
    'nav.goBack': 'Zurück',
    'canvas.detailLabel':
      'Detailfläche des Subagents – ziehen oder scrollen zum Verschieben, kneifen oder +/- zum Zoomen',
    'graph.label': 'Übersichtsdiagramm des Agent-Skripts',
    'flow.label': 'Begründungsablauf',
    'info.more': 'Weitere Infos',
    'selection.clear': 'Auswahl aufheben',
    'action.close': 'Schließen',
  },
  es: {
    'nav.backToGraph': 'Volver al gráfico',
    'nav.goBack': 'Volver',
    'canvas.detailLabel':
      'Lienzo de detalle del subagente: arrastra o usa la rueda para desplazarte, pellizca o usa +/- para ampliar',
    'graph.label': 'Gráfico de descripción general del script del agente',
    'flow.label': 'Flujo de razonamiento',
    'info.more': 'Más información',
    'selection.clear': 'Borrar selección',
    'action.close': 'Cerrar',
  },
  ja: {
    'nav.backToGraph': 'グラフに戻る',
    'nav.goBack': '戻る',
    'canvas.detailLabel':
      'サブエージェント詳細キャンバス — ドラッグまたはホイールで移動、ピンチまたは +/- で拡大縮小',
    'graph.label': 'エージェントスクリプトの概要グラフ',
    'flow.label': '推論フロー',
    'info.more': '詳細情報',
    'selection.clear': '選択を解除',
    'action.close': '閉じる',
  },
};

export const AGENT_KEYS = Object.keys(agentCatalogs.en) as readonly AgentMessageKey[];
export type AgentMessageKey = keyof typeof agentCatalogs.en;

export const t = createTranslator(agentCatalogs) as (
  key: AgentMessageKey,
  params?: Record<string, string | number>
) => string;
