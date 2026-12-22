export type TranslationStage =
  | 'normalize'
  | 'setup'
  | 'ui-model'
  | 'auto-layout'
  | 'traits'
  | 'elements-metadata';

export type FlowCanvasErrorStage = TranslationStage | 'render';

export class FlowCanvasError extends Error {
  readonly stage: FlowCanvasErrorStage;
  constructor(cause: unknown, stage: FlowCanvasErrorStage);
}

export type ActivationKind = 'start' | 'group' | 'step' | 'element';

export interface NodeActivationDetail {
  guid: string;
  kind: ActivationKind;
  parentGuid: string | undefined;
}

export interface FlowNodeConfig {
  isCollapsed?: boolean;
  isFaultCollapsed?: boolean;
  [key: string]: unknown;
}

export interface FlowNode {
  name?: string;
  elementType?: string;
  nodeType?: string;
  parent?: string | null;
  isCanvasElement?: boolean;
  children?: readonly (string | null)[] | null;
  fault?: string | null;
  config?: FlowNodeConfig | null;
  [key: string]: unknown;
}

export type FlowModel = Record<string, FlowNode>;
export type ElementsMetadata = ReadonlyArray<Readonly<Record<string, unknown>>>;

export interface TranslationResult {
  flowModel: FlowModel;
  elementsMetadata: ElementsMetadata;
  warnings: string[];
}

export type FlowStatus = 'Active' | 'Obsolete' | 'Draft' | 'InvalidDraft';
export type FlowProgressStatus =
  | 'Draft'
  | 'Scheduled'
  | 'PreparingData'
  | 'InProgress'
  | 'Finishing'
  | 'Completed'
  | 'Canceled'
  | 'Error';

export interface ViewStateChangeDetail {
  flowModel: FlowModel;
}

export interface FlowCanvasOptions {
  flowStatus?: FlowStatus;
  flowProgressStatus?: FlowProgressStatus;
  onWarning?: (warning: string) => void;
  onError?: (error: FlowCanvasError) => void;
  onNodeActivate?: (detail: NodeActivationDetail) => void;
  onViewStateChange?: (detail: ViewStateChangeDetail) => void;
}

export interface FlowCanvasController {
  readonly ready: Promise<FlowCanvasController>;
  readonly result: TranslationResult | undefined;
  update(xml: string, options?: FlowCanvasOptions): TranslationResult;
  zoomIn(): void;
  zoomOut(): void;
  fit(): void;
  focusNode(guid: string): void;
  destroy(): void;
}

export function createFlowCanvas(
  element: HTMLElement,
  xml?: string | null,
  options?: FlowCanvasOptions
): FlowCanvasController;
