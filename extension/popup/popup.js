// Estado global do popup
let isRecording = false;
let steps = [];
let currentStepCount = 0;
let currentTemplate = 'professional';
let authSystem = null;



// Elementos DOM
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const clearBtn = document.getElementById('clearBtn');
const statusIndicator = document.getElementById('statusIndicator');
const statusText = document.getElementById('statusText');
const stepCounter = document.getElementById('stepCounter');
const stepsContainer = document.getElementById('stepsContainer');
const noSteps = document.getElementById('noSteps');
const exportSection = document.getElementById('exportSection');
const templateSection = document.getElementById('templateSection');
const settingsBtn = document.getElementById('settingsBtn');

// Botões de export
const exportHtml = document.getElementById('exportHtml');
const exportPdf = document.getElementById('exportPdf');
const exportMd = document.getElementById('exportMd');

// Template elements - será inicializado no DOMContentLoaded

// Inicialização
document.addEventListener('DOMContentLoaded', function() {
    console.log('Click2SOP Popup carregado');
    initializeAuthSystem();
    loadStoredSteps();
    updateUI();
    setupEventListeners();
});

// Inicializar sistema de autenticação
async function initializeAuthSystem() {
    try {
        authSystem = new Click2SOPAuth();
        await authSystem.initialize();
        updateCloudStatus();
        console.log('Sistema de autenticação inicializado');
    } catch (error) {
        console.error('Erro ao inicializar auth:', error);
    }
}

// Configurar event listeners (versão atualizada)
function setupEventListeners() {
    startBtn.addEventListener('click', startRecording);
    stopBtn.addEventListener('click', stopRecording);
    clearBtn.addEventListener('click', clearSteps);
    settingsBtn.addEventListener('click', openSettings);
    
    // Export local
    exportHtml.addEventListener('click', () => exportSteps('html'));
    exportPdf.addEventListener('click', () => exportSteps('pdf'));
    exportMd.addEventListener('click', () => exportSteps('markdown'));
    
    // Cloud connections
    document.getElementById('connectDrive').addEventListener('click', connectGoogleDrive);
    document.getElementById('connectNotion').addEventListener('click', connectNotion);
    
    // Cloud exports
    document.getElementById('exportDriveHtml').addEventListener('click', () => exportToGoogleDrive('html'));
    document.getElementById('exportDrivePdf').addEventListener('click', () => exportToGoogleDrive('pdf'));
    document.getElementById('exportNotionPage').addEventListener('click', exportToNotion);
    
    // Setup template listeners
    setupTemplateListeners();
    
    // Escutar mensagens do content script
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.type === 'stepCaptured') {
            addStep(message.step);
        }
    });
}
// Iniciar gravação
function startRecording() {
    console.log('startRecording() chamado');
    isRecording = true;
    currentStepCount = 0;
    
    // Salvar estado da gravação
    chrome.storage.local.set({
        'click2sop_recording': true
    });
    
    // Enviar mensagem para todas as abas ativas
    chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
        console.log('Abas ativas encontradas:', tabs.length);
        if (tabs[0]) {
            console.log('Enviando mensagem para tab:', tabs[0].id, tabs[0].url);
            chrome.tabs.sendMessage(tabs[0].id, {
                type: 'startRecording'
            }, function(response) {
                if (chrome.runtime.lastError) {
                    console.log('Erro ao enviar mensagem:', chrome.runtime.lastError);
                    console.log('Tentando injetar content script...');
                    // Tentar injetar content script se não estiver presente
                    injectContentScript(tabs[0].id);
                } else {
                    console.log('Mensagem enviada com sucesso:', response);
                }
            });
        } else {
            console.log('Nenhuma aba ativa encontrada');
        }
    });
    
    updateUI();
    console.log('Gravação iniciada');
}

// Parar gravação
function stopRecording() {
    console.log('stopRecording() chamado');
    isRecording = false;
    
    // Remover estado da gravação
    chrome.storage.local.remove(['click2sop_recording']);
    
    // Enviar mensagem para parar gravação
    chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
        if (tabs[0]) {
            chrome.tabs.sendMessage(tabs[0].id, {
                type: 'stopRecording'
            });
        }
    });
    
    updateUI();
    console.log('Gravação parada');
}

// Limpar todos os passos
function clearSteps() {
    if (confirm('Tem certeza que deseja limpar todos os passos gravados?')) {
        steps = [];
        currentStepCount = 0;
        saveSteps();
        updateUI();
        console.log('Passos limpos');
    }
}

