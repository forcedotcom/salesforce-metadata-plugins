import React from 'react';
import './LegendPanel.css';
import { t } from '../../i18n';

export const LegendPanel: React.FC = () => (
  <div className="legend-panel">
    <div className="legend-panel__header">{t('legend.header')}</div>
    <div className="legend-panel__body">
      <div className="legend-panel__item">
        <span className="legend-panel__icon">
          <span className="legend-panel__swatch legend-panel__swatch--standard" />
        </span>
        {t('legend.standard')}
      </div>
      <div className="legend-panel__item">
        <span className="legend-panel__icon">
          <span className="legend-panel__swatch legend-panel__swatch--custom" />
        </span>
        {t('legend.custom')}
      </div>
      <div className="legend-panel__item">
        <span className="legend-panel__icon">
          <span className="legend-panel__swatch legend-panel__swatch--active" />
        </span>
        {t('legend.active')}
      </div>
      <div className="legend-panel__item">
        <span className="legend-panel__icon">
          <span className="legend-panel__line--lookup" />
        </span>
        {t('legend.lookup')}
      </div>
      <div className="legend-panel__item">
        <span className="legend-panel__icon">
          <span className="legend-panel__line--master-detail" />
        </span>
        {t('legend.masterDetail')}
      </div>
      <div className="legend-panel__item">
        <span className="legend-panel__icon">
          <svg viewBox="0 0 52 52" width="16" height="16" className="legend-panel__svg--identity">
            <path
              fill="currentColor"
              d="M46 8H34.9l.1 1a7 7 0 0 1-7 7h-6a7 7 0 0 1-7-7l.1-1H6a4 4 0 0 0-4 4v30a4 4 0 0 0 4 4h40a4 4 0 0 0 4-4V12a4 4 0 0 0-4-4M21.7 38H10.3C9 38 8 36.8 8 35.5c0-2 2.1-3.1 4.3-4 1.5-.6 1.7-1.2 1.7-1.9 0-.6-.4-1.2-.9-1.7-.9-.8-1.4-2-1.4-3.3 0-2.5 1.5-4.6 4.2-4.6s4.2 2.1 4.2 4.6c0 1.3-.5 2.5-1.4 3.3-.5.5-.9 1.1-.9 1.7s.2 1.2 1.7 1.9c2.2.9 4.3 2 4.3 4 .2 1.3-.8 2.5-2.1 2.5M44 34a.94.94 0 0 1-1 1H29a.94.94 0 0 1-1-1v-2a.94.94 0 0 1 1-1h14a.94.94 0 0 1 1 1zm2-8a.94.94 0 0 1-1 1H29a.94.94 0 0 1-1-1v-2a.94.94 0 0 1 1-1h16a.94.94 0 0 1 1 1zM22 12h6c1.7 0 3-1.3 3-3s-1.3-3-3-3h-6c-1.7 0-3 1.3-3 3s1.3 3 3 3"
            />
          </svg>
        </span>
        {t('legend.identity')}
      </div>
      <div className="legend-panel__item">
        <span className="legend-panel__icon">
          <span className="legend-panel__ext-tag">[EXT]</span>
        </span>
        {t('legend.externalId')}
      </div>
    </div>
  </div>
);
