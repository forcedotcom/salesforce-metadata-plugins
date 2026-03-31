import React from 'react';
import './LegendPanel.css';

export const LegendPanel: React.FC = () => (
  <div className="legend-panel">
    <div className="legend-panel__header">LEGEND</div>
    <div className="legend-panel__body">
      <div className="legend-panel__item">
        <span className="legend-panel__icon">
          <span className="legend-panel__swatch legend-panel__swatch--standard" />
        </span>
        Standard Object
      </div>
      <div className="legend-panel__item">
        <span className="legend-panel__icon">
          <span className="legend-panel__swatch legend-panel__swatch--custom" />
        </span>
        Custom Object
      </div>
      <div className="legend-panel__item">
        <span className="legend-panel__icon">
          <span className="legend-panel__swatch legend-panel__swatch--active" />
        </span>
        Active File
      </div>
      <div className="legend-panel__item">
        <span className="legend-panel__icon">
          <span className="legend-panel__line--lookup" />
        </span>
        Lookup
      </div>
      <div className="legend-panel__item">
        <span className="legend-panel__icon">
          <span className="legend-panel__line--master-detail" />
        </span>
        Master Detail
      </div>
    </div>
  </div>
);