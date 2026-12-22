/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  createFlowCanvas,
  type ActivationKind,
  type FlowCanvasController,
  type FlowModel as CanvasFlowModel,
  type FlowStatus,
  type NodeActivationDetail,
} from '@salesforce/flow-canvas';
import type { FlowModelView } from '../../../types/FlowData';

export interface ResolvedCanvasActivation {
  kind: ActivationKind;
  name?: string;
  parentName?: string;
}

interface FlowCanvasHostProps {
  model: FlowModelView;
  onNodeActivate: (identity: ResolvedCanvasActivation) => void;
}

const FLOW_STATUSES: ReadonlySet<string> = new Set([
  'Active',
  'Obsolete',
  'Draft',
  'InvalidDraft',
]);

function flowStatus(status: string | undefined): FlowStatus | undefined {
  return status && FLOW_STATUSES.has(status) ? (status as FlowStatus) : undefined;
}

function nodeName(model: CanvasFlowModel | undefined, guid: string | undefined): string | undefined {
  if (!model || !guid) return undefined;
  const name = model[guid]?.name;
  return typeof name === 'string' ? name : undefined;
}

export function resolveActivation(
  detail: NodeActivationDetail,
  model: CanvasFlowModel | undefined
): ResolvedCanvasActivation {
  return {
    kind: detail.kind,
    name: nodeName(model, detail.guid),
    parentName: nodeName(model, detail.parentGuid),
  };
}

export function FlowCanvasHost({ model, onNodeActivate }: FlowCanvasHostProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<FlowCanvasController>();
  const lastXmlRef = useRef<string>();
  const activateRef = useRef(onNodeActivate);
  const [renderError, setRenderError] = useState<string>();

  activateRef.current = onNodeActivate;

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    setRenderError(undefined);
    try {
      let controller: FlowCanvasController;
      controller = createFlowCanvas(host, model.sourceXml, {
        flowStatus: flowStatus(model.status),
        onNodeActivate: (detail) =>
          activateRef.current(resolveActivation(detail, controller.result?.flowModel)),
        onError: (canvasError) => setRenderError(canvasError.message),
        onWarning: (warning) => console.warn(`[flow-canvas] ${warning}`),
      });
      controllerRef.current = controller;
      lastXmlRef.current = model.sourceXml;
      return () => {
        controller.destroy();
        controllerRef.current = undefined;
        lastXmlRef.current = undefined;
      };
    } catch (canvasError) {
      setRenderError(canvasError instanceof Error ? canvasError.message : String(canvasError));
    }
  }, [model.sourcePath]);

  useEffect(() => {
    const controller = controllerRef.current;
    if (!controller || lastXmlRef.current === model.sourceXml) return;
    try {
      controller.update(model.sourceXml, { flowStatus: flowStatus(model.status) });
      lastXmlRef.current = model.sourceXml;
      setRenderError(undefined);
    } catch (canvasError) {
      setRenderError(canvasError instanceof Error ? canvasError.message : String(canvasError));
    }
  }, [model.sourceXml, model.status]);

  return (
    <div className="flow-canvas-host-shell">
      <div ref={hostRef} className="flow-canvas-host" />
      {renderError ? (
        <div className="flow-canvas-error" role="alert">
          <strong>Unable to render Flow canvas</strong>
          <span>{renderError}</span>
        </div>
      ) : null}
    </div>
  );
}
