/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp';
import type { ValidationRuleData } from '../ValidationRuleVisualizer';
import './styles.css';

const iconPaths = {
  object:
    'M13 4c0 1.4-2.2 2.5-5 2.5S3 5.4 3 4s2.2-2.5 5-2.5S13 2.6 13 4ZM3 4v8c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5V4M3 8c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5',
  error: 'M13 13 3 3 M8 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z',
  applies: 'M2 4h12v10H2z M2 7h12 M5 2v3 M11 2v3 M8 9v2l2 1',
  shown: 'M2 2h12v9H6l-4 3V2Z M8 4.5v2.5 M8 8.5v.5',
};

function Icon({ name }: { name: keyof typeof iconPaths }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={iconPaths[name]} />
    </svg>
  );
}

function FormulaCode({ source }: { source: string }) {
  const tokens = source.matchAll(
    /(?<comment>\/\*(?:\\\*\/|[^*\\]|\*(?!\/)|\\)*?(?:\*\/|$))|(?<string>"(?:\\[\s\S]|[^"\\])*"?|'(?:\\[\s\S]|[^'\\])*'?)|(?<call>[A-Za-z_$\u0130\u212A][\w$:.#\u0130\u212A]*(?=\s*\())|(?<identifier>[A-Za-z_$\u0130\u212A][\w$:.#\u0130\u212A]*)|(?<number>\d+(?:\.\d+)?)|(?<operator><=|>=|!=|<>|==|=>|&&|\|\||[=<>+*/&|!~^-])/g
  );
  const parts = [];
  let offset = 0;

  for (const { 0: text, index, groups } of tokens) {
    parts.push(source.slice(offset, index));
    const kind = groups?.comment
      ? 'comment'
      : groups?.string ||
          groups?.number ||
          (groups?.identifier && /^(TRUE|FALSE|NULL)$/i.test(text))
        ? 'literal'
        : groups?.call
          ? /^(AND|OR|NOT)$/i.test(text)
            ? 'logical'
            : undefined
          : groups?.operator || /^NOT$/i.test(text)
            ? 'operator'
            : 'identifier';
    const commentParts = groups?.comment
      ? text.match(/^(\/\*[ 	-]*)([\s\S]*?)([ 	-]*\*\/)?$/)
      : undefined;
    parts.push(
      kind ? (
        <span className={`vr-token-${kind}`} key={index}>
          {commentParts ? (
            <>
              {commentParts[1]}
              <span className="vr-token-comment-text">{commentParts[2]}</span>
              {commentParts[3]}
            </>
          ) : (
            text
          )}
        </span>
      ) : (
        text
      )
    );
    offset = index + text.length;
  }
  parts.push(source.slice(offset));
  return <code>{parts}</code>;
}

function RuleView({ data }: { data: ValidationRuleData }) {
  const errorMessage = data.errorMessage || 'No error message configured.';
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
              <Icon name="object" />
              <span className="vr-object-label">Object</span> <strong>{data.objectName}</strong>
            </span>
          )}
          {data.active !== undefined && (
            <span className={data.active ? 'vr-status vr-active' : 'vr-status'}>
              <span className="vr-status-dot" aria-hidden="true" />
              {data.active ? 'Active' : 'Inactive'}
            </span>
          )}
        </div>
        {data.description && <p className="vr-description">{data.description}</p>}
      </section>

      <details className="mv-card vr-card" open>
        <summary className="vr-section-heading">Overview</summary>
        <div className="vr-overview-grid">
          <dl className="vr-error">
            <dt className="vr-kicker">
              <Icon name="error" />
              Error message
            </dt>
            <dd>{errorMessage}</dd>
          </dl>
          <dl className="vr-overview-facts">
            {data.active !== undefined && (
              <div className="vr-fact">
                <dt className="vr-kicker">
                  <Icon name="applies" />
                  Applies
                </dt>
                <dd>{data.active ? 'When a record is saved' : 'Rule is inactive'}</dd>
              </div>
            )}
            <div className="vr-fact">
              <dt className="vr-kicker">
                <Icon name="shown" />
                Shown
              </dt>
              <dd>
                {data.errorDisplayField ? (
                  <>
                    Next to the <strong className="vr-reference">{data.errorDisplayField}</strong>{' '}
                    field.
                  </>
                ) : (
                  'At the top of the record.'
                )}
              </dd>
            </div>
          </dl>
        </div>
      </details>

      <details className="mv-card vr-card" open>
        <summary className="vr-section-heading">Formula</summary>
        <div className="vr-settings">
          <table aria-label="Formula settings">
            <thead>
              <tr>
                <th scope="col">Setting</th>
                <th scope="col">Value</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Error Condition Formula</th>
                <td>
                  {data.errorConditionFormula?.trim() ? (
                    <pre className="vr-expression">
                      <FormulaCode source={data.errorConditionFormula} />
                    </pre>
                  ) : (
                    <p className="vr-empty">No formula provided.</p>
                  )}
                </td>
              </tr>
              <tr>
                <th scope="row">Error Message</th>
                <td>{errorMessage}</td>
              </tr>
            </tbody>
          </table>
        </div>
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
