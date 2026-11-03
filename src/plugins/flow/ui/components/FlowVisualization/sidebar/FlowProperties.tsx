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
      <PropLine label={t('prop.label')} value={model.label} />
      {model.description ? (
        <PropLine label={t('section.description')} value={model.description} />
      ) : null}
      {model.processType ? <PropLine label={t('row.type')} value={model.processType} /> : null}
      {model.apiVersion ? <PropLine label={t('prop.apiVersion')} value={model.apiVersion} /> : null}
      {model.status ? <PropLine label={t('prop.status')} value={model.status} /> : null}
      {model.interviewLabel ? (
        <PropLine label={t('prop.interviewLabel')} value={model.interviewLabel} />
      ) : null}
      {model.canvasMode ? (
        <PropLine
          label={t('prop.canvas')}
          value={
            model.canvasMode === 'AUTO_LAYOUT_CANVAS' ? t('prop.autoLayout') : t('prop.freeForm')
          }
        />
      ) : null}
    </Section>
  );
}