// Adicionar novo passo
function addStep(step) {
    currentStepCount++;
    const newStep = {
        id: Date.now(),
        number: currentStepCount,
        description: step.description || `Clique no elemento`,
        element: step.element || 'elemento',
        screenshot: step.screenshot || null,
        timestamp: new Date().toISOString(),
        url: step.url || window.location.href
    };
    
    steps.push(newStep);
    saveSteps();
    updateUI();
    
    console.log('Novo passo adicionado:', newStep);
}

// Atualizar interface (versão atualizada)
function updateUI() {
    // Atualizar status de gravação
    if (isRecording) {
        statusIndicator.classList.add('recording');
        statusText.textContent = 'Recording in progress...';
        startBtn.disabled = true;
        stopBtn.disabled = false;
    } else {
        statusIndicator.classList.remove('recording');
        statusText.textContent = 'Ready to record';
        startBtn.disabled = false;
        stopBtn.disabled = true;
    }
    
    // Atualizar contador de passos
    stepCounter.textContent = `${steps.length} steps recorded`;
    
    // Atualizar lista de passos
    updateStepsList();
    
    // Mostrar/esconder seções de export e template
    if (steps.length > 0) {
        exportSection.style.display = 'block';
        document.getElementById('templateSection').style.display = 'none'; // Garantir que template fica oculto
        clearBtn.disabled = false;
    } else {
        exportSection.style.display = 'none';
        document.getElementById('templateSection').style.display = 'none';
        clearBtn.disabled = true;
    }
}

// Atualizar lista de passos
function updateStepsList() {
    if (steps.length === 0) {
        stepsContainer.innerHTML = '<div class="no-steps">No steps recorded yet. Click "Start Recording" and begin navigating on any website.</div>';
        return;
    }
    
    let stepsHTML = '';
    steps.forEach(step => {
        stepsHTML += `
            <div class="step-item">
                <div class="step-number">${step.number}</div>
                <div class="step-description">${step.description}</div>
            </div>
        `;
    });
    
    stepsContainer.innerHTML = stepsHTML;
}

// Salvar passos no storage
function saveSteps() {
    chrome.storage.local.set({
        'click2sop_steps': steps,
        'click2sop_stepCount': currentStepCount
    });
}

// Carregar passos salvos
function loadStoredSteps() {
    chrome.storage.local.get(['click2sop_steps', 'click2sop_stepCount'], function(result) {
        if (result.click2sop_steps) {
            steps = result.click2sop_steps;
        }
        if (result.click2sop_stepCount) {
            currentStepCount = result.click2sop_stepCount;
        }
        updateUI();
    });
}

// Export steps com template selecionado
function exportSteps(format) {
    if (steps.length === 0) {
        alert('Nenhum passo para exportar. Grave alguns passos primeiro.');
        return;
    }
    
    console.log(`Exportando ${steps.length} passos em formato ${format} com template ${currentTemplate}`);
    
    switch(format) {
        case 'html':
            exportToHTML();
            break;
        case 'pdf':
            exportToPDF();
            break;
        case 'markdown':
            exportToMarkdown();
            break;
    }
}

// Atualizar funções de export para usar template
async function exportToHTML() {
    try {
        showExportLoading('html');
        
        const exporter = new Click2SOPExporter();
        exporter.setTemplate(currentTemplate); // Usar template selecionado
        
        chrome.tabs.query({active: true, currentWindow: true}, async function(tabs) {
            if (tabs[0]) {
                exporter.setMetadata({
                    title: `SOP - ${new URL(tabs[0].url).hostname}`,
                    url: tabs[0].url,
                    author: 'Click2SOP User'
                });
            }
            
            try {
                const fileName = await exporter.exportToHTML();
                showExportSuccess('html', fileName);
            } catch (error) {
                showExportError('html', error.message);
            }
        });
        
    } catch (error) {
        showExportError('html', error.message);
    }
}

// Fazer o mesmo para PDF e Markdown...
async function exportToPDF() {
    try {
        showExportLoading('pdf');
        
        const exporter = new Click2SOPExporter();
        exporter.setTemplate(currentTemplate); // Usar template selecionado
        
        chrome.tabs.query({active: true, currentWindow: true}, async function(tabs) {
            if (tabs[0]) {
                exporter.setMetadata({
                    title: `SOP - ${new URL(tabs[0].url).hostname}`,
                    url: tabs[0].url,
                    author: 'Click2SOP User'
                });
            }
            
            try {
                const fileName = await exporter.exportToPDF();
                showExportSuccess('pdf', fileName);
            } catch (error) {
                showExportError('pdf', error.message);
            }
        });
        
    } catch (error) {
        showExportError('pdf', error.message);
    }
}

