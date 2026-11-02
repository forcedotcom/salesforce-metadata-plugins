/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Flow-level Properties section — top of the sidebar's deselected view. Shows
 * the flow's identity metadata (label, description, type, API version, etc.).
 */

import React, { useState } from 'react';
import type { FlowModelView } from '../../../../types/FlowData';
import { PropLine, Section } from './primitives';
import { t } from '../../../i18n';

export function FlowPropertiesSection({ model }: { model: FlowModelView }) {
  const [open, setOpen] = useState(true);
  return (
    <Section title={t('section.flowProperties')} open={open} onToggle={() => setOpen((v) => !v)}>
      <PropLine label="Label" value={model.label} />
      {model.description ? <PropLine label="Description" value={model.description} /> : null}
      {model.processType ? <PropLine label="Type" value={model.processType} /> : null}
      {model.apiVersion ? <PropLine label="API Version" value={model.apiVersion} /> : null}
      {model.status ? <PropLine label="Status" value={model.status} /> : null}
      {model.interviewLabel ? (
        <PropLine label="Interview Label" value={model.interviewLabel} />
      ) : null}
      {model.canvasMode ? (
        <PropLine
          label="Canvas"
          value={model.canvasMode === 'AUTO_LAYOUT_CANVAS' ? 'Auto-Layout' : 'Free-Form'}
        />
      ) : null}
    </Section>
  );
}
