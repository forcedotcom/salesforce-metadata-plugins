/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

(function () {
  'use strict';
  const gridConfig = window.__flexiGridConfig || {};
  const supportedFormFactors = window.__flexiSupportedFormFactors || ['Large'];
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  function init() {
    console.log('FlexiPage viewer initialized');
    setupFormFactorSwitching();
  }
  function setupFormFactorSwitching() {
    const formFactorButtons = document.querySelectorAll('[data-form-factor]');
    formFactorButtons.forEach((button) => {
      button.addEventListener('click', function () {
        const formFactor = this.getAttribute('data-form-factor');
        switchToFormFactor(formFactor);
      });
    });
  }
  function switchToFormFactor(formFactor) {
    console.log('Switching to form factor:', formFactor);
  }
})();
