/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

import { useLayoutEffect, useRef, useState } from 'react';
import { runPluginAppWhenReady } from '@shared/bootstrap/createPluginApp';
import type { ValidationRuleData } from '../ValidationRuleVisualizer';
import { DecisionTree } from './DecisionTree';
import './styles.css';

function fieldLabel(name: string): string {
  if (name.startsWith('$') || name.includes('.')) return name;
  return name
    .replace(/__[a-z]+$/i, '')
    .replace(/_/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2');
}

function RuleView({ data }: { data: ValidationRuleData }) {
  const [view, setView] = useState<'diagram' | 'expression'>('diagram');
  const [expanded, setExpanded] = useState(false);
  const [allFields, setAllFields] = useState(false);
  const [zoom, setZoom] = useState(1);
  const canvas = useRef<HTMLDivElement>(null);
  const treeContent = useRef<HTMLUListElement>(null);
  const active = data.active === 'true';
  const { diagram, references, error } = data.analysis;
  const fields = references.filter((name) => !name.startsWith('$'));
  const globals = references.filter((name) => name.startsWith('$'));
  const diagramSelected = diagram !== undefined && view === 'diagram';
  const maxFields = 8;

  useLayoutEffect(() => {
    const viewport = canvas.current;
    if (viewport && diagramSelected) {
      viewport.scrollLeft = Math.max(0, (viewport.scrollWidth - viewport.clientWidth) / 2);
    }
  }, [diagramSelected, view, expanded, zoom]);

  function fitTree() {
    if (!canvas.current || !treeContent.current) return;
    const content = treeContent.current.getBoundingClientRect();
    const width = (canvas.current.clientWidth - 40) / (content.width / zoom);
    const height = (canvas.current.clientHeight - 30) / (content.height / zoom);
    setZoom(Math.max(0.08, Math.min(1, width, height)));
    canvas.current.scrollTop = 0;
  }

  return (
    <main
      className={'vr-page' + (expanded ? ' vr-expanded' : '')}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && expanded) setExpanded(false);
      }}
    >
      {expanded ? (
        <button
          className="vr-back"
          onClick={() => {
            setExpanded(false);
            setZoom(1);
          }}
        >
          ← Back to validation rule
        </button>
      ) : (
        <>
          <section className="vr-card vr-header" aria-label="Validation rule">
            <div className="vr-title">
              <div>
                <div className="vr-kicker">Validation rule</div>
                <h1>{data.ruleName.replace(/_/g, ' ')}</h1>
              </div>
              {data.objectName && (
                <span className="vr-object">
                  Object <strong>{data.objectName}</strong>
                </span>
              )}
              <span className={'vr-status' + (active ? ' vr-active' : '')}>
                {active ? 'Active' : 'Inactive'}
              </span>
            </div>
            {data.description && <p className="vr-description">{data.description}</p>}
            <div className="vr-fields">
              <strong>Referenced fields</strong>
              {fields.length === 0 && (
                <span className="vr-muted">{diagram ? 'None' : 'Unavailable'}</span>
              )}
              {(allFields ? fields : fields.slice(0, maxFields)).map((name) => (
                <span key={name} className="vr-chip" title={name}>
                  {fieldLabel(name)}
                </span>
              ))}
              {fields.length > maxFields && (
                <button
                  className="vr-link"
                  aria-expanded={allFields}
                  onClick={() => setAllFields(!allFields)}
                >
                  {allFields ? 'Show less' : `Show ${fields.length - maxFields} more`}
                </button>
              )}
            </div>
            {globals.length > 0 && (
              <div className="vr-globals">
                <strong>Global references</strong>
                {globals.map((name) => (
                  <span key={name} className="vr-chip" title={name}>
                    {name}
                  </span>
                ))}
              </div>
            )}
          </section>
          <details className="vr-card vr-overview" open>
            <summary>Overview</summary>
            <div className="vr-overview-grid">
              <div>
                <div className="vr-kicker">Error shown to users</div>
                <p>{data.errorMessage ?? 'No error message configured.'}</p>
              </div>
              <div>
                <div className="vr-kicker">Applies</div>
                <p>{active ? 'When a record is saved' : 'Rule is inactive'}</p>
                <div className="vr-kicker vr-location">Shown</div>
                <p>
                  {data.errorDisplayField ? (
                    <>
                      Next to{' '}
                      <span className="vr-reference" title={data.errorDisplayField}>
                        {fieldLabel(data.errorDisplayField)}
                      </span>
                    </>
                  ) : (
                    'At the top of the record'
                  )}
                </p>
              </div>
            </div>
          </details>
        </>
      )}

      <section className="vr-card vr-formula" aria-label="Formula">
        <div className="vr-formula-header">
          <h2>Formula</h2>
          <div className="vr-toggle" role="group" aria-label="Formula view">
            <button
              aria-pressed={diagramSelected}
              disabled={!diagram}
              onClick={() => setView('diagram')}
            >
              Diagram
            </button>
            <button aria-pressed={!diagramSelected} onClick={() => setView('expression')}>
              Expression
            </button>
          </div>
        </div>
        {error && (
          <p className="vr-error" role="status">
            {error} The formula is shown below.
          </p>
        )}
        {diagramSelected ? (
          <>
            <div
              ref={canvas}
              className="vr-canvas"
              tabIndex={0}
              aria-label="Formula decision diagram"
            >
              <ul ref={treeContent} className="vr-tree" style={{ zoom }}>
                {diagram && <DecisionTree key={data.errorConditionFormula} diagram={diagram} />}
              </ul>
            </div>
            <div className="vr-zoom" role="group" aria-label="Diagram controls">
              <button
                aria-label="Zoom out"
                onClick={() => setZoom((value) => Math.max(0.08, value / 1.2))}
              >
                −
              </button>
              <button title="Reset zoom" aria-label="Reset zoom" onClick={() => setZoom(1)}>
                {Math.round(zoom * 100)}%
              </button>
              <button
                aria-label="Zoom in"
                onClick={() => setZoom((value) => Math.min(2, value * 1.2))}
              >
                +
              </button>
              <button onClick={fitTree}>Fit</button>
              <button onClick={() => setExpanded(!expanded)}>
                {expanded ? 'Exit full canvas' : 'Full canvas'}
              </button>
            </div>
          </>
        ) : (
          <pre className="vr-expression">
            <code>{data.errorConditionFormula}</code>
          </pre>
        )}
      </section>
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