async function exportToMarkdown() {
    try {
        showExportLoading('markdown');
        
        const exporter = new Click2SOPExporter();
        exporter.setTemplate(currentTemplate); // Usar template selecionado
        
        chrome.tabs.query({active: true, currentWindow: true}, async function(tabs) {
            if (tabs[0]) {
                exporter.setMetadata({
                    title: `SOP - ${new URL(tabs[0].url).hostname}`,
                    url: tabs[0].url,
                    author: 'Click2SOP User'
                });
            }
            
            try {
                const fileName = await exporter.exportToMarkdown();
                showExportSuccess('markdown', fileName);
            } catch (error) {
                showExportError('markdown', error.message);
            }
        });
        
    } catch (error) {
        showExportError('markdown', error.message);
    }
}
// Export HTML melhorado
async function exportToHTML() {
    try {
        // Mostrar loading
        showExportLoading('html');
        
        // Criar instância do exporter
        const exporter = new Click2SOPExporter();
        updateExporterTemplate(exporter);
        
        // Configurar metadados baseado na URL atual
        chrome.tabs.query({active: true, currentWindow: true}, async function(tabs) {
            if (tabs[0]) {
                exporter.setMetadata({
                    title: `SOP - ${new URL(tabs[0].url).hostname}`,
                    url: tabs[0].url,
                    author: 'Click2SOP User'
                });
            }
            
            try {
                const fileName = await exporter.exportToHTML();
                showExportSuccess('html', fileName);
            } catch (error) {
                showExportError('html', error.message);
            }
        });
        
    } catch (error) {
        showExportError('html', error.message);
    }
}

function exportToPDF() {
    try {
        showExportLoading('pdf');
        
        const exporter = new Click2SOPExporter();
        updateExporterTemplate(exporter);
        
        // Configurar metadados
        chrome.tabs.query({active: true, currentWindow: true}, async function(tabs) {
            if (tabs[0]) {
                exporter.setMetadata({
                    title: `SOP - ${new URL(tabs[0].url).hostname}`,
                    url: tabs[0].url,
                    author: 'Click2SOP User'
                });
            }
            
            try {
                const fileName = await exporter.exportToPDF();
                showExportSuccess('pdf', fileName);
            } catch (error) {
                showExportError('pdf', error.message);
            }
        });
        
    } catch (error) {
        showExportError('pdf', error.message);
    }
}

// Export Markdown melhorado
async function exportToMarkdown() {
    try {
        showExportLoading('markdown');
        
        const exporter = new Click2SOPExporter();
        updateExporterTemplate(exporter);
        
        chrome.tabs.query({active: true, currentWindow: true}, async function(tabs) {
            if (tabs[0]) {
                exporter.setMetadata({
                    title: `SOP - ${new URL(tabs[0].url).hostname}`,
                    url: tabs[0].url,
                    author: 'Click2SOP User'
                });
            }
            
            try {
                const fileName = await exporter.exportToMarkdown();
                showExportSuccess('markdown', fileName);
            } catch (error) {
                showExportError('markdown', error.message);
            }
        });
        
    } catch (error) {
        showExportError('markdown', error.message);
    }
}

// Abrir configurações
function openSettings() {
    chrome.runtime.openOptionsPage();
}

// Injetar content script se necessário
function injectContentScript(tabId) {
    chrome.scripting.executeScript({
        target: { tabId: tabId },
        files: ['content/content.js']
    }, function() {
        if (chrome.runtime.lastError) {
            console.error('Erro ao injetar content script:', chrome.runtime.lastError);
        } else {
            console.log('Content script injetado com sucesso');
            // Tentar enviar mensagem novamente
            setTimeout(() => {
                chrome.tabs.sendMessage(tabId, {
                    type: 'startRecording'
                });
            }, 100);
        }
    });
}

// Funções de feedback para export
function showExportLoading(format) {
    const button = document.getElementById(`export${format.charAt(0).toUpperCase() + format.slice(1)}`);
    if (button) {
        button.disabled = true;
        button.innerHTML = `<span class="btn-icon">⏳</span> Exporting...`;
    }
}

