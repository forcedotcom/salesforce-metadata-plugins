/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Host→panel adapter (`PermissionSetData` → `PermissionSetView`). The
 * implementation lives in `../../../selection/toPermissionSetView` (outside the
 * Vite-wiped `ui/` tree) because the SelectionGraph projection — imported by
 * the host-side parser — calls it as a VALUE. Re-exported here so UI callers
 * keep their existing import path and there is ONE source of truth.
 */

export { toPermissionSetView } from '../../../selection/toPermissionSetView';
