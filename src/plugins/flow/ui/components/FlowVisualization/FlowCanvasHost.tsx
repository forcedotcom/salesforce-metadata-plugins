/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  createFlowCanvas,
  type FlowCanvasController,
  type FlowCanvasNodeActivation,
} from '@sfdc-internal/reusable-flow-canvas';
import type { FlowModelView } from '../../../types/FlowData';
import { mvIdForCanvasRect } from './canvasIds';

interface FlowCanvasHostProps {
  model: FlowModelView;
  onNodeActivate: (identity: FlowCanvasNodeActivation) => void;
}

export function FlowCanvasHost({ model, onNodeActivate }: FlowCanvasHostProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<FlowCanvasController>();
  const modelRef = useRef(model);
  const activateRef = useRef(onNodeActivate);
  const [renderError, setRenderError] = useState<string>();

  modelRef.current = model;
  activateRef.current = onNodeActivate;

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    setRenderError(undefined);
    try {
      const controller = createFlowCanvas(host, model.sourceXml, {
        onNodeActivate: (identity) => activateRef.current(identity),
        hitTargetAttributes: (rect) => {
          const id = mvIdForCanvasRect(rect, modelRef.current);
          return id ? { 'data-mv-id': id } : {};
        },
        onError: (error) => setRenderError(error.message),
      });
      controllerRef.current = controller;
      void controller.ready.catch((error: unknown) => {
        setRenderError(error instanceof Error ? error.message : String(error));
      });
      return () => {
        controller.destroy();
        controllerRef.current = undefined;
      };
    } catch (error) {
      setRenderError(error instanceof Error ? error.message : String(error));
    }
  }, [model.sourcePath]);

  useEffect(() => {
    if (!controllerRef.current) return;
    try {
      controllerRef.current.update(model.sourceXml);
    } catch (error) {
      setRenderError(error instanceof Error ? error.message : String(error));
    }
  }, [model.sourcePath, model.sourceXml]);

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
