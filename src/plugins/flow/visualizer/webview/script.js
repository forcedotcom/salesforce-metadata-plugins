
// Store flow data for JavaScript access
const flowData = window.flowData || { elements: [], variables: [], metadata: {} };

// Utilities for diagram generation
function sanitizeId(id) {
    return String(id || '').replace(/[^a-zA-Z0-9_]/g, '_');
}

function escapeLabel(label) {
    return String(label || '').replace(/"/g, '&quot;');
}

function generateMermaidDiagram(flow) {
    let diagram = 'flowchart TD\n';

    // Nodes
    (flow.elements || []).forEach(element => {
        const nodeId = sanitizeId(element.name);
        const nodeLabel = escapeLabel(element.label);
        switch (element.type) {
            case 'start':
                diagram += '    ' + nodeId + '([' + nodeLabel + '])\n';
                break;
            case 'screen':
                diagram += '    ' + nodeId + '["  ' + nodeLabel + '  "]\n';
                break;
            case 'decision':
                diagram += '    ' + nodeId + '{' + nodeLabel + '}\n';
                break;
            case 'recordCreate':
                diagram += '    ' + nodeId + '["📝 Create: ' + nodeLabel + '"]\n';
                break;
            case 'recordUpdate':
                diagram += '    ' + nodeId + '["✏️ Update: ' + nodeLabel + '"]\n';
                break;
            case 'recordLookup':
                diagram += '    ' + nodeId + '["🔍 Lookup: ' + nodeLabel + '"]\n';
                break;
            case 'assignment':
                diagram += '    ' + nodeId + '[==' + nodeLabel + '==]\n';
                break;
            default:
                diagram += '    ' + nodeId + '[' + nodeLabel + ']\n';
        }
    });

    diagram += '\n';

    // Connections
    (flow.elements || []).forEach(element => {
        const fromId = sanitizeId(element.name);
        if (element.type === 'decision' && element.rules) {
            (element.rules || []).forEach(rule => {
                if (rule.connector) {
                    const toId = sanitizeId(rule.connector);
                    const ruleLabel = escapeLabel(rule.label);
                    diagram += '    ' + fromId + ' -->|' + ruleLabel + '| ' + toId + '\n';
                }
            });
            if (element.defaultConnector) {
                const toId = sanitizeId(element.defaultConnector);
                diagram += '    ' + fromId + ' -.->|Default| ' + toId + '\n';
            }
        } else if (element.connector) {
            const toId = sanitizeId(element.connector);
            diagram += '    ' + fromId + ' --> ' + toId + '\n';
        }
    });

    // Class defs and link styles
    diagram += '\n';
    diagram += '    classDef startClass fill:#2d3748,stroke:#10b981,color:#fff,font-weight:600,font-size:15px\n';
    diagram += '    classDef screenClass fill:#2d3748,stroke:#3b82f6,color:#fff,font-weight:600,font-size:15px\n';
    diagram += '    classDef decisionClass fill:#2d3748,stroke:#f59e0b,color:#fff,font-weight:600,font-size:12px\n';
    diagram += '    classDef recordClass fill:#2d3748,stroke:#8b5cf6,color:#fff,font-weight:600,font-size:14px\n';
    diagram += '    classDef assignmentClass fill:#2d3748,stroke:#06b6d4,color:#fff,font-weight:600,font-size:14px\n';
    diagram += '\n';
    diagram += '    linkStyle default stroke:#64748b,fill:none\n';
    diagram += '\n';

    // Apply classes
    (flow.elements || []).forEach(element => {
        const nodeId = sanitizeId(element.name);
        switch (element.type) {
            case 'start':
                diagram += '    class ' + nodeId + ' startClass\n';
                break;
            case 'screen':
                diagram += '    class ' + nodeId + ' screenClass\n';
                break;
            case 'decision':
                diagram += '    class ' + nodeId + ' decisionClass\n';
                break;
            case 'recordCreate':
            case 'recordUpdate':
            case 'recordLookup':
                diagram += '    class ' + nodeId + ' recordClass\n';
                break;
            case 'assignment':
                diagram += '    class ' + nodeId + ' assignmentClass\n';
                break;
        }
    });

    return diagram;
}

function updateStats(flow) {
    const elements = flow.elements || [];
    const screens = elements.filter(e => e.type === 'screen').length;
    const decisions = elements.filter(e => e.type === 'decision').length;
    const operations = elements.filter(e => e.type === 'recordCreate' || e.type === 'recordUpdate' || e.type === 'recordLookup').length;
    const variables = (flow.variables || []).length;
    const setText = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = String(value); };
    setText('stat-screens', screens);
    setText('stat-decisions', decisions);
    setText('stat-operations', operations);
    setText('stat-variables', variables);
}

