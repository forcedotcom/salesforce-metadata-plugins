import React from 'react';
import './FilterPanel.css';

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
      <div className="filter-panel__header">FILTER</div>
      <div className="filter-panel__body">
        {/* Search */}
        <div>
          <div className="filter-panel__section-title">Search Object</div>
          <div className="filter-panel__search">
            <input
              className="filter-panel__search-input"
              type="text"
              placeholder="Quick Find..."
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
          <div className="filter-panel__section-title">Object Type</div>
          <div className="filter-panel__checkboxes">
            <label className="filter-panel__checkbox-label">
              <input type="checkbox" className="filter-panel__checkbox" checked={filters.showStandard} onChange={(e) => update({ showStandard: e.target.checked })} />
              Standard Objects
            </label>
            <label className="filter-panel__checkbox-label">
              <input type="checkbox" className="filter-panel__checkbox" checked={filters.showCustom} onChange={(e) => update({ showCustom: e.target.checked })} />
              Custom Objects
            </label>
            <label className="filter-panel__checkbox-label">
              <input type="checkbox" className="filter-panel__checkbox" checked={filters.showNamespaced} onChange={(e) => update({ showNamespaced: e.target.checked })} />
              Namespaced Objects
            </label>
            <label className="filter-panel__checkbox-label">
              <input type="checkbox" className="filter-panel__checkbox" checked={filters.showOrphaned} onChange={(e) => update({ showOrphaned: e.target.checked })} />
              Orphaned Objects
              <span className="filter-panel__info-icon" title="Objects with no relationship connections">i</span>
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
            <span className="filter-panel__toggle-label">Display Relationships</span>
          </div>
          <div className="filter-panel__toggle-row">
            <label className="filter-panel__toggle">
              <input type="checkbox" checked={filters.autoLayout} onChange={(e) => update({ autoLayout: e.target.checked })} />
              <span className="filter-panel__toggle-track" />
              <span className="filter-panel__toggle-knob" />
            </label>
            <span className="filter-panel__toggle-label">Auto Layout</span>
          </div>
        </div>
      </div>

      <div className="filter-panel__footer">
        <button className="filter-panel__clear" onClick={clearAll}>Clear All</button>
      </div>
    </div>
  );
};