function showExportSuccess(format, fileName) {
    const button = document.getElementById(`export${format.charAt(0).toUpperCase() + format.slice(1)}`);
    if (button) {
        button.disabled = false;
        button.innerHTML = `<span class="btn-icon">✅</span> ${format.toUpperCase()}`;
        
        // Resetar após 2 segundos
        setTimeout(() => {
            resetExportButton(format);
        }, 2000);
    }
    
    console.log(`Export ${format} concluído: ${fileName}`);
}

function showExportError(format, error) {
    const button = document.getElementById(`export${format.charAt(0).toUpperCase() + format.slice(1)}`);
    if (button) {
        button.disabled = false;
        button.innerHTML = `<span class="btn-icon">❌</span> Error`;
        
        setTimeout(() => {
            resetExportButton(format);
        }, 3000);
    }
    
    console.error(`Erro no export ${format}:`, error);
    alert(`Erro ao exportar ${format}: ${error}`);
}

function resetExportButton(format) {
    const button = document.getElementById(`export${format.charAt(0).toUpperCase() + format.slice(1)}`);
    if (button) {
        const icons = {
            html: '🌐',
            pdf: '📄',
            markdown: '📝'
        };
        button.innerHTML = `<span class="btn-icon">${icons[format]}</span> ${format.toUpperCase()}`;
    }
}


function updateExporterTemplate(exporter) {
    exporter.setTemplate(currentTemplate);
}

// Gerenciamento de templates
function setupTemplateListeners() {
    const templateOptions = document.querySelectorAll('.template-option');
    const changeTemplateBtn = document.getElementById('changeTemplate');
    const templateSection = document.getElementById('templateSection');
    const exportSection = document.getElementById('exportSection');
    
    // Marcar template padrão como selecionado
    document.querySelector('[data-template="professional"]').classList.add('selected');
    
    templateOptions.forEach(option => {
        option.addEventListener('click', function() {
            // Remover seleção anterior
            templateOptions.forEach(opt => opt.classList.remove('selected'));
            
            // Adicionar seleção atual
            this.classList.add('selected');
            
            // Atualizar template selecionado
            currentTemplate = this.dataset.template;
            updateTemplateInfo();
            
            // Voltar para export
            templateSection.style.display = 'none';
            exportSection.style.display = 'block';
        });
    });
    
    changeTemplateBtn.addEventListener('click', function() {
        templateSection.style.display = 'block';
        exportSection.style.display = 'none';
    });
}

function updateTemplateInfo() {
    const templateInfo = document.getElementById('selectedTemplate');
    const templateNames = {
        professional: 'Professional',
        modern: 'Modern', 
        minimal: 'Minimal',
        corporate: 'Corporate'
    };
    
    templateInfo.textContent = `Template: ${templateNames[currentTemplate]}`;
}

// Atualizar status das conexões cloud
function updateCloudStatus() {
    if (!authSystem) return;

    const status = authSystem.getConnectionStatus();
    const driveStatus = document.getElementById('driveStatus');
    const notionStatus = document.getElementById('notionStatus');
    const connectDrive = document.getElementById('connectDrive');
    const connectNotion = document.getElementById('connectNotion');
    const cloudExports = document.getElementById('cloudExports');

    // Google Drive status
    if (status.google.connected) {
        driveStatus.textContent = 'Google Drive: Connected';
        driveStatus.parentElement.classList.add('connected');
        connectDrive.textContent = 'Disconnect';
        connectDrive.classList.add('connected');
    } else {
        driveStatus.textContent = 'Google Drive: Not connected';
        driveStatus.parentElement.classList.remove('connected');
        driveStatus.parentElement.classList.add('disconnected');
        connectDrive.textContent = 'Connect';
        connectDrive.classList.remove('connected');
    }

    // Notion status
    if (status.notion.connected) {
        notionStatus.textContent = 'Notion: Connected';
        notionStatus.parentElement.classList.add('connected');
        connectNotion.textContent = 'Disconnect';
        connectNotion.classList.add('connected');
    } else {
        notionStatus.textContent = 'Notion: Not connected';
        notionStatus.parentElement.classList.remove('connected');
        notionStatus.parentElement.classList.add('disconnected');
        connectNotion.textContent = 'Connect';
        connectNotion.classList.remove('connected');
    }

    // Mostrar botões cloud se pelo menos um serviço conectado
    if (status.google.connected || status.notion.connected) {
        cloudExports.style.display = 'flex';
    } else {
        cloudExports.style.display = 'none';
    }

    // Habilitar/desabilitar botões específicos
    const driveButtons = ['exportDriveHtml', 'exportDrivePdf'];
    const notionButtons = ['exportNotionPage'];

    driveButtons.forEach(btnId => {
        const btn = document.getElementById(btnId);
        if (btn) {
            btn.disabled = !status.google.connected;
        }
    });

    notionButtons.forEach(btnId => {
        const btn = document.getElementById(btnId);
        if (btn) {
            btn.disabled = !status.notion.connected;
        }
    });
}