// Build mapping of sanitized id to element name
const idToElementMap = {};
(flowData.elements || []).forEach(el => {
    const sanitizedId = sanitizeId(el.name);
    idToElementMap[sanitizedId] = el.name;
});

console.log('ID to Element Map:', idToElementMap);
console.log('Flow elements:', (flowData.elements || []).map(e => e.name));

mermaid.initialize({
    startOnLoad: false,
    theme: 'base',
    themeVariables: {
        primaryColor: '#2d3748',
        primaryTextColor: '#fff',
        primaryBorderColor: '#4a5568',
        lineColor: '#64748b',
        secondaryColor: '#2d3748',
        tertiaryColor: '#2d3748',
        nodeSpacing: 50,
        nodePadding: 20,
        rankSpacing: 50
    },
    flowchart: {
        useMaxWidth: true,
        htmlLabels: true,
        curve: 'basis',
        padding: 20,
        nodeSpacing: 80,
        rankSpacing: 80,
        diagramPadding: 20
    }
});

// Inject generated diagram content then render and set up handlers
(function renderFlow() {
    const pre = document.querySelector('pre.mermaid');
    if (!pre) return;
    pre.textContent = generateMermaidDiagram(flowData);
    updateStats(flowData);
    // Render Mermaid
    mermaid.run().then(() => {
        console.log('Mermaid rendering complete');
        setupClickHandlers();
    });
})();

// Zoom and Pan functionality
let scale = 1;
let translateX = 0;
let translateY = 0;
let isPanning = false;
let startX = 0;
let startY = 0;

const flowDiagram = document.getElementById('flow-diagram');
const container = document.getElementById('diagram-container');
const zoomLevelDisplay = document.getElementById('zoom-level');

function updateTransform() {
    flowDiagram.style.transform = 'translate(' + translateX + 'px, ' + translateY + 'px) scale(' + scale + ')';
    zoomLevelDisplay.textContent = Math.round(scale * 100) + '%';
}

function zoomIn() {
    scale = Math.min(scale + 0.2, 3);
    updateTransform();
}

function zoomOut() {
    scale = Math.max(scale - 0.2, 0.3);
    updateTransform();
}

function resetZoom() {
    scale = 1;
    translateX = 0;
    translateY = 0;
    updateTransform();
}

// Mouse wheel zoom
container.addEventListener('wheel', (e) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    scale = Math.max(0.3, Math.min(3, scale + delta));
    updateTransform();
}, { passive: false });

// Pan functionality
container.addEventListener('mousedown', (e) => {
    if (e.target.closest('.node')) return; // Don't pan when clicking on nodes
    isPanning = true;
    startX = e.clientX - translateX;
    startY = e.clientY - translateY;
    container.classList.add('panning');
});

document.addEventListener('mousemove', (e) => {
    if (!isPanning) return;
    translateX = e.clientX - startX;
    translateY = e.clientY - startY;
    updateTransform();
});

document.addEventListener('mouseup', () => {
    isPanning = false;
    container.classList.remove('panning');
});

