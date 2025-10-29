/**
 * React Preview Webview Client-Side Script
 * 
 * Handles iframe loading, connection status, and hot reload detection
 */

(function() {
  const iframe = document.getElementById('preview-frame');
  const statusIndicator = document.getElementById('status-indicator');
  const statusText = statusIndicator.querySelector('.status-text');
  const errorMessage = document.getElementById('error-message');
  const refreshBtn = document.getElementById('refresh-btn');
  
  let checkInterval;
  let lastLoadTime = Date.now();
  let loadCount = 0;

  /**
   * Check if dev server is accessible
   */
  async function checkServerStatus() {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);
      
      const response = await fetch(iframe.src, { 
        method: 'HEAD', 
        mode: 'no-cors',
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      setConnected(true);
    } catch (error) {
      console.warn('[React Preview] Server check failed:', error.message);
      setConnected(false);
    }
  }

  /**
   * Update connection status UI
   */
  function setConnected(connected) {
    if (connected) {
      statusIndicator.className = 'status-indicator connected';
      statusText.textContent = 'Connected';
      errorMessage.style.display = 'none';
      iframe.style.display = 'block';
    } else {
      statusIndicator.className = 'status-indicator error';
      statusText.textContent = 'Server Not Running';
      errorMessage.style.display = 'block';
      iframe.style.display = 'none';
    }
  }

  /**
   * Detect iframe reload (hot reload from Vite HMR)
   */
  iframe.addEventListener('load', () => {
    const now = Date.now();
    loadCount++;
    
    // First load
    if (loadCount === 1) {
      console.log('[React Preview] Initial load complete');
      setConnected(true);
      lastLoadTime = now;
      return;
    }
    
    // Subsequent loads (hot reload)
    if (now - lastLoadTime > 500) {
      console.log('[React Preview] Content reloaded - Hot reload detected!');
      setConnected(true);
      
      // Flash status to indicate reload
      statusText.textContent = 'Reloaded ✓';
      setTimeout(() => {
        statusText.textContent = 'Connected';
      }, 1500);
    }
    
    lastLoadTime = now;
  });

  /**
   * Handle iframe errors
   */
  iframe.addEventListener('error', (e) => {
    console.error('[React Preview] Iframe error:', e);
    setConnected(false);
  });

  /**
   * Refresh button handler
   */
  refreshBtn.addEventListener('click', () => {
    console.log('[React Preview] Manual refresh triggered');
    iframe.src = iframe.src;
  });

  /**
   * Check server status periodically
   */
  checkInterval = setInterval(checkServerStatus, 3000);
  
  // Initial check
  setTimeout(checkServerStatus, 500);

  /**
   * Cleanup on unload
   */
  window.addEventListener('unload', () => {
    if (checkInterval) {
      clearInterval(checkInterval);
    }
  });

  console.log('[React Preview] Client script initialized');
})();

