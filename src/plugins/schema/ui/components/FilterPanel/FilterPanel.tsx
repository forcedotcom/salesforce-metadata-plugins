import React from 'react';
import './FilterPanel.css';
import { t } from '../../i18n';

export interface FilterState {
  searchQuery: string;
  showStandard: boolean;
  showCustom: boolean;
  showNamespaced: boolean;
  showOrphaned: boolean;
  displayRelationships: boolean;
  autoLayout: boolean;
}

export const DEFAULT_FILTER_STATE: FilterState = {
  searchQuery: '',
  showStandard: true,
  showCustom: true,
  showNamespaced: false,
  showOrphaned: false,
  displayRelationships: true,
  autoLayout: true,
};

interface FilterPanelProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
}

export const FilterPanel: React.FC<FilterPanelProps> = ({ filters, onChange }) => {
  const update = (patch: Partial<FilterState>) => onChange({ ...filters, ...patch });

  const clearAll = () => onChange({ ...DEFAULT_FILTER_STATE });

  return (
    <div className="filter-panel">
      <div className="filter-panel__header">{t('filter.header')}</div>
      <div className="filter-panel__body">
        {/* Search */}
        <div>
          <div className="filter-panel__section-title">{t('filter.searchObject')}</div>
          <div className="filter-panel__search">
            <input
              className="filter-panel__search-input"
              type="text"
              placeholder={t('filter.quickFind')}
              value={filters.searchQuery}
              onChange={(e) => update({ searchQuery: e.target.value })}
            />
            <span className="filter-panel__search-icon">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.5"/>
                <line x1="11" y1="11" x2="14" y2="14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </span>
          </div>
        </div>

        {/* Object Type */}
        <div>
          <div className="filter-panel__section-title">{t('filter.objectType')}</div>
          <div className="filter-panel__checkboxes">
            <label className="filter-panel__checkbox-label">
              <input type="checkbox" className="filter-panel__checkbox" checked={filters.showStandard} onChange={(e) => update({ showStandard: e.target.checked })} />
              {t('filter.standard')}
            </label>
            <label className="filter-panel__checkbox-label">
              <input type="checkbox" className="filter-panel__checkbox" checked={filters.showCustom} onChange={(e) => update({ showCustom: e.target.checked })} />
              {t('filter.custom')}
            </label>
            <label className="filter-panel__checkbox-label">
              <input type="checkbox" className="filter-panel__checkbox" checked={filters.showNamespaced} onChange={(e) => update({ showNamespaced: e.target.checked })} />
              {t('filter.namespaced')}
            </label>
            <label className="filter-panel__checkbox-label">
              <input type="checkbox" className="filter-panel__checkbox" checked={filters.showOrphaned} onChange={(e) => update({ showOrphaned: e.target.checked })} />
              {t('filter.orphaned')}
              <span className="filter-panel__info-icon" title={t('filter.orphanedInfo')}>i</span>
            </label>
          </div>
        </div>

        {/* Toggles */}
        <div className="filter-panel__toggles">
          <div className="filter-panel__toggle-row">
            <label className="filter-panel__toggle">
              <input type="checkbox" checked={filters.displayRelationships} onChange={(e) => update({ displayRelationships: e.target.checked })} />
              <span className="filter-panel__toggle-track" />
              <span className="filter-panel__toggle-knob" />
            </label>
            <span className="filter-panel__toggle-label">{t('filter.displayRelationships')}</span>
          </div>
          <div className="filter-panel__toggle-row">
            <label className="filter-panel__toggle">
              <input type="checkbox" checked={filters.autoLayout} onChange={(e) => update({ autoLayout: e.target.checked })} />
              <span className="filter-panel__toggle-track" />
              <span className="filter-panel__toggle-knob" />
            </label>
            <span className="filter-panel__toggle-label">{t('filter.autoLayout')}</span>
          </div>
        </div>
      </div>

      <div className="filter-panel__footer">
        <button className="filter-panel__clear" onClick={clearAll}>{t('filter.clearAll')}</button>
      </div>
    </div>
  );
};