// Add click handlers after Mermaid renders
function setupClickHandlers() {
    console.log('=== Setting up click handlers ===');

    // Try multiple selectors to find nodes
    const svgElement = document.querySelector('.mermaid svg');
    if (!svgElement) {
        console.error('SVG element not found!');
        return;
    }

    console.log('SVG found:', svgElement);

    // Get all node groups - try different selectors
    let nodeGroups = svgElement.querySelectorAll('g.node');

    if (nodeGroups.length === 0) {
        // Try alternative selector
        nodeGroups = svgElement.querySelectorAll('g[class*="flowchart-"]');
        console.log('Using alternative selector, found:', nodeGroups.length, 'nodes');
    } else {
        console.log('Found', nodeGroups.length, 'nodes with .node selector');
    }

    if (nodeGroups.length === 0) {
        console.error('No node groups found in SVG!');
        console.log('SVG innerHTML preview:', svgElement.innerHTML.substring(0, 500));
        return;
    }

    let handlersAdded = 0;

    nodeGroups.forEach((group, index) => {
        // Make it visually obvious it's clickable
        group.style.cursor = 'pointer';

        // Try to get the ID from the group element
        const groupId = group.getAttribute('id');
        console.log('Node ' + index + ': id="' + groupId + '", classes="' + group.className.baseVal + '"');

        // Add click handler
        group.addEventListener('click', function (e) {
            e.stopPropagation();
            e.preventDefault();

            console.log('=== CLICK DETECTED ===');
            console.log('Group ID:', groupId);
            console.log('Group classes:', this.className.baseVal);

            // Extract node ID from the id attribute or class
            let nodeId = null;

            // Method 1: From id attribute (e.g., "flowchart-Start-123")
            if (groupId) {
                const match = groupId.match(/flowchart-(.+?)-\d+$/);
                if (match) {
                    nodeId = match[1];
                }
            }

            // Method 2: From class attribute
            if (!nodeId) {
                const classes = this.className.baseVal.split(' ');
                for (const cls of classes) {
                    if (cls.startsWith('flowchart-')) {
                        const match = cls.match(/flowchart-(.+?)-\d+$/);
                        if (match) {
                            nodeId = match[1];
                            break;
                        }
                    }
                }
            }

            console.log('Extracted node ID:', nodeId);

            if (nodeId && idToElementMap[nodeId]) {
                const elementName = idToElementMap[nodeId];
                console.log('Mapped to element:', elementName);
                showElementDetails(elementName);
            } else {
                console.error('Could not map node ID to element');
                console.log('Node ID:', nodeId);
                console.log('Available mappings:', idToElementMap);
            }
        });

        handlersAdded++;
    });

    console.log('Successfully added ' + handlersAdded + ' click handlers');
}

