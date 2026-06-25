/**
 * Copyright (c) 2025, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

// Jest stub for side-effect CSS imports. core-sdk now ships React components
// (MarqueeSelection, VibeEditPanel, useVibeEdit) whose modules `import './x.css'`;
// tests that transitively load core-sdk's index map CSS to this no-op so Jest
// does not try to parse the stylesheet as JavaScript.
const content = '';
export default content;
