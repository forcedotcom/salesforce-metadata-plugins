(function () {
  // Get VS Code API
  const vscode = acquireVsCodeApi();

  // Permission set data
  let permissionSetData = window.permissionSet || {};
  let editMode = false;
  let hasChanges = false; // Track if any changes were made
  let changeLog = []; // Track all changes made

  // Edit mode button
  const editModeBtn = document.getElementById('editModeBtn');

  const labelElem = document.getElementById('permSetLabel');
  const descElem = document.getElementById('permSetDescription');
  let originalLabel = labelElem.textContent;
  let originalDescription = descElem.textContent;

  editModeBtn.addEventListener('click', function () {
    editMode = !editMode;
    document.body.classList.toggle('edit-mode', editMode);
    editModeBtn.classList.toggle('active', editMode);
    editModeBtn.innerHTML = editMode
      ? '<span class="edit-icon">💾</span> Save Changes'
      : '<span class="edit-icon">✏️</span> Edit Mode';

    // Toggle contenteditable for label and description
    labelElem.contentEditable = editMode;
    descElem.contentEditable = editMode;

    if (editMode) {
      // Store original values
      originalLabel = labelElem.textContent;
      originalDescription = descElem.textContent;
      // Reset changes
      hasChanges = false;
      changeLog = [];
    } else {
      // Check if label or description changed
      const newLabel = labelElem.textContent.trim();
      const newDesc = descElem.textContent.trim();

      if (newLabel !== originalLabel) {
        hasChanges = true;
        changeLog.push({
          type: 'metadata',
          field: 'Label',
          oldValue: originalLabel,
          newValue: newLabel,
        });
        permissionSetData.label = newLabel;
      }

      if (newDesc !== originalDescription) {
        hasChanges = true;
        changeLog.push({
          type: 'metadata',
          field: 'Description',
          oldValue: originalDescription,
          newValue: newDesc,
        });
        permissionSetData.description = newDesc;
      }

      // Show confirmation if changes were made
      if (hasChanges) {
        showChangeConfirmation();
      } else {
        console.log('No changes to save');
      }
    }
  });

  // Add click handlers to permission items and field badges
  document.addEventListener('click', function (e) {
    if (!editMode) return;

    const permItem = e.target.closest('.permission-item');
    if (permItem) {
      handlePermissionToggle(permItem);
      return;
    }

    const accessBadge = e.target.closest('.access-badge');
    if (accessBadge) {
      handleFieldPermissionToggle(accessBadge);
      return;
    }
  });

  function handlePermissionToggle(permItem) {
    // Get data attributes
    const objectName = permItem
      .closest('.permission-card')
      ?.querySelector('.object-name')?.textContent;
    const permType = permItem.querySelector('.permission-label')?.textContent.toLowerCase();

    if (!objectName || !permType) return;

    // Find the permission in data
    const objPerm = permissionSetData.objectPermissions.find((p) => p.object === objectName);
    if (!objPerm) return;

    // Toggle the permission
    const permissionMap = {
      read: 'allowRead',
      create: 'allowCreate',
      edit: 'allowEdit',
      delete: 'allowDelete',
      'view all': 'viewAllRecords',
      'modify all': 'modifyAllRecords',
    };

    const key = permissionMap[permType];
    if (key) {
      const oldValue = objPerm[key];
      objPerm[key] = !objPerm[key];
      hasChanges = true; // Mark that changes were made

      // Log the change
      changeLog.push({
        type: 'object',
        object: objectName,
        permission: permType,
        oldValue: oldValue,
        newValue: objPerm[key],
      });

      // Update UI
      const icon = permItem.querySelector('.icon-check, .icon-cross');
      if (icon) {
        icon.className = objPerm[key] ? 'icon-check' : 'icon-cross';
        icon.textContent = objPerm[key] ? '✓' : '✗';
      }

      // Visual feedback
      permItem.style.background = 'rgba(16, 185, 129, 0.3)';
      permItem.style.transform = 'scale(1.1)';
      setTimeout(() => {
        permItem.style.background = '';
        permItem.style.transform = '';
      }, 200);
    }
  }

  function handleFieldPermissionToggle(badge) {
    // Get field name and permission type
    const fieldRow = badge.closest('.field-permission-row');
    if (!fieldRow) return;

    const fieldNameElem = fieldRow.querySelector('.field-name');
    if (!fieldNameElem) return;

    const fieldText = fieldNameElem.textContent;
    const badgeText = badge.textContent.replace('✎', '').trim().toLowerCase();

    // Get object name from card header
    const objectName = fieldRow
      .closest('.permission-card')
      ?.querySelector('.object-name')?.textContent;
    if (!objectName) return;

    // Find the full field name
    const fullFieldName = objectName + '.' + fieldText;

    // Find the field permission in data
    const fieldPerm = permissionSetData.fieldPermissions.find((fp) => fp.field === fullFieldName);
    if (!fieldPerm) return;

    // Toggle based on badge type
    if (badgeText === 'read') {
      const oldValue = fieldPerm.readable;
      fieldPerm.readable = !fieldPerm.readable;
      updateFieldBadge(badge, fieldPerm.readable);
      hasChanges = true;

      // Log the change
      changeLog.push({
        type: 'field',
        object: objectName,
        field: fieldText,
        permission: 'Readable',
        oldValue: oldValue,
        newValue: fieldPerm.readable,
      });
    } else if (badgeText === 'edit') {
      const oldValue = fieldPerm.editable;
      fieldPerm.editable = !fieldPerm.editable;
      updateFieldBadge(badge, fieldPerm.editable);
      hasChanges = true;

      // Log the change
      changeLog.push({
        type: 'field',
        object: objectName,
        field: fieldText,
        permission: 'Editable',
        oldValue: oldValue,
        newValue: fieldPerm.editable,
      });
    }

    // Visual feedback
    fieldRow.style.background = 'rgba(16, 185, 129, 0.3)';
    fieldRow.style.transform = 'scale(1.02)';
    setTimeout(() => {
      fieldRow.style.background = '';
      fieldRow.style.transform = '';
    }, 200);
  }

  function updateFieldBadge(badge, enabled) {
    if (enabled) {
      badge.className = 'access-badge badge-enabled';
    } else {
      badge.className = 'access-badge badge-disabled';
    }
  }

  function showEditHint() {
    const hint = document.createElement('div');
    hint.className = 'edit-hint';
    hint.id = 'editHint';
    hint.innerHTML = '💡 Click to toggle';

    // Append to header-top instead of body
    const headerTop = document.querySelector('.header-top');
    if (headerTop) {
      headerTop.appendChild(hint);
    }

    // Auto-hide after 4 seconds
    setTimeout(() => {
      if (editMode) {
        // Only hide if still in edit mode
        hint.classList.add('fade-out');
        setTimeout(() => hint.remove(), 400);
      }
    }, 4000);
  }

  function removeEditHint() {
    const hint = document.getElementById('editHint');
    if (hint) {
      hint.classList.add('fade-out');
      setTimeout(() => hint.remove(), 400);
    }
  }

  function showChangeConfirmation() {
    // Create overlay
    const overlay = document.createElement('div');
    overlay.className = 'confirmation-overlay';

    // Create modal
    const modal = document.createElement('div');
    modal.className = 'confirmation-modal';

    // Build changes HTML
    let changesHTML = '';
    changeLog.forEach((change) => {
      if (change.type === 'metadata') {
        changesHTML += `
            <div class="change-item">
              <div><span class="object-name">📋 ${change.field}</span></div>
              <div class="permission-change">
                <span class="permission-value" style="color: #f59e0b;">"${change.oldValue || '(empty)'}"</span>
                →
                <span class="permission-value" style="color: #10b981;">"${change.newValue || '(empty)'}"</span>
              </div>
            </div>
          `;
      } else if (change.type === 'object') {
        changesHTML += `
            <div class="change-item">
              <div><span class="object-name">${change.object}</span></div>
              <div class="permission-change">
                <strong>${change.permission.charAt(0).toUpperCase() + change.permission.slice(1)}</strong>: 
                <span class="permission-value ${change.oldValue ? '' : 'disabled'}">${change.oldValue ? 'Enabled' : 'Disabled'}</span>
                →
                <span class="permission-value ${change.newValue ? '' : 'disabled'}">${change.newValue ? 'Enabled' : 'Disabled'}</span>
              </div>
            </div>
          `;
      } else if (change.type === 'field') {
        changesHTML += `
            <div class="change-item">
              <div><span class="object-name">${change.object}</span> → <span class="field-name">${change.field}</span></div>
              <div class="permission-change">
                <strong>${change.permission}</strong>: 
                <span class="permission-value ${change.oldValue ? '' : 'disabled'}">${change.oldValue ? 'Enabled' : 'Disabled'}</span>
                →
                <span class="permission-value ${change.newValue ? '' : 'disabled'}">${change.newValue ? 'Enabled' : 'Disabled'}</span>
              </div>
            </div>
          `;
      }
    });

    modal.innerHTML = `
        <h3>
          <span>📝</span>
          Review Changes (${changeLog.length})
        </h3>
        <div class="changes-list">
          ${changesHTML}
        </div>
        <div class="modal-buttons">
          <button class="modal-btn modal-btn-cancel" id="cancelBtn">Cancel</button>
          <button class="modal-btn modal-btn-confirm" id="confirmBtn">Confirm & Save</button>
        </div>
      `;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    // Button handlers
    document.getElementById('cancelBtn').addEventListener('click', function () {
      overlay.remove();
      // Re-enable edit mode
      editMode = true;
      document.body.classList.add('edit-mode');
      editModeBtn.classList.add('active');
      editModeBtn.innerHTML = '<span class="edit-icon">💾</span> Save Changes';
    });

    document.getElementById('confirmBtn').addEventListener('click', function () {
      overlay.remove();
      saveChanges();
    });

    // Close on overlay click
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) {
        overlay.remove();
        // Re-enable edit mode
        editMode = true;
        document.body.classList.add('edit-mode');
        editModeBtn.classList.add('active');
        editModeBtn.innerHTML = '<span class="edit-icon">💾</span> Save Changes';
      }
    });
  }

  function saveChanges() {
    // Send updated permission set to extension
    vscode.postMessage({
      command: 'savePermissionSet',
      payload: {
        data: permissionSetData,
        filePath: permissionSetData.filePath,
      },
    });

    // Show modern save notification in center
    const overlay = document.createElement('div');
    overlay.className = 'save-overlay';

    const notification = document.createElement('div');
    notification.className = 'save-notification';
    notification.innerHTML = `
        <div class="save-spinner"></div>
        <div class="save-content">
          <div class="save-icon">💾</div>
          <div class="save-text">Saving changes...</div>
        </div>
      `;

    overlay.appendChild(notification);
    document.body.appendChild(overlay);

    setTimeout(() => {
      overlay.classList.add('fade-out');
      setTimeout(() => overlay.remove(), 400);
    }, 2000);
  }

  // Listen for messages from extension
  window.addEventListener('message', (event) => {
    const message = event.data;
    switch (message.command) {
      case 'saveDone':
        console.log('Save completed successfully');
        break;
      case 'saveError':
        alert('Error saving changes: ' + message.error);
        break;
    }
  });
})();
