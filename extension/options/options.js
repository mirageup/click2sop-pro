// Página de configurações Click2SOP Pro
console.log('Options page carregada');

let authSystem = null;

// Inicialização
document.addEventListener('DOMContentLoaded', async function() {
    await initializeOptions();
    setupEventListeners();
    updateConnectionStatus();
    loadSettings();
    loadStatistics();
});

// Inicializar sistema
async function initializeOptions() {
    try {
        authSystem = new Click2SOPAuth();
        await authSystem.initialize();
        console.log('Sistema de configurações inicializado');
    } catch (error) {
        console.error('Erro ao inicializar options:', error);
    }
}

// Event listeners
function setupEventListeners() {
    document.getElementById('configureDrive').addEventListener('click', configureDrive);
    document.getElementById('configureNotion').addEventListener('click', configureNotion);
    document.getElementById('resetSettings').addEventListener('click', resetSettings);
    
    // Settings changes
    document.getElementById('autoBlur').addEventListener('change', saveSettings);
    document.getElementById('screenshotQuality').addEventListener('change', saveSettings);
    document.getElementById('defaultTemplate').addEventListener('change', saveSettings);
}

// Configurar Google Drive
async function configureDrive() {
    const btn = document.getElementById('configureDrive');
    const status = document.getElementById('driveStatus');
    
    try {
        if (authSystem.isGoogleConnected) {
            if (confirm('Desconectar Google Drive?')) {
                btn.textContent = 'Disconnecting...';
                await authSystem.disconnectGoogleDrive();
            }
        } else {
            btn.textContent = 'Connecting...';
            await authSystem.connectGoogleDrive();
        }
        
        updateConnectionStatus();
        
    } catch (error) {
        alert('Erro: ' + error.message);
        updateConnectionStatus();
    }
}

// Configurar Notion
async function configureNotion() {
    const btn = document.getElementById('configureNotion');
    
    try {
        if (authSystem.isNotionConnected) {
            if (confirm('Desconectar Notion?')) {
                btn.textContent = 'Disconnecting...';
                await authSystem.disconnectNotion();
            }
        } else {
            const token = prompt(
                'Cole seu Notion Integration Token:\n\n' +
                '1. Vá para https://www.notion.so/my-integrations\n' +
                '2. Encontre "Click2SOP Pro"\n' +
                '3. Copie o "Internal Integration Token"\n' +
                '4. Cole aqui (deve começar com "secret_")'
            );
            
            if (!token) return;
            
            if (!token.startsWith('secret_')) {
                alert('Token inválido. Deve começar com "secret_"');
                return;
            }
            
            btn.textContent = 'Connecting...';
            await authSystem.connectNotion(token);
        }
        
        updateConnectionStatus();
        
    } catch (error) {
        alert('Erro: ' + error.message);
        updateConnectionStatus();
    }
}

// Atualizar status das conexões
function updateConnectionStatus() {
    if (!authSystem) return;
    
    const status = authSystem.getConnectionStatus();
    const driveStatus = document.getElementById('driveStatus');
    const notionStatus = document.getElementById('notionStatus');
    const driveBtn = document.getElementById('configureDrive');
    const notionBtn = document.getElementById('configureNotion');
    
    // Google Drive
    if (status.google.connected) {
        driveStatus.textContent = 'Connected';
        driveStatus.classList.add('connected');
        driveBtn.textContent = 'Disconnect';
    } else {
        driveStatus.textContent = 'Not connected';
        driveStatus.classList.remove('connected');
        driveBtn.textContent = 'Connect';
    }
    
    // Notion
    if (status.notion.connected) {
        notionStatus.textContent = 'Connected';
        notionStatus.classList.add('connected');
        notionBtn.textContent = 'Disconnect';
    } else {
        notionStatus.textContent = 'Not connected';
        notionStatus.classList.remove('connected');
        notionBtn.textContent = 'Connect';
    }
}

// Carregar configurações
function loadSettings() {
    chrome.storage.local.get([
        'click2sop_auto_blur',
        'click2sop_screenshot_quality', 
        'click2sop_default_template'
    ], function(result) {
        document.getElementById('autoBlur').checked = result.click2sop_auto_blur !== false;
        document.getElementById('screenshotQuality').value = result.click2sop_screenshot_quality || '0.7';
        document.getElementById('defaultTemplate').value = result.click2sop_default_template || 'professional';
    });
}

// Salvar configurações
function saveSettings() {
    const settings = {
        'click2sop_auto_blur': document.getElementById('autoBlur').checked,
        'click2sop_screenshot_quality': document.getElementById('screenshotQuality').value,
        'click2sop_default_template': document.getElementById('defaultTemplate').value
    };
    
    chrome.storage.local.set(settings, function() {
        console.log('Configurações salvas:', settings);
    });
}

// Carregar estatísticas
function loadStatistics() {
    chrome.storage.local.get([
        'click2sop_total_sops',
        'click2sop_total_steps',
        'click2sop_total_exports'
    ], function(result) {
        document.getElementById('totalSOPs').textContent = result.click2sop_total_sops || '0';
        document.getElementById('totalSteps').textContent = result.click2sop_total_steps || '0';
        document.getElementById('totalExports').textContent = result.click2sop_total_exports || '0';
    });
}

// Reset configurações
function resetSettings() {
    if (confirm('Isso irá resetar todas as configurações e desconectar integrações. Continuar?')) {
        chrome.storage.local.clear(function() {
            alert('Configurações resetadas. Recarregue a extensão.');
            window.location.reload();
        });
    }
}

console.log('Options page inicializada');