// Content Script para captura de ações do usuário
console.log('Click2SOP Content Script carregado');

// Estado global
let isRecording = false;
let stepCounter = 0;
let overlay = null;
let lastClickedElement = null;

// Configuração
const config = {
    highlightColor: '#007bff',
    overlayZIndex: 999999,
    screenshotDelay: 300,
    blurSensitiveFields: true
};

// Inicialização
initializeContentScript();

function initializeContentScript() {
    console.log('Inicializando Click2SOP Content Script');
    
    // Escutar mensagens do popup
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        switch(message.type) {
            case 'startRecording':
                startRecording();
                sendResponse({success: true});
                break;
            case 'stopRecording':
                stopRecording();
                sendResponse({success: true});
                break;
            default:
                sendResponse({success: false, error: 'Comando não reconhecido'});
        }
    });
    
    // Verificar se já está gravando (reload da página)
    checkRecordingState();
}

// Verificar estado da gravação
function checkRecordingState() {
    chrome.storage.local.get(['click2sop_recording'], function(result) {
        if (result.click2sop_recording) {
            startRecording();
        }
    });
}

// Iniciar gravação
function startRecording() {
    if (isRecording) return;
    
    isRecording = true;
    console.log('Gravação iniciada no content script');
    
    // Salvar estado da gravação
    chrome.storage.local.set({'click2sop_recording': true});
    
    // Criar overlay
    createRecordingOverlay();
    
    // Adicionar event listeners
    addEventListeners();
    
    // Notificar popup
    notifyPopup('recordingStarted');
}

// Parar gravação
function stopRecording() {
    if (!isRecording) return;
    
    isRecording = false;
    console.log('Gravação parada no content script');
    
    // Limpar estado da gravação
    chrome.storage.local.set({'click2sop_recording': false});
    
    // Remover overlay
    removeRecordingOverlay();
    
    // Remover event listeners
    removeEventListeners();
    
    // Notificar popup
    notifyPopup('recordingStopped');
}

