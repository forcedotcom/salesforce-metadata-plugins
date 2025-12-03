/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

(function () {
  'use strict';
  let currentZoom = 1.0;
  const zoomStep = 0.1;
  const minZoom = 0.5;
  const maxZoom = 2.0;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  function init() {
    console.log('Flow visualizer initialized');
    setupNodeInteractions();
  }
  function setupNodeInteractions() {
    const nodes = document.querySelectorAll('.flow-node');
    nodes.forEach((node) => {
      node.addEventListener('click', function () {
        const nodeId = this.getAttribute('data-node-id');
        const nodeType = this.getAttribute('data-node-type');
        showNodeDetails(nodeId, nodeType, this);
      });
    });
  }
  function showNodeDetails(nodeId, nodeType, element) {
    const detailsPanel = document.getElementById('details-panel');
    if (detailsPanel) {
      const title = element.querySelector('.node-title')?.textContent || 'Node Details';
      const content = element.querySelector('.node-description')?.textContent || '';
      document.getElementById('detail-title').textContent = title;
      document.getElementById('detail-content').innerHTML = `
        <p><strong>Type:</strong> ${nodeType}</p>
        <p><strong>ID:</strong> ${nodeId}</p>
        ${content ? `<p><strong>Description:</strong> ${content}</p>` : ''}
      `;
      detailsPanel.style.display = 'block';
    }
  }
  window.zoomIn = function () {
    if (currentZoom < maxZoom) {
      currentZoom += zoomStep;
      applyZoom();
    }
  };
  window.zoomOut = function () {
    if (currentZoom > minZoom) {
      currentZoom -= zoomStep;
      applyZoom();
    }
  };
  window.resetZoom = function () {
    currentZoom = 1.0;
    applyZoom();
  };
  function applyZoom() {
    const flowContainer = document.querySelector('.flow-container');
    if (flowContainer) {
      flowContainer.style.transform = `scale(${currentZoom})`;
      flowContainer.style.transformOrigin = 'top left';
    }
    const zoomDisplay = document.getElementById('zoom-level');
    if (zoomDisplay) {
      zoomDisplay.textContent = `${Math.round(currentZoom * 100)}%`;
    }
  }
  window.closeDetails = function () {
    const detailsPanel = document.getElementById('details-panel');
    if (detailsPanel) {
      detailsPanel.style.display = 'none';
    }
  };
})();
