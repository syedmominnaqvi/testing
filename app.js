// Data Store
let risks = JSON.parse(localStorage.getItem('riskRegisterData')) || [];
let nextId = localStorage.getItem('riskRegisterNextId') || 1;

// DOM Elements
const tableBody = document.getElementById('risk-table-body');
const emptyState = document.getElementById('empty-state');
const riskModal = document.getElementById('risk-modal');
const riskForm = document.getElementById('risk-form');
const addRiskBtn = document.getElementById('add-risk-btn');
const closeModalBtn = document.getElementById('close-modal-btn');
const cancelModalBtn = document.getElementById('cancel-modal-btn');
const groupBySelect = document.getElementById('group-by');
const searchInput = document.getElementById('search-input');

// Metrics Mappings from the Blueprint
const likelihoodMap = {
    "1": "Highly Unlikely/Rare",
    "2": "Unlikely",
    "3": "Possible",
    "4": "Probable",
    "5": "Almost certain"
};

const impactMap = {
    "1": "Insignificant",
    "2": "Minor",
    "3.5": "Moderate",
    "5.25": "Major",
    "6.25": "Extreme"
};

// Form Inputs
const inputId = document.getElementById('risk-id');
const inputProject = document.getElementById('project');
const inputCategory = document.getElementById('category');
const inputDesc = document.getElementById('description');
const inputLikelihood = document.getElementById('likelihood');
const inputImpact = document.getElementById('impact');
const inputMitigation = document.getElementById('mitigation');
const previewScore = document.getElementById('preview-score');
const previewBadge = document.getElementById('preview-badge');

// Application Init
function init() {
    renderTable();
    updateStats();

    // Event Listeners
    addRiskBtn.addEventListener('click', () => openModal());
    closeModalBtn.addEventListener('click', closeModal);
    cancelModalBtn.addEventListener('click', closeModal);
    
    riskForm.addEventListener('submit', handleFormSubmit);
    
    // Live preview of score
    inputLikelihood.addEventListener('change', updateScorePreview);
    inputImpact.addEventListener('change', updateScorePreview);
    
    // Changing groups and searching
    groupBySelect.addEventListener('change', renderTable);
    searchInput.addEventListener('input', renderTable);
}

// Risk Analysis Logic
function calculateRisk(likelihood, impact) {
    const score = parseFloat(likelihood) * parseFloat(impact);
    let band, badgeClass;

    if (score <= 5) { band = 'NEGLIGIBLE'; badgeClass = 'badge-negligible'; }
    else if (score <= 10) { band = 'MINOR'; badgeClass = 'badge-minor'; }
    else if (score <= 15) { band = 'MODERATE'; badgeClass = 'badge-moderate'; }
    else if (score <= 21) { band = 'SIGNIFICANT'; badgeClass = 'badge-significant'; }
    else { band = 'EXTREME'; badgeClass = 'badge-extreme'; }

    return {
        score: parseFloat(score.toFixed(2)),
        band,
        badgeClass
    };
}

function updateScorePreview() {
    const l = inputLikelihood.value;
    const i = inputImpact.value;
    
    if (l && i) {
        const result = calculateRisk(l, i);
        previewScore.textContent = result.score;
        previewBadge.textContent = result.band;
        previewBadge.className = `badge ${result.badgeClass}`;
    } else {
        previewScore.textContent = '--';
        previewBadge.textContent = '--';
        previewBadge.className = 'badge';
    }
}

// Modal Management
function openModal(riskId = null) {
    if (riskId) {
        // Edit mode
        const risk = risks.find(r => r.id === riskId);
        if (risk) {
            document.getElementById('modal-title').textContent = "Edit Risk Record";
            inputId.value = risk.id;
            inputProject.value = risk.project;
            inputCategory.value = risk.category;
            inputDesc.value = risk.description;
            inputLikelihood.value = risk.likelihoodValue;
            inputImpact.value = risk.impactValue;
            inputMitigation.value = risk.mitigation;
            updateScorePreview();
        }
    } else {
        // Create mode
        document.getElementById('modal-title').textContent = "Log New Risk";
        riskForm.reset();
        inputId.value = '';
        updateScorePreview();
    }
    riskModal.classList.remove('hidden');
}

function closeModal() {
    riskModal.classList.add('hidden');
    riskForm.reset();
}