// Criar overlay de gravação
function createRecordingOverlay() {
    if (overlay) return;
    
    overlay = document.createElement('div');
    overlay.id = 'click2sop-overlay';
    overlay.innerHTML = `
        <div class="recording-indicator">
            <div class="recording-dot"></div>
            <span>Recording</span>
            <div class="step-count">${stepCounter} steps</div>
        </div>
        <button class="stop-btn" id="click2sop-stop">Stop</button>
    `;
    
    // Aplicar estilos via JavaScript (para garantir que funcionem)
    const overlayStyles = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: rgba(0, 0, 0, 0.8);
        color: white;
        padding: 12px 16px;
        border-radius: 8px;
        font-family: Arial, sans-serif;
        font-size: 14px;
        z-index: ${config.overlayZIndex};
        display: flex;
        align-items: center;
        gap: 12px;
        box-shadow: 0 4px 15px rgba(0, 0, 0, 0.3);
        backdrop-filter: blur(10px);
    `;
    
    overlay.setAttribute('style', overlayStyles);
    
    document.body.appendChild(overlay);
    
    // Adicionar listener para botão stop
    const stopBtn = overlay.querySelector('#click2sop-stop');
    if (stopBtn) {
        stopBtn.addEventListener('click', stopRecording);
        stopBtn.style.cssText = `
            background: #dc3545;
            color: white;
            border: none;
            padding: 6px 12px;
            border-radius: 4px;
            cursor: pointer;
            font-size: 12px;
        `;
    }
    
    console.log('Overlay de gravação criado');
}

// Remover overlay de gravação
function removeRecordingOverlay() {
    if (overlay) {
        overlay.remove();
        overlay = null;
        console.log('Overlay de gravação removido');
    }
}

// Adicionar event listeners
function addEventListeners() {
    document.addEventListener('click', handleClick, true);
    document.addEventListener('mouseover', handleMouseOver, true);
    document.addEventListener('mouseout', handleMouseOut, true);
    console.log('Event listeners adicionados');
}

// Remover event listeners
function removeEventListeners() {
    document.removeEventListener('click', handleClick, true);
    document.removeEventListener('mouseover', handleMouseOver, true);
    document.removeEventListener('mouseout', handleMouseOut, true);
    console.log('Event listeners removidos');
}

// Lidar com cliques
function handleClick(event) {
    if (!isRecording) return;
    
    // Ignorar cliques no próprio overlay
    if (event.target.closest('#click2sop-overlay')) {
        return;
    }
    
    console.log('Clique capturado:', event.target);
    
    const element = event.target;
    lastClickedElement = element;
    
    // Incrementar contador
    stepCounter++;
    
    // Atualizar overlay
    updateOverlayStepCount();
    
    // Capturar informações do elemento
    const elementInfo = captureElementInfo(element);
    
    // Aguardar um pouco e capturar screenshot
    setTimeout(() => {
        captureStep(elementInfo);
    }, config.screenshotDelay);
}

// Capturar informações do elemento
function captureElementInfo(element) {
    const rect = element.getBoundingClientRect();
    const tagName = element.tagName.toLowerCase();
    const elementText = element.textContent?.trim().substring(0, 50) || '';
    const elementType = element.type || '';
    const elementId = element.id || '';
    const elementClass = element.className || '';
    
    // Gerar descrição automática
    let description = '';
    
    if (tagName === 'button' || (tagName === 'input' && elementType === 'button')) {
        description = `Click the "${elementText || 'button'}" button`;
    } else if (tagName === 'a') {
        description = `Click the "${elementText || 'link'}" link`;
    } else if (tagName === 'input') {
        switch(elementType) {
            case 'text':
            case 'email':
            case 'password':
                description = `Enter text in the ${elementType} field`;
                break;
            case 'checkbox':
                description = `Check the checkbox`;
                break;
            case 'radio':
                description = `Select the radio option`;
                break;
            default:
                description = `Interact with the ${elementType} input`;
        }
    } else if (tagName === 'select') {
        description = `Select an option from the dropdown`;
    } else if (tagName === 'textarea') {
        description = `Enter text in the text area`;
    } else {
        description = `Click on ${tagName}${elementText ? `: "${elementText}"` : ''}`;
    }
    
    return {
        tagName,
        elementText,
        elementType,
        elementId,
        elementClass,
        description,
        position: {
            x: rect.left,
            y: rect.top,
            width: rect.width,
            height: rect.height
        },
        url: window.location.href,
        timestamp: new Date().toISOString()
    };
}

// Capturar passo completo com screenshot
async function captureStep(elementInfo) {
    console.log('Capturando passo:', stepCounter, elementInfo);
    
    try {
        // Capturar screenshot da página
        const screenshot = await captureScreenshot(lastClickedElement);
        
        const step = {
            number: stepCounter,
            description: elementInfo.description,
            element: elementInfo,
            screenshot: screenshot,
            url: elementInfo.url,
            timestamp: elementInfo.timestamp
        };
        
        // Enviar para popup/background
        notifyPopup('stepCaptured', step);
        
        // Destacar elemento brevemente
        highlightElement(lastClickedElement);
        
    } catch (error) {
        console.error('Erro ao capturar screenshot:', error);
        
        // Enviar passo sem screenshot
        const step = {
            number: stepCounter,
            description: elementInfo.description,
            element: elementInfo,
            screenshot: null,
            url: elementInfo.url,
            timestamp: elementInfo.timestamp
        };
        
        notifyPopup('stepCaptured', step);
        highlightElement(lastClickedElement);
    }
}

// Função para capturar screenshot (versão atualizada)
async function captureScreenshot(targetElement) {
    try {
        console.log('Iniciando captura de screenshot...');
        
        // Aplicar blur em campos sensíveis
        blurSensitiveFields();
        
        // Configurações do html2canvas
        const options = {
            allowTaint: true,
            useCORS: true,
            scale: 0.5,
            width: window.innerWidth,
            height: window.innerHeight,
            scrollX: 0,
            scrollY: 0,
            backgroundColor: '#ffffff',
            removeContainer: true,
            ignoreElements: function(element) {
                return element.id === 'click2sop-overlay' || 
                       element.closest('#click2sop-overlay');
            }
        };
        
        // Temporariamente ocultar overlay
        const overlay = document.getElementById('click2sop-overlay');
        let originalDisplay = '';
        if (overlay) {
            originalDisplay = overlay.style.display;
            overlay.style.display = 'none';
        }
        
        // Aguardar um momento para o DOM atualizar
        await new Promise(resolve => setTimeout(resolve, 100));
        
        // Capturar canvas
        const canvas = await html2canvas(document.body, options);
        
        // Restaurar overlay e campos
        if (overlay) {
            overlay.style.display = originalDisplay;
        }
        restoreBlurredFields();
        
        // Destacar elemento no canvas
        if (targetElement) {
            const rect = targetElement.getBoundingClientRect();
            const ctx = canvas.getContext('2d');
            
            // Desenhar retângulo destacando o elemento
            ctx.strokeStyle = '#007bff';
            ctx.lineWidth = 3;
            ctx.setLineDash([5, 5]);
            ctx.strokeRect(
                rect.left * 0.5, 
                rect.top * 0.5, 
                rect.width * 0.5, 
                rect.height * 0.5
            );
            
            // Adicionar número do passo
            ctx.fillStyle = '#007bff';
            ctx.font = 'bold 16px Arial';
            ctx.fillRect(rect.left * 0.5 - 15, rect.top * 0.5 - 15, 30, 20);
            ctx.fillStyle = 'white';
            ctx.fillText(stepCounter.toString(), rect.left * 0.5 - 5, rect.top * 0.5 - 2);
        }
        
        // Converter para base64
        const screenshot = canvas.toDataURL('image/jpeg', 0.7);
        console.log('Screenshot capturado:', screenshot.length, 'bytes');
        
        return screenshot;
        
    } catch (error) {
        console.error('Erro na captura:', error);
        return null;
    }
}

// Destacar elemento clicado
function highlightElement(element) {
    if (!element) return;
    
    const originalOutline = element.style.outline;
    const originalBackground = element.style.background;
    
    // Aplicar destaque
    element.style.outline = `3px solid ${config.highlightColor}`;
    element.style.background = `rgba(0, 123, 255, 0.1)`;
    
    // Remover destaque após 1 segundo
    setTimeout(() => {
        element.style.outline = originalOutline;
        element.style.background = originalBackground;
    }, 1000);
}

// Hover effects
function handleMouseOver(event) {
    if (!isRecording) return;
    
    // Ignorar overlay
    if (event.target.closest('#click2sop-overlay')) return;
    
    const element = event.target;
    if (isInteractiveElement(element)) {
        element.style.cursor = 'crosshair';
        element.style.outline = `2px dashed ${config.highlightColor}`;
    }
}

function handleMouseOut(event) {
    if (!isRecording) return;
    
    const element = event.target;
    if (isInteractiveElement(element)) {
        element.style.cursor = '';
        element.style.outline = '';
    }
}

// Verificar se elemento é interativo
function isInteractiveElement(element) {
    const tagName = element.tagName.toLowerCase();
    const type = element.type;
    
    return (
        tagName === 'button' ||
        tagName === 'a' ||
        tagName === 'input' ||
        tagName === 'select' ||
        tagName === 'textarea' ||
        element.onclick ||
        element.getAttribute('role') === 'button' ||
        element.classList.contains('btn') ||
        element.classList.contains('button')
    );
}

// Atualizar contador no overlay
function updateOverlayStepCount() {
    if (overlay) {
        const stepCountElement = overlay.querySelector('.step-count');
        if (stepCountElement) {
            stepCountElement.textContent = `${stepCounter} steps`;
        }
    }
}

// Notificar popup/background
function notifyPopup(type, data = null) {
    const message = {
        type: type,
        data: data
    };
    
    if (type === 'stepCaptured') {
        message.step = data;
    }
    
    chrome.runtime.sendMessage(message, function(response) {
        if (chrome.runtime.lastError) {
            console.log('Erro ao enviar mensagem:', chrome.runtime.lastError);
        }
    });
}

// Cleanup ao sair da página
window.addEventListener('beforeunload', function() {
    if (isRecording) {
        chrome.storage.local.set({'click2sop_recording': false});
    }
});

// Função para detectar e borrar campos sensíveis
function blurSensitiveFields() {
    // Campos de senha
    const passwordFields = document.querySelectorAll('input[type="password"]');
    passwordFields.forEach(field => {
        if (!field.hasAttribute('data-click2sop-blurred')) {
            field.style.filter = 'blur(8px)';
            field.setAttribute('data-click2sop-blurred', 'true');
        }
    });
    
    // Campos que podem conter informações sensíveis (baseado em atributos)
    const sensitiveSelectors = [
        'input[name*="password"]',
        'input[name*="pin"]',
        'input[name*="cvv"]',
        'input[name*="ssn"]',
        'input[name*="social"]',
        'input[placeholder*="password"]',
        'input[placeholder*="PIN"]',
        'input[id*="password"]',
        'input[id*="pin"]',
        'input[class*="password"]'
    ];
    
    sensitiveSelectors.forEach(selector => {
        const fields = document.querySelectorAll(selector);
        fields.forEach(field => {
            if (!field.hasAttribute('data-click2sop-blurred')) {
                field.style.filter = 'blur(8px)';
                field.setAttribute('data-click2sop-blurred', 'true');
            }
        });
    });
}

// Função para restaurar campos após screenshot
function restoreBlurredFields() {
    const blurredFields = document.querySelectorAll('[data-click2sop-blurred]');
    blurredFields.forEach(field => {
        field.style.filter = '';
        field.removeAttribute('data-click2sop-blurred');
    });
}

console.log('Click2SOP Content Script inicializado completamente');