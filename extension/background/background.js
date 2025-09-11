// Background Script (Service Worker) para Click2SOP Pro
console.log('Click2SOP Background Script carregado');

// Estado global
let recordingState = {
    isRecording: false,
    currentTabId: null,
    steps: [],
    stepCount: 0
};

// Inicialização
initializeBackground();

function initializeBackground() {
    console.log('Inicializando Click2SOP Background Script');
    
    // Escutar mensagens de content scripts e popup
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        handleMessage(message, sender, sendResponse);
        return true; // Manter canal aberto para respostas assíncronas
    });
    
    // Escutar mudanças de abas
    chrome.tabs.onActivated.addListener(handleTabChange);
    chrome.tabs.onUpdated.addListener(handleTabUpdate);
    
    // Escutar instalação/startup
    chrome.runtime.onInstalled.addListener(handleInstall);
    chrome.runtime.onStartup.addListener(handleStartup);
    
    // Carregar estado salvo
    loadSavedState();
}

// Lidar com mensagens
function handleMessage(message, sender, sendResponse) {
    console.log('Mensagem recebida:', message.type, message);
    
    switch(message.type) {
        case 'recordingStarted':
            handleRecordingStarted(sender.tab.id);
            sendResponse({success: true});
            break;
            
        case 'recordingStopped':
            handleRecordingStopped();
            sendResponse({success: true});
            break;
            
        case 'stepCaptured':
            handleStepCaptured(message.step);
            sendResponse({success: true});
            break;
            
        case 'getRecordingState':
            sendResponse({
                isRecording: recordingState.isRecording,
                stepCount: recordingState.stepCount
            });
            break;
            
        case 'clearSteps':
            handleClearSteps();
            sendResponse({success: true});
            break;
            
        default:
            console.log('Tipo de mensagem não reconhecido:', message.type);
            sendResponse({success: false, error: 'Tipo não reconhecido'});
    }
}

// Lidar com início da gravação
function handleRecordingStarted(tabId) {
    recordingState.isRecording = true;
    recordingState.currentTabId = tabId;
    recordingState.stepCount = 0;
    
    console.log('Gravação iniciada na aba:', tabId);
    
    // Salvar estado
    saveState();
    
    // Atualizar ícone da extensão
    updateExtensionIcon(true);
    
    // Mostrar notificação
    showNotification('Recording started', 'Click2SOP is now recording your actions');
}

// Lidar com parada da gravação
function handleRecordingStopped() {
    recordingState.isRecording = false;
    recordingState.currentTabId = null;
    
    console.log('Gravação parada');
    
    // Salvar estado
    saveState();
    
    // Atualizar ícone da extensão
    updateExtensionIcon(false);
    
    // Mostrar notificação
    showNotification(
        'Recording stopped', 
        `${recordingState.stepCount} steps recorded`
    );
}

// Lidar com captura de passo
function handleStepCaptured(step) {
    recordingState.steps.push(step);
    recordingState.stepCount++;
    
    console.log('Passo capturado:', step.number, step.description);
    
    // Salvar passo no storage
    saveSteps();
    
    // Propagar para popup se estiver aberto
    broadcastToPopup('stepAdded', step);
}

// Limpar passos
function handleClearSteps() {
    recordingState.steps = [];
    recordingState.stepCount = 0;
    
    console.log('Passos limpos');
    
    // Limpar storage
    chrome.storage.local.remove(['click2sop_steps', 'click2sop_stepCount']);
    
    // Propagar para popup
    broadcastToPopup('stepsCleared');
}

// Lidar com mudança de aba
function handleTabChange(activeInfo) {
    if (recordingState.isRecording && activeInfo.tabId !== recordingState.currentTabId) {
        console.log('Aba mudou durante gravação');
        
        // Opcionalmente, continuar gravação na nova aba
        // ou pausar até retornar à aba original
        updateCurrentTab(activeInfo.tabId);
    }
}

// Lidar com atualização de aba
function handleTabUpdate(tabId, changeInfo, tab) {
    if (recordingState.isRecording && tabId === recordingState.currentTabId) {
        if (changeInfo.status === 'loading') {
            console.log('Página recarregando durante gravação');
            // Reenviar estado de gravação para content script
            setTimeout(() => {
                reinstateRecording(tabId);
            }, 1000);
        }
    }
}