// Conectar Google Drive
async function connectGoogleDrive() {
    try {
        const connectBtn = document.getElementById('connectDrive');
        const driveStatus = document.getElementById('driveStatus');

        if (authSystem.isGoogleConnected) {
            // Desconectar
            connectBtn.textContent = 'Disconnecting...';
            await authSystem.disconnectGoogleDrive();
        } else {
            // Conectar
            connectBtn.textContent = 'Connecting...';
            driveStatus.textContent = 'Google Drive: Connecting...';
            await authSystem.connectGoogleDrive();
        }

        updateCloudStatus();

    } catch (error) {
        console.error('Erro ao conectar Google Drive:', error);
        alert('Erro ao conectar Google Drive: ' + error.message);
        updateCloudStatus();
    }
}

// Conectar Notion
async function connectNotion() {
    try {
        const connectBtn = document.getElementById('connectNotion');

        if (authSystem.isNotionConnected) {
            // Desconectar
            connectBtn.textContent = 'Disconnecting...';
            await authSystem.disconnectNotion();
        } else {
            // Solicitar token do usuário
            const token = prompt('Cole seu Notion Integration Token:\n(Deve começar com "secret_")');
            
            if (!token) return;

            if (!token.startsWith('secret_')) {
                alert('Token inválido. Deve começar com "secret_"');
                return;
            }

            connectBtn.textContent = 'Connecting...';
            await authSystem.connectNotion(token);
        }

        updateCloudStatus();

    } catch (error) {
        console.error('Erro ao conectar Notion:', error);
        alert('Erro ao conectar Notion: ' + error.message);
        updateCloudStatus();
    }
}

// Export para Google Drive
async function exportToGoogleDrive(format) {
    try {
        showExportLoading(`drive${format}`);

        const exporter = new Click2SOPExporter();
        exporter.setTemplate(currentTemplate);

        chrome.tabs.query({active: true, currentWindow: true}, async function(tabs) {
            if (tabs[0]) {
                exporter.setMetadata({
                    title: `SOP - ${new URL(tabs[0].url).hostname}`,
                    url: tabs[0].url,
                    author: 'Click2SOP User'
                });
            }

            try {
                const result = await exporter.exportToGoogleDrive(format);
                showExportSuccess(`drive${format}`, result.fileName);
                
                // Mostrar link para arquivo
                if (result.webViewLink) {
                    setTimeout(() => {
                        if (confirm('Arquivo salvo no Google Drive! Deseja abrir?')) {
                            chrome.tabs.create({ url: result.webViewLink });
                        }
                    }, 1000);
                }

            } catch (error) {
                showExportError(`drive${format}`, error.message);
            }
        });

    } catch (error) {
        showExportError(`drive${format}`, error.message);
    }
}

// Export para Notion
async function exportToNotion() {
    try {
        showExportLoading('notion');

        const exporter = new Click2SOPExporter();
        exporter.setTemplate(currentTemplate);

        chrome.tabs.query({active: true, currentWindow: true}, async function(tabs) {
            if (tabs[0]) {
                exporter.setMetadata({
                    title: `SOP - ${new URL(tabs[0].url).hostname}`,
                    url: tabs[0].url,
                    author: 'Click2SOP User'
                });
            }

            try {
                // Primeiro, avisar limitação do Notion
                const proceed = confirm(
                    'Nota: O Notion não suporta upload direto de imagens via API.\n' +
                    'Screenshots aparecerão como placeholders.\n' +
                    'Para ver imagens, use export HTML ou PDF.\n\n' +
                    'Continuar mesmo assim?'
                );

                if (!proceed) {
                    showExportError('notion', 'Cancelado pelo usuário');
                    return;
                }

                const result = await exporter.exportToNotionWorkspace();
                showExportSuccess('notion', 'Página criada');
                
                // Mostrar link para página
                if (result.pageUrl) {
                    setTimeout(() => {
                        if (confirm('Página criada no Notion! Deseja abrir?')) {
                            chrome.tabs.create({ url: result.pageUrl });
                        }
                    }, 1000);
                }

            } catch (error) {
                showExportError('notion', error.message);
                
                // Se erro for de parent inválido, explicar ao usuário
                if (error.message.includes('parent')) {
                    alert(
                        'Para usar o Notion, você precisa:\n\n' +
                        '1. Ter um workspace ativo\n' +
                        '2. Dar permissões à integração\n' +
                        '3. Por enquanto, use export HTML e copie para o Notion\n\n' +
                        'Funcionalidade completa será implementada em versões futuras.'
                    );
                }
            }
        });

    } catch (error) {
        showExportError('notion', error.message);
    }
}

