/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp';
import type { ValidationRuleData } from '../ValidationRuleVisualizer';
import './styles.css';

function RuleView({ data }: { data: ValidationRuleData }) {
  return (
    <main className="vr-page">
      <section className="mv-card vr-card vr-header" aria-labelledby="rule-name">
        <div className="vr-title">
          <div>
            <div className="vr-kicker">Validation rule</div>
            <h1 id="rule-name" title={data.ruleName}>
              {data.ruleName.replace(/_/g, ' ')}
            </h1>
          </div>
          {data.objectName && (
            <span className="vr-object">
              Object <strong>{data.objectName}</strong>
            </span>
          )}
          {data.active !== undefined && (
            <span className={data.active ? 'vr-status vr-active' : 'vr-status'}>
              {data.active ? 'Active' : 'Inactive'}
            </span>
          )}
        </div>
        {data.description && <p className="vr-description">{data.description}</p>}
      </section>

      <details className="mv-card vr-card" open>
        <summary className="vr-section-heading">Overview</summary>
        <div className="vr-overview-grid">
          <div>
            <div className="vr-kicker">Error shown to users</div>
            <p>{data.errorMessage || 'No error message configured.'}</p>
          </div>
          <div>
            {data.active !== undefined && (
              <>
                <div className="vr-kicker">Applies</div>
                <p>{data.active ? 'When a record is saved' : 'Rule is inactive'}</p>
              </>
            )}
            <div className="vr-kicker vr-location">Shown</div>
            <p>
              {data.errorDisplayField ? (
                <>
                  Next to <span className="vr-reference">{data.errorDisplayField}</span>
                </>
              ) : (
                'At the top of the record'
              )}
            </p>
          </div>
        </div>
      </details>

      <details className="mv-card vr-card" open>
        <summary className="vr-section-heading">Expression</summary>
        {data.errorConditionFormula?.trim() ? (
          <pre className="vr-expression">
            <code>{data.errorConditionFormula}</code>
          </pre>
        ) : (
          <p className="vr-empty">No formula provided.</p>
        )}
      </details>
    </main>
  );
}

runPluginAppWhenReady<ValidationRuleData, 'file'>({
  pluginName: 'Validation Rule',
  rootClass: 'validationrule-app',
  expectedSourceKind: 'file',
  validateData: (data) => (data?.ruleName ? null : 'Validation rule metadata is missing.'),
  render: (data, context) => <RuleView key={context.fileName} data={data} />,
});