// Reinstalar gravação após reload
function reinstateRecording(tabId) {
    chrome.tabs.sendMessage(tabId, {
        type: 'restoreRecording',
        stepCount: recordingState.stepCount
    }, function(response) {
        if (chrome.runtime.lastError) {
            console.log('Erro ao restaurar gravação:', chrome.runtime.lastError);
        }
    });
}

// Atualizar aba atual
function updateCurrentTab(tabId) {
    recordingState.currentTabId = tabId;
    saveState();
}

// Atualizar ícone da extensão
function updateExtensionIcon(isRecording) {
    const iconPath = isRecording ? {
        "16": "assets/icons/icon16.png",
        "32": "assets/icons/icon32.png",
        "48": "assets/icons/icon48.png",
        "128": "assets/icons/icon128.png"
    } : {
        "16": "assets/icons/icon16.png",
        "32": "assets/icons/icon32.png", 
        "48": "assets/icons/icon48.png",
        "128": "assets/icons/icon128.png"
    };
    
    chrome.action.setIcon({path: iconPath});
    
    // Atualizar badge
    chrome.action.setBadgeText({
        text: isRecording ? 'REC' : ''
    });
    
    chrome.action.setBadgeBackgroundColor({
        color: isRecording ? '#dc3545' : '#28a745'
    });
}

// Mostrar notificação
function showNotification(title, message) {
    // Por enquanto apenas log - notificações requerem permissão adicional
    console.log('Notificação:', title, message);
    
    // Versão futura com permissão de notificações:
    /*
    chrome.notifications.create({
        type: 'basic',
        iconUrl: 'assets/icons/icon48.png',
        title: title,
        message: message
    });
    */
}

// Propagar mensagem para popup
function broadcastToPopup(type, data = null) {
    chrome.runtime.sendMessage({
        type: type,
        data: data
    }, function(response) {
        if (chrome.runtime.lastError) {
            // Popup provavelmente fechado - OK
        }
    });
}

// Salvar estado no storage
function saveState() {
    chrome.storage.local.set({
        'click2sop_recording_state': recordingState
    });
}

// Salvar passos no storage
function saveSteps() {
    chrome.storage.local.set({
        'click2sop_steps': recordingState.steps,
        'click2sop_stepCount': recordingState.stepCount
    });
}

// Carregar estado salvo
function loadSavedState() {
    chrome.storage.local.get([
        'click2sop_recording_state',
        'click2sop_steps',
        'click2sop_stepCount'
    ], function(result) {
        if (result.click2sop_recording_state) {
            recordingState = {...recordingState, ...result.click2sop_recording_state};
        }
        
        if (result.click2sop_steps) {
            recordingState.steps = result.click2sop_steps;
        }
        
        if (result.click2sop_stepCount) {
            recordingState.stepCount = result.click2sop_stepCount;
        }
        
        console.log('Estado carregado:', recordingState);
        
        // Atualizar ícone baseado no estado
        updateExtensionIcon(recordingState.isRecording);
    });
}

// Lidar com instalação
function handleInstall(details) {
    console.log('Click2SOP instalado:', details.reason);
    
    if (details.reason === 'install') {
        // Primeira instalação
        chrome.storage.local.set({
            'click2sop_first_run': true,
            'click2sop_version': '1.0.0'
        });
        
        // Abrir página de boas-vindas
        chrome.tabs.create({
            url: chrome.runtime.getURL('options/options.html')
        });
    }
}

// Lidar com startup
function handleStartup() {
    console.log('Click2SOP startup');
    loadSavedState();
}

// Cleanup periódico
setInterval(() => {
    // Limpar dados antigos se necessário
    cleanupOldData();
}, 60000); // A cada minuto

function cleanupOldData() {
    // Remover screenshots muito antigos para economizar espaço
    const maxAge = 24 * 60 * 60 * 1000; // 24 horas
    const now = Date.now();
    
    recordingState.steps = recordingState.steps.filter(step => {
        const stepAge = now - new Date(step.timestamp).getTime();
        return stepAge < maxAge;
    });
    
    // Salvar se houve mudanças
    if (recordingState.steps.length !== recordingState.stepCount) {
        recordingState.stepCount = recordingState.steps.length;
        saveSteps();
    }
}

console.log('Click2SOP Background Script inicializado completamente');