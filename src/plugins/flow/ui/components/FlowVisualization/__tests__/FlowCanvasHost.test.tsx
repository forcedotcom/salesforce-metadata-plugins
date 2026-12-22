/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import React from 'react';
import { createFlowCanvas, type FlowCanvasController } from '@salesforce/flow-canvas';
import type { FlowModelView } from '../../../../types/FlowData';
import { FlowCanvasHost, resolveActivation } from '../FlowCanvasHost';

const mockCreateFlowCanvas = jest.mocked(createFlowCanvas);

function flowModel(sourceXml = '<Flow><status>Draft</status></Flow>'): FlowModelView {
  return {
    sourcePath: '/project/Test.flow-meta.xml',
    sourceXml,
    status: 'Draft',
    nodes: [],
    groups: [],
  } as unknown as FlowModelView;
}

describe('FlowCanvasHost', () => {
  afterEach(() => jest.restoreAllMocks());

  it('resolves translator GUIDs to API names', () => {
    const translated = {
      elementGuid: { name: 'Get_Account' },
      stepGuid: { name: 'Manager_Review' },
      stageGuid: { name: 'Approval_Stage' },
    };

    expect(
      resolveActivation(
        { guid: 'elementGuid', kind: 'element', parentGuid: undefined },
        translated
      )
    ).toEqual({ kind: 'element', name: 'Get_Account', parentName: undefined });
    expect(
      resolveActivation({ guid: 'stepGuid', kind: 'step', parentGuid: 'stageGuid' }, translated)
    ).toEqual({ kind: 'step', name: 'Manager_Review', parentName: 'Approval_Stage' });
    expect(
      resolveActivation({ guid: 'missing', kind: 'group', parentGuid: undefined }, translated)
    ).toEqual({ kind: 'group', name: undefined, parentName: undefined });
  });

  it('creates, updates, reports failures, maps activation, and destroys the canvas', () => {
    const setRenderError = jest.fn();
    const onNodeActivate = jest.fn();
    const layoutEffects: Array<() => void | (() => void)> = [];
    const effects: Array<() => void> = [];
    const hostRef = { current: {} as HTMLDivElement };
    const controllerRef = { current: undefined as FlowCanvasController | undefined };
    const lastXmlRef = { current: undefined as string | undefined };
    const activateRef = { current: onNodeActivate };
    const refs = [hostRef, controllerRef, lastXmlRef, activateRef];
    let refCall = 0;

    jest.spyOn(React, 'useRef').mockImplementation(() => refs[refCall++ % refs.length] as never);
    jest.spyOn(React, 'useLayoutEffect').mockImplementation((effect) => {
      layoutEffects.push(effect);
    });
    jest.spyOn(React, 'useEffect').mockImplementation((effect) => {
      effects.push(effect);
    });
    jest.spyOn(React, 'useState').mockReturnValue([undefined, setRenderError]);

    const controller = {
      ready: Promise.resolve(undefined),
      result: { flowModel: { guid: { name: 'Get_Account' } } },
      update: jest.fn(),
      destroy: jest.fn(),
      zoomIn: jest.fn(),
      zoomOut: jest.fn(),
      fit: jest.fn(),
      focusNode: jest.fn(),
    } as unknown as FlowCanvasController;
    mockCreateFlowCanvas.mockReturnValue(controller);

    const model = flowModel();
    FlowCanvasHost({ model, onNodeActivate });
    const cleanup = layoutEffects[0]();

    expect(mockCreateFlowCanvas).toHaveBeenCalledWith(
      hostRef.current,
      model.sourceXml,
      expect.objectContaining({ flowStatus: 'Draft' })
    );
    effects[0]();
    expect(controller.update).not.toHaveBeenCalled();

    const options = mockCreateFlowCanvas.mock.calls[0][2]!;
    options.onNodeActivate?.({ guid: 'guid', kind: 'element', parentGuid: undefined });
    expect(onNodeActivate).toHaveBeenCalledWith({
      kind: 'element',
      name: 'Get_Account',
      parentName: undefined,
    });

    model.sourceXml = '<Flow><status>Active</status></Flow>';
    model.status = 'Active';
    FlowCanvasHost({ model, onNodeActivate });
    effects[1]();
    expect(controller.update).toHaveBeenCalledWith(model.sourceXml, { flowStatus: 'Active' });

    jest.mocked(controller.update).mockImplementationOnce(() => {
      throw new Error('bad XML');
    });
    model.sourceXml = '<Flow>';
    FlowCanvasHost({ model, onNodeActivate });
    effects[2]();
    expect(setRenderError).toHaveBeenCalledWith('bad XML');

    expect(cleanup).toEqual(expect.any(Function));
    cleanup?.();
    expect(controller.destroy).toHaveBeenCalledTimes(1);
  });
});
