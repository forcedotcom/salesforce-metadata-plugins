/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

(function () {
  'use strict';
  let isEditMode = false;
  let originalData = null;
  let permissionChanges = {
    flowAccesses: {},
    objectPermissions: {},
    fieldPermissions: {},
    userPermissions: {},
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  function init() {
    console.log('PermissionSet viewer initialized');
    if (window.permissionSet) {
      originalData = JSON.parse(JSON.stringify(window.permissionSet));
    }
    setupEditMode();
    setupFilteringAndSearch();
    setupExpandCollapse();
    setupMessageHandlers();
  }
  function setupEditMode() {
    const editModeBtn = document.getElementById('editModeBtn');
    if (!editModeBtn) return;
    editModeBtn.addEventListener('click', function () {
      isEditMode = !isEditMode;
      if (isEditMode) {
        enterEditMode();
      } else {
        exitEditMode();
      }
    });
  }
  function enterEditMode() {
    console.log('Entering edit mode');
    const label = document.getElementById('permSetLabel');
    const description = document.getElementById('permSetDescription');
    if (label) {
      label.setAttribute('contenteditable', 'true');
      label.classList.add('editing');
      label.focus();
    }
    if (description) {
      description.setAttribute('contenteditable', 'true');
      description.classList.add('editing');
    }
    makePermissionBadgesClickable();
    makeObjectPermissionsClickable();
    makeFieldPermissionsClickable();
    const editModeBtn = document.getElementById('editModeBtn');
    if (editModeBtn) {
      editModeBtn.textContent = '💾 Save Changes';
      editModeBtn.classList.add('save-mode');
      editModeBtn.title = 'Save changes';
    }
    document.body.classList.add('edit-mode');
    showNotification('Edit mode enabled. Click on any permission to toggle it.', 'info');
  }
  function makePermissionBadgesClickable() {
    document.querySelectorAll('.flow-access .access-badge').forEach((badge) => {
      badge.classList.add('editable-badge');
      badge.style.cursor = 'pointer';
      const flowCard = badge.closest('.flow-access');
      const flowName = flowCard.querySelector('.flow-name')?.textContent;
      badge.onclick = function () {
        const isEnabled = badge.classList.contains('badge-enabled');
        toggleBadgeState(badge, !isEnabled);
        if (!permissionChanges.flowAccesses[flowName]) {
          permissionChanges.flowAccesses[flowName] = {};
        }
        permissionChanges.flowAccesses[flowName].enabled = !isEnabled;
      };
    });
    document.querySelectorAll('.user-permission .access-badge').forEach((badge) => {
      badge.classList.add('editable-badge');
      badge.style.cursor = 'pointer';
      const userCard = badge.closest('.user-permission');
      const userName = userCard.querySelector('.user-perm-name')?.textContent;
      badge.onclick = function () {
        const isEnabled = badge.classList.contains('badge-enabled');
        toggleBadgeState(badge, !isEnabled);
        if (!permissionChanges.userPermissions[userName]) {
          permissionChanges.userPermissions[userName] = {};
        }
        permissionChanges.userPermissions[userName].enabled = !isEnabled;
      };
    });
  }
  function makeObjectPermissionsClickable() {
    document.querySelectorAll('.object-permission .permission-item').forEach((item) => {
      item.classList.add('editable-permission');
      item.style.cursor = 'pointer';
      const objectCard = item.closest('.object-permission');
      const objectName = objectCard.querySelector('.object-name')?.textContent;
      const permissionLabel = item.querySelector('.permission-label')?.textContent;
      const icon = item.querySelector('.icon-check, .icon-cross');
      item.onclick = function () {
        const isEnabled = icon.classList.contains('icon-check');
        togglePermissionIcon(icon, !isEnabled);
        if (!permissionChanges.objectPermissions[objectName]) {
          permissionChanges.objectPermissions[objectName] = {};
        }
        const permField = getObjectPermissionField(permissionLabel);
        permissionChanges.objectPermissions[objectName][permField] = !isEnabled;
      };
    });
  }
  function makeFieldPermissionsClickable() {
    document.querySelectorAll('.field-permission-row .access-badge').forEach((badge) => {
      badge.classList.add('editable-badge');
      badge.style.cursor = 'pointer';
      const row = badge.closest('.field-permission-row');
      const card = badge.closest('.field-permission');
      const objectName = card.querySelector('.object-name')?.textContent;
      const fieldName = row.querySelector('.field-name')?.textContent;
      const permissionType = badge.textContent.trim();
      badge.onclick = function () {
        const isEnabled = badge.classList.contains('badge-enabled');
        toggleBadgeState(badge, !isEnabled);
        const fieldKey = `${objectName}.${fieldName}`;
        if (!permissionChanges.fieldPermissions[fieldKey]) {
          permissionChanges.fieldPermissions[fieldKey] = {};
        }
        const permField = permissionType === 'Read' ? 'readable' : 'editable';
        permissionChanges.fieldPermissions[fieldKey][permField] = !isEnabled;
      };
    });
  }
  function toggleBadgeState(badge, enable) {
    if (enable) {
      badge.classList.remove('badge-disabled');
      badge.classList.add('badge-enabled');
    } else {
      badge.classList.remove('badge-enabled');
      badge.classList.add('badge-disabled');
    }
  }
  function togglePermissionIcon(icon, enable) {
    if (enable) {
      icon.classList.remove('icon-cross');
      icon.classList.add('icon-check');
      icon.textContent = '✓';
    } else {
      icon.classList.remove('icon-check');
      icon.classList.add('icon-cross');
      icon.textContent = '✗';
    }
  }
  function getObjectPermissionField(label) {
    const map = {
      Read: 'allowRead',
      Create: 'allowCreate',
      Edit: 'allowEdit',
      Delete: 'allowDelete',
      'View All': 'viewAllRecords',
      'Modify All': 'modifyAllRecords',
    };
    return map[label] || label.toLowerCase();
  }
  function exitEditMode() {
    console.log('Exiting edit mode - saving changes');
    const label = document.getElementById('permSetLabel');
    const description = document.getElementById('permSetDescription');
    const changes = {
      label: label ? label.textContent.trim() : originalData?.label,
      description: description ? description.textContent.trim() : originalData?.description,
    };
    if (label) {
      label.setAttribute('contenteditable', 'false');
      label.classList.remove('editing');
    }
    if (description) {
      description.setAttribute('contenteditable', 'false');
      description.classList.remove('editing');
    }
    document.body.classList.remove('edit-mode');
    document.querySelectorAll('.editable-badge, .editable-permission').forEach((el) => {
      el.classList.remove('editable-badge', 'editable-permission');
      el.style.cursor = '';
      el.onclick = null;
    });
    const editModeBtn = document.getElementById('editModeBtn');
    if (editModeBtn) {
      editModeBtn.innerHTML = '<span class="edit-icon">✏️</span> Edit Mode';
      editModeBtn.classList.remove('save-mode');
      editModeBtn.title = 'Toggle Edit Mode';
    }
    saveChanges(changes);
  }
  function saveChanges(basicChanges) {
    if (typeof vscode !== 'undefined') {
      const permSet = window.permissionSet || originalData;
      const updatedPermSet = {
        ...permSet,
        label: basicChanges.label,
        description: basicChanges.description,
      };
      if (Object.keys(permissionChanges.flowAccesses).length > 0) {
        updatedPermSet.flowAccesses = updatedPermSet.flowAccesses.map((flow) => {
          const changes = permissionChanges.flowAccesses[flow.flow];
          return changes ? { ...flow, ...changes } : flow;
        });
      }
      if (Object.keys(permissionChanges.objectPermissions).length > 0) {
        updatedPermSet.objectPermissions = updatedPermSet.objectPermissions.map((perm) => {
          const changes = permissionChanges.objectPermissions[perm.object];
          return changes ? { ...perm, ...changes } : perm;
        });
      }
      if (Object.keys(permissionChanges.fieldPermissions).length > 0) {
        updatedPermSet.fieldPermissions = updatedPermSet.fieldPermissions.map((perm) => {
          const changes = permissionChanges.fieldPermissions[perm.field];
          return changes ? { ...perm, ...changes } : perm;
        });
      }
      if (Object.keys(permissionChanges.userPermissions).length > 0) {
        updatedPermSet.userPermissions = updatedPermSet.userPermissions.map((perm) => {
          const changes = permissionChanges.userPermissions[perm.name];
          return changes ? { ...perm, ...changes } : perm;
        });
      }
      vscode.postMessage({
        command: 'savePermissionSet',
        payload: { filePath: permSet.filePath, data: updatedPermSet },
      });
      permissionChanges = {
        flowAccesses: {},
        objectPermissions: {},
        fieldPermissions: {},
        userPermissions: {},
      };
      showNotification('Saving changes...', 'info');
    } else {
      console.error('vscode API not available');
      showNotification('Failed to save: vscode API not available', 'error');
    }
  }
  function setupMessageHandlers() {
    if (typeof vscode === 'undefined') return;
    window.addEventListener('message', (event) => {
      const message = event.data;
      switch (message.command) {
        case 'saveDone':
          showNotification('Changes saved successfully!', 'success');
          if (window.permissionSet) {
            originalData = JSON.parse(JSON.stringify(window.permissionSet));
          }
          break;
        case 'saveError':
          showNotification(`Failed to save: ${message.error}`, 'error');
          revertChanges();
          break;
        case 'triggerSave':
          if (isEditMode) {
            exitEditMode();
          }
          break;
        case 'triggerReset':
          revertChanges();
          break;
      }
    });
  }
  function revertChanges() {
    if (!originalData) return;
    showNotification('Reverting changes...', 'info');
    permissionChanges = {
      flowAccesses: {},
      objectPermissions: {},
      fieldPermissions: {},
      userPermissions: {},
    };
    if (isEditMode) {
      isEditMode = false;
      exitEditMode();
    }
    location.reload();
  }
  function showNotification(message, type = 'info') {
    let notification = document.getElementById('notification');
    if (!notification) {
      notification = document.createElement('div');
      notification.id = 'notification';
      notification.className = 'notification';
      document.body.appendChild(notification);
    }
    notification.textContent = message;
    notification.className = `notification notification-${type} show`;
    setTimeout(() => {
      notification.classList.remove('show');
    }, 3000);
  }
  function setupFilteringAndSearch() {
    const searchInputs = document.querySelectorAll('[data-search]');
    searchInputs.forEach((input) => {
      input.addEventListener('input', function () {
        const searchTerm = this.value.toLowerCase();
        const targetSection = this.getAttribute('data-search');
        filterSection(targetSection, searchTerm);
      });
    });
  }
  function filterSection(sectionId, searchTerm) {
    const section = document.getElementById(sectionId);
    if (!section) return;
    const items = section.querySelectorAll('[data-filterable]');
    items.forEach((item) => {
      const text = item.textContent.toLowerCase();
      item.style.display = text.includes(searchTerm) ? '' : 'none';
    });
  }
  function setupExpandCollapse() {
    const toggleButtons = document.querySelectorAll('[data-toggle]');
    toggleButtons.forEach((button) => {
      button.addEventListener('click', function () {
        const targetId = this.getAttribute('data-toggle');
        const target = document.getElementById(targetId);
        if (target) {
          target.classList.toggle('collapsed');
          this.classList.toggle('expanded');
        }
      });
    });
  }
})();