function showElementDetails(elementName) {
    console.log('showElementDetails called with:', elementName);

    // Find the element by name (exact match)
    const element = flowData.elements.find(el => el.name === elementName);

    if (!element) {
        console.error('Element not found for name:', elementName);
        console.error('Available elements:', flowData.elements.map(el => el.name));
        return;
    }

    console.log('Found element:', element);

    const panel = document.getElementById('details-panel');
    const content = document.getElementById('details-content');

    // Build details HTML
    let html = '<h2>' + escapeHtml(element.label);

    // Add type badge
    const typeColors = {
        'start': 'background:#10b981;color:#fff',
        'screen': 'background:#3b82f6;color:#fff',
        'decision': 'background:#f59e0b;color:#fff',
        'recordCreate': 'background:#8b5cf6;color:#fff',
        'recordUpdate': 'background:#8b5cf6;color:#fff',
        'recordLookup': 'background:#8b5cf6;color:#fff',
        'assignment': 'background:#06b6d4;color:#fff'
    };
    const typeStyle = typeColors[element.type] || 'background:#64748b;color:#fff';
    html += '<span class="element-type-badge" style="' + typeStyle + '">' + element.type + '</span>';
    html += '</h2>';

    // Element Name
    html += '<div class="detail-section">';
    html += '<div class="detail-label">Element Name</div>';
    html += '<div class="detail-value">' + escapeHtml(element.name) + '</div>';
    html += '</div>';

    // Description
    if (element.description) {
        html += '<div class="detail-section">';
        html += '<div class="detail-label">Description</div>';
        html += '<div class="detail-value" style="color:#94a3b8;font-style:italic">' + escapeHtml(element.description) + '</div>';
        html += '</div>';
    }

    // Object Type (for record operations)
    if (element.object) {
        html += '<div class="detail-section">';
        html += '<div class="detail-label">Salesforce Object</div>';
        html += '<div class="detail-value" style="color:#3b82f6;font-weight:600">' + escapeHtml(element.object) + '</div>';
        html += '</div>';
    }

    // Connector
    if (element.connector) {
        html += '<div class="detail-section">';
        html += '<div class="detail-label">Next Element</div>';
        html += '<div class="detail-value">' + escapeHtml(element.connector) + '</div>';
        html += '</div>';
    }

    // Screen Fields
    if (element.fields && element.fields.length > 0) {
        html += '<div class="detail-section">';
        html += '<div class="detail-label">Fields (' + element.fields.length + ')</div>';
        element.fields.forEach(field => {
            html += '<div class="field-item">';
            html += '<div class="field-name">' + escapeHtml(field.name) + '</div>';

            // Field Text (Label/Description)
            if (field.fieldText) {
                html += '<div class="field-type" style="color:#94a3b8;font-style:italic">' + escapeHtml(field.fieldText) + '</div>';
            }

            // Field Type
            if (field.fieldType) {
                html += '<div class="field-type">Type: ' + escapeHtml(field.fieldType) + '</div>';
            }

            // Data Type
            if (field.dataType) {
                html += '<div class="field-type">Data Type: ' + escapeHtml(field.dataType) + '</div>';
            }

            // Object Type (for object fields)
            if (field.objectType) {
                html += '<div class="field-type">Object: ' + escapeHtml(field.objectType) + '</div>';
            }

            // Required Status
            if (field.isRequired || field.required) {
                html += '<div class="field-type" style="color:#ef4444;font-weight:600">✓ Required</div>';
            }

            // Default Value
            if (field.defaultValue) {
                html += '<div class="field-type">Default: ' + escapeHtml(field.defaultValue) + '</div>';
            }

            html += '</div>';
        });
        html += '</div>';
    }

    // Decision Rules
    if (element.rules && element.rules.length > 0) {
        html += '<div class="detail-section">';
        html += '<div class="detail-label">Decision Rules (' + element.rules.length + ')</div>';
        element.rules.forEach((rule, index) => {
            html += '<div class="rule-item">';
            html += '<div class="rule-label">Rule ' + (index + 1) + ': ' + escapeHtml(rule.label) + '</div>';

            if (rule.conditions && rule.conditions.length > 0) {
                html += '<div style="margin-top:8px;color:#94a3b8;font-size:11px;font-weight:600">CONDITIONS:</div>';
                rule.conditions.forEach(cond => {
                    html += '<div class="condition-item" style="margin-top:4px;margin-left:8px">';
                    html += '<div style="font-size:12px;color:#cbd5e1">';
                    html += escapeHtml(cond.leftValue || '') + ' ';
                    html += '<span style="color:#f59e0b;font-weight:600">' + escapeHtml(cond.operator || '') + '</span> ';
                    html += escapeHtml(cond.rightValue || '');
                    html += '</div>';
                    html += '</div>';
                });
            }

            if (rule.connector) {
                html += '<div style="margin-top:8px;color:#10b981;font-size:11px">→ Next: ' + escapeHtml(rule.connector) + '</div>';
            }
            html += '</div>';
        });
        html += '</div>';
    }

    // Default Connector for Decisions
    if (element.defaultConnector) {
        html += '<div class="detail-section">';
        html += '<div class="detail-label">Default Path</div>';
        html += '<div class="detail-value">' + escapeHtml(element.defaultConnector) + '</div>';
        html += '</div>';
    }

    // Record Create/Update Details
    if (element.inputAssignments && element.inputAssignments.length > 0) {
        html += '<div class="detail-section">';
        html += '<div class="detail-label">Field Assignments (' + element.inputAssignments.length + ')</div>';
        element.inputAssignments.forEach(assignment => {
            html += '<div class="field-item" style="border-left:3px solid #8b5cf6;padding-left:12px;margin-top:8px">';
            html += '<div class="field-name" style="color:#e2e8f0;font-weight:600">' + escapeHtml(assignment.field || '') + '</div>';
            html += '<div class="field-type" style="color:#94a3b8">= ' + escapeHtml(assignment.value || '') + '</div>';
            html += '</div>';
        });
        html += '</div>';
    }

    // Record Lookup Filters
    if (element.filters && element.filters.length > 0) {
        html += '<div class="detail-section">';
        html += '<div class="detail-label">Filters (' + element.filters.length + ')</div>';
        element.filters.forEach(filter => {
            html += '<div class="condition-item" style="border-left:3px solid #06b6d4;padding-left:12px;margin-top:8px">';
            html += '<div style="font-size:13px;color:#e2e8f0;font-weight:600">';
            html += escapeHtml(filter.field || '');
            html += '</div>';
            html += '<div style="font-size:12px;color:#94a3b8;margin-top:2px">';
            html += '<span style="color:#f59e0b;font-weight:600">' + escapeHtml(filter.operator || '') + '</span> ';
            html += escapeHtml(filter.value || '');
            html += '</div>';
            html += '</div>';
        });
        html += '</div>';
    }

    content.innerHTML = html;
    panel.classList.add('open');
    document.getElementById('diagram-container').classList.add('with-panel');
}

function closeDetails() {
    document.getElementById('details-panel').classList.remove('open');
    document.getElementById('diagram-container').classList.remove('with-panel');
}

function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return String(text || '').replace(/[&<>"']/g, m => map[m]);
}
