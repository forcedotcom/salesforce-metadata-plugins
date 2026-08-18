/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import type { IntentFlowNode } from '../types/index.js';
import { CARD_WIDTH } from './layout/computeIntentFlowLayout.js';

const HEIGHT_EPSILON = 0.25;
const EMPTY_HEIGHTS: ReadonlyMap<string, number> = new Map();
const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

interface MeasurementState {
  signature: string;
  heights: ReadonlyMap<string, number>;
}

export interface MeasuredNodeHeights {
  nodeHeights: ReadonlyMap<string, number>;
  registerNode: (nodeId: string, element: HTMLDivElement | null) => void;
}

/** Prevent measurements for reused node ids from leaking across content updates. */
export function nodeMeasurementSignature(nodes: IntentFlowNode[]): string {
  return JSON.stringify({
    width: CARD_WIDTH,
    nodes: nodes.map((node) => [node.id, node.type, node.label, node.intent ?? '']),
  });
}

function heightMapsMatch(a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>): boolean {
  if (a.size !== b.size) {
    return false;
  }
  for (const [id, height] of a) {
    const other = b.get(id);
    if (other === undefined || Math.abs(height - other) > HEIGHT_EPSILON) {
      return false;
    }
  }
  return true;
}

/**
 * Measure natural-height card clones in one read batch, then publish one state
 * update. Visible cards are never observed, which avoids feeding their pinned
 * layout height back into the measurement process.
 */
export function useMeasuredNodeHeights(nodes: IntentFlowNode[]): MeasuredNodeHeights {
  const signature = React.useMemo(() => nodeMeasurementSignature(nodes), [nodes]);
  // The exact signature encodes every field that can affect card height. Keep
  // the previous array identity when a host update recreates equivalent nodes
  // so the observer and its subscriptions do not churn unnecessarily.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const measurementNodes = React.useMemo(() => nodes, [signature]);
  const elementsById = React.useRef(new Map<string, HTMLDivElement>());
  const [measurement, setMeasurement] = React.useState<MeasurementState>({
    signature: '',
    heights: EMPTY_HEIGHTS,
  });

  const registerNode = React.useCallback((nodeId: string, element: HTMLDivElement | null): void => {
    if (element) {
      elementsById.current.set(nodeId, element);
    } else {
      elementsById.current.delete(nodeId);
    }
  }, []);

  useIsomorphicLayoutEffect(() => {
    let cancelled = false;
    let scheduledFrame: number | undefined;

    const measure = (): void => {
      if (cancelled) {
        return;
      }
      const readings = new Map<string, number>();
      for (const node of measurementNodes) {
        const element = elementsById.current.get(node.id);
        const height = element?.getBoundingClientRect().height;
        if (height !== undefined && Number.isFinite(height) && height > 0) {
          readings.set(node.id, height);
        }
      }
      setMeasurement((current) => {
        const next =
          current.signature === signature ? new Map(current.heights) : new Map<string, number>();
        for (const [id, height] of readings) {
          next.set(id, height);
        }
        return current.signature === signature && heightMapsMatch(current.heights, next)
          ? current
          : { signature, heights: next };
      });
    };

    const scheduleMeasure = (): void => {
      if (cancelled || scheduledFrame !== undefined) {
        return;
      }
      scheduledFrame = window.requestAnimationFrame(() => {
        scheduledFrame = undefined;
        measure();
      });
    };

    measure();

    const observer =
      typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(scheduleMeasure);
    for (const element of elementsById.current.values()) {
      observer?.observe(element);
    }

    void document.fonts?.ready.then(scheduleMeasure);

    return () => {
      cancelled = true;
      observer?.disconnect();
      if (scheduledFrame !== undefined) {
        window.cancelAnimationFrame(scheduledFrame);
      }
    };
  }, [measurementNodes, signature]);

  return {
    nodeHeights: measurement.signature === signature ? measurement.heights : EMPTY_HEIGHTS,
    registerNode,
  };
}