// Atualizar função showExportLoading para incluir notion
function showExportLoading(format) {
    let button;
    
    switch(format) {
        case 'html':
            button = document.getElementById('exportHtml');
            break;
        case 'pdf':
            button = document.getElementById('exportPdf');
            break;
        case 'markdown':
            button = document.getElementById('exportMd');
            break;
        case 'drivehtml':
            button = document.getElementById('exportDriveHtml');
            break;
        case 'drivepdf':
            button = document.getElementById('exportDrivePdf');
            break;
        case 'notion':
            button = document.getElementById('exportNotionPage');
            break;
    }
    
    if (button) {
        button.disabled = true;
        button.innerHTML = `<span class="btn-icon">⏳</span> Exporting...`;
    }
}

// Atualizar demais funções similares...
function showExportSuccess(format, fileName) {
    let button;
    let icon;
    
    switch(format) {
        case 'html':
            button = document.getElementById('exportHtml');
            icon = '🌐';
            break;
        case 'pdf':
            button = document.getElementById('exportPdf');
            icon = '📄';
            break;
        case 'markdown':
            button = document.getElementById('exportMd');
            icon = '📝';
            break;
        case 'drivehtml':
            button = document.getElementById('exportDriveHtml');
            icon = '📁';
            break;
        case 'drivepdf':
            button = document.getElementById('exportDrivePdf');
            icon = '📁';
            break;
        case 'notion':
            button = document.getElementById('exportNotionPage');
            icon = '📝';
            break;
    }
    
    if (button) {
        button.disabled = false;
        button.innerHTML = `<span class="btn-icon">✅</span> Success`;
        
        setTimeout(() => {
            resetExportButton(format, icon);
        }, 2000);
    }
    
    console.log(`Export ${format} concluído: ${fileName}`);
}

function showExportError(format, error) {
    let button;
    let icon;
    
    switch(format) {
        case 'html':
            button = document.getElementById('exportHtml');
            icon = '🌐';
            break;
        case 'pdf':
            button = document.getElementById('exportPdf');
            icon = '📄';
            break;
        case 'markdown':
            button = document.getElementById('exportMd');
            icon = '📝';
            break;
        case 'drivehtml':
            button = document.getElementById('exportDriveHtml');
            icon = '📁';
            break;
        case 'drivepdf':
            button = document.getElementById('exportDrivePdf');
            icon = '📁';
            break;
        case 'notion':
            button = document.getElementById('exportNotionPage');
            icon = '📝';
            break;
    }
    
    if (button) {
        button.disabled = false;
        button.innerHTML = `<span class="btn-icon">❌</span> Error`;
        
        setTimeout(() => {
            resetExportButton(format, icon);
        }, 3000);
    }
    
    console.error(`Erro no export ${format}:`, error);
}

function resetExportButton(format, icon) {
    let button;
    let text;
    
    switch(format) {
        case 'html':
            button = document.getElementById('exportHtml');
            text = 'HTML';
            break;
        case 'pdf':
            button = document.getElementById('exportPdf');
            text = 'PDF';
            break;
        case 'markdown':
            button = document.getElementById('exportMd');
            text = 'Markdown';
            break;
        case 'drivehtml':
            button = document.getElementById('exportDriveHtml');
            text = 'Drive HTML';
            break;
        case 'drivepdf':
            button = document.getElementById('exportDrivePdf');
            text = 'Drive PDF';
            break;
        case 'notion':
            button = document.getElementById('exportNotionPage');
            text = 'Notion Page';
            break;
    }
    
    if (button) {
        button.innerHTML = `<span class="btn-icon">${icon}</span> ${text}`;
    }
}