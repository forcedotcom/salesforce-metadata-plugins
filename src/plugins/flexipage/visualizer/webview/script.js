(function () {
  // Get viewport elements
  const viewportFrame = document.getElementById('viewport-frame');
  const viewportWrapper = viewportFrame.parentElement;
  const viewportContainer = viewportWrapper.parentElement;
  const scaleValueElement = document.getElementById('scale-value');
  const formFactorButtons = document.querySelectorAll('.form-factor-btn');
  const regionsContainer = document.querySelector('.regions-container');

  // Form factor dimensions - Updated with preferred dimensions
  const formFactorDimensions = {
    Large: { width: 1200, label: 'Desktop (1200px)' },
    MediumLandscape: { width: 992, label: 'Tablet Landscape (992px)' },
    Medium: { width: 768, label: 'Tablet Portrait (768px)' },
    Small: { width: 360, label: 'Mobile (360px)' },
  };

  // CSS Grid configuration for each form factor (injected by renderer)
  const gridConfig = window.__flexiGridConfig || {};

  // Supported form factors (injected by renderer)
  const supportedFormFactors = window.__flexiSupportedFormFactors || ['Large'];

  // Get saved form factor from localStorage or default to first supported
  const savedFormFactor = localStorage.getItem('flexipage-form-factor');
  const defaultFormFactor = supportedFormFactors[0] || 'Large';
  let currentFormFactor =
    savedFormFactor && supportedFormFactors.includes(savedFormFactor)
      ? savedFormFactor
      : defaultFormFactor;

  // Calculate and apply scale to fit viewport in container
  function updateScale() {
    const dimInfo = formFactorDimensions[currentFormFactor];
    if (!dimInfo) return;

    const viewportWidth = dimInfo.width;
    const availableWidth = viewportContainer.parentElement.clientWidth - 40; // Account for container padding

    // Set the container width to match form factor
    viewportContainer.style.width = viewportWidth + 'px';

    // Always calculate scale to fill available space
    const scale = availableWidth / viewportWidth;
    const scalePercent = Math.round(scale * 100);

    // Apply scale (can be up or down)
    viewportContainer.style.transform = 'scale(' + scale + ')';

    // Update scale value in header
    if (scaleValueElement) {
      scaleValueElement.textContent = scalePercent + '%';
    }
  }

  // Apply form factor
  function applyFormFactor(formFactor) {
    currentFormFactor = formFactor;
    localStorage.setItem('flexipage-form-factor', formFactor);

    // Update button states
    formFactorButtons.forEach((btn) => {
      if (btn.dataset.formFactor === formFactor) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    // Update viewport frame
    viewportFrame.className = 'viewport-frame ' + formFactor.toLowerCase();

    // Apply CSS Grid styles from config
    const grid = gridConfig[formFactor];
    if (grid && regionsContainer) {
      regionsContainer.style.display = 'grid';
      regionsContainer.style.gridTemplateColumns = grid['grid-template-columns'];
      regionsContainer.style.gridTemplateRows = grid['grid-template-rows'];
      regionsContainer.style.gridTemplateAreas = grid['grid-template-areas'];
      regionsContainer.style.gap = '16px';
    } else {
      // Fallback to flex layout if no grid config
      regionsContainer.style.display = 'flex';
      regionsContainer.style.flexWrap = 'wrap';
      regionsContainer.style.gap = '16px';
    }

    // Update scale after a small delay to ensure viewport width is updated
    setTimeout(updateScale, 50);
  }

  // Add click handlers to buttons
  formFactorButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const formFactor = btn.dataset.formFactor;
      applyFormFactor(formFactor);
    });
  });

  // Handle window resize
  let resizeTimeout;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(updateScale, 100);
  });

  // Apply initial form factor
  applyFormFactor(currentFormFactor);
})();