// CRUD Operations
function handleFormSubmit(e) {
    e.preventDefault();

    const result = calculateRisk(inputLikelihood.value, inputImpact.value);

    const riskData = {
        project: inputProject.value.trim(),
        category: inputCategory.value.trim(),
        description: inputDesc.value.trim(),
        likelihoodValue: inputLikelihood.value,
        likelihoodLabel: likelihoodMap[inputLikelihood.value],
        impactValue: inputImpact.value,
        impactLabel: impactMap[inputImpact.value],
        mitigation: inputMitigation.value.trim(),
        score: result.score,
        band: result.band,
        badgeClass: result.badgeClass
    };

    if (inputId.value) {
        // Update
        const idx = risks.findIndex(r => r.id === inputId.value);
        if (idx !== -1) {
            risks[idx] = { ...risks[idx], ...riskData };
        }
    } else {
        // Create
        const newRisk = {
            id: `R${nextId++}`,
            ...riskData,
            createdAt: new Date().toISOString()
        };
        risks.push(newRisk);
        localStorage.setItem('riskRegisterNextId', nextId);
    }

    saveAndRender();
    closeModal();
}

window.deleteRisk = function(id) {
    if (confirm('Are you sure you want to delete this risk record?')) {
        risks = risks.filter(r => r.id !== id);
        saveAndRender();
    }
}

window.editRisk = function(id) {
    openModal(id);
}

function saveAndRender() {
    localStorage.setItem('riskRegisterData', JSON.stringify(risks));
    renderTable();
    updateStats();
}

// Rendering Logic
function renderTable() {
    tableBody.innerHTML = '';
    
    // Filtering
    const searchTerm = searchInput.value.toLowerCase();
    let filteredRisks = risks;
    
    if (searchTerm) {
        filteredRisks = risks.filter(r => 
            r.description.toLowerCase().includes(searchTerm) ||
            r.project.toLowerCase().includes(searchTerm) ||
            r.category.toLowerCase().includes(searchTerm)
        );
    }

    if (filteredRisks.length === 0) {
        emptyState.classList.remove('hidden');
        document.querySelector('.risk-table').style.display = risks.length === 0 ? 'none' : 'table';
        if (searchTerm && risks.length > 0) {
           emptyState.innerHTML = '<p>No risks match your search criteria.</p>';
        } else {
           emptyState.innerHTML = '<i class="uil uil-folder-info" style="font-size: 3rem; color: var(--text-muted);"></i><p>No risks logged yet. Click "New Risk" to get started.</p>';
        }
        return;
    } else {
        emptyState.classList.add('hidden');
        document.querySelector('.risk-table').style.display = 'table';
    }

    // Grouping
    const groupKey = groupBySelect.value;
    
    if (groupKey === 'none') {
        filteredRisks.forEach(risk => {
            tableBody.appendChild(createRow(risk));
        });
    } else {
        // Group data
        const groupedMap = filteredRisks.reduce((acc, risk) => {
            const key = risk[groupKey] || 'Uncategorized';
            if (!acc[key]) acc[key] = [];
            acc[key].push(risk);
            return acc;
        }, {});

        // Render groups
        for (const [groupName, groupRisks] of Object.entries(groupedMap)) {
            // Add group header
            const headerRow = document.createElement('tr');
            headerRow.className = 'risk-group-header';
            headerRow.innerHTML = `<td colspan="9"><i class="uil uil-layer-group"></i> ${groupName} <span style="color:var(--text-muted); font-size:0.8rem; margin-left:8px;">(${groupRisks.length})</span></td>`;
            tableBody.appendChild(headerRow);
            
            // Add group items
            groupRisks.forEach(risk => {
                tableBody.appendChild(createRow(risk));
            });
        }
    }
}

function createRow(risk) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
        <td><strong>${risk.id}</strong></td>
        <td>${risk.description}</td>
        <td>${risk.project}</td>
        <td>${risk.category}</td>
        <td>${risk.likelihoodLabel} (${risk.likelihoodValue})</td>
        <td>${risk.impactLabel} (${risk.impactValue})</td>
        <td>
            <div style="font-weight:700; color:var(--text-dark); margin-bottom:0.25rem;">${risk.score}</div>
            <span class="badge ${risk.badgeClass}">${risk.band}</span>
        </td>
        <td style="font-size: 0.85rem;">${risk.mitigation}</td>
        <td class="actions-cell">
            <button class="icon-btn" onclick="editRisk('${risk.id}')" title="Edit"><i class="uil uil-pen"></i></button>
            <button class="icon-btn" onclick="deleteRisk('${risk.id}')" title="Delete" style="color: #ef4444;"><i class="uil uil-trash-alt"></i></button>
        </td>
    `;
    return tr;
}

// Dashboard Statistics
function updateStats() {
    document.getElementById('total-risks-count').textContent = risks.length;
    
    document.getElementById('count-negligible').textContent = risks.filter(r => r.band === 'NEGLIGIBLE').length;
    document.getElementById('count-minor').textContent = risks.filter(r => r.band === 'MINOR').length;
    document.getElementById('count-moderate').textContent = risks.filter(r => r.band === 'MODERATE').length;
    document.getElementById('count-significant').textContent = risks.filter(r => r.band === 'SIGNIFICANT').length;
    document.getElementById('count-extreme').textContent = risks.filter(r => r.band === 'EXTREME').length;
}

// Start
document.addEventListener('DOMContentLoaded', init);
