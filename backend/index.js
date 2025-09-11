// Backend completo para sistema de licenças Click2SOP Pro
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Database simulado em memória (para produção, use PostgreSQL ou MongoDB)
let licenses = [
    {
        token: 'demo-token-123',
        active: true,
        fingerprint: null,
        createdAt: new Date('2024-01-01'),
        activatedAt: null,
        lastCheck: null,
        deviceInfo: null,
        maxDevices: 1,
        expiresAt: null // null = vitalícia
    },
    {
        token: 'test-token-456', 
        active: true,
        fingerprint: null,
        createdAt: new Date('2024-01-02'),
        activatedAt: null,
        lastCheck: null,
        deviceInfo: null,
        maxDevices: 1,
        expiresAt: null
    }
];

// Estatísticas do sistema
let systemStats = {
    totalActivations: 0,
    totalChecks: 0,
    lastGenerated: new Date(),
    tokensGenerated: 2 // demo + test
};

// Utilitários
function generateSecureToken() {
    const prefix = 'c2s';
    const randomPart = crypto.randomBytes(16).toString('hex');
    const timestamp = Date.now().toString(36);
    return `${prefix}_${timestamp}_${randomPart}`;
}

function generateFingerprint(req) {
    const userAgent = req.headers['user-agent'] || '';
    const acceptLanguage = req.headers['accept-language'] || '';
    const acceptEncoding = req.headers['accept-encoding'] || '';
    
    const data = `${userAgent}${acceptLanguage}${acceptEncoding}`;
    return crypto.createHash('sha256').update(data).digest('hex').substring(0, 32);
}

function isValidToken(token) {
    return token && typeof token === 'string' && token.length > 10;
}

function isValidFingerprint(fingerprint) {
    return fingerprint && typeof fingerprint === 'string' && fingerprint.length === 32;
}

// Rota de teste/status
app.get('/', (req, res) => {
    res.json({ 
        message: 'Click2SOP License Server funcionando!',
        version: '2.0.0',
        timestamp: new Date(),
        stats: {
            totalLicenses: licenses.length,
            activeLicenses: licenses.filter(l => l.active).length,
            activatedLicenses: licenses.filter(l => l.fingerprint).length
        }
    });
});

// Rota para gerar novos tokens (para vendas)
app.post('/api/generate', (req, res) => {
    const { adminKey, quantity = 1, maxDevices = 1 } = req.body;
    
    // Validação básica de admin (em produção, use autenticação real)
    if (adminKey !== 'admin_click2sop_2024') {
        return res.status(403).json({ 
            success: false, 
            error: 'Acesso negado' 
        });
    }
    
    if (quantity > 100) {
        return res.status(400).json({ 
            success: false, 
            error: 'Máximo 100 tokens por vez' 
        });
    }
    
    const newTokens = [];
    
    for (let i = 0; i < quantity; i++) {
        const token = generateSecureToken();
        const license = {
            token: token,
            active: true,
            fingerprint: null,
            createdAt: new Date(),
            activatedAt: null,
            lastCheck: null,
            deviceInfo: null,
            maxDevices: maxDevices,
            expiresAt: null
        };
        
        licenses.push(license);
        newTokens.push(token);
    }
    
    systemStats.tokensGenerated += quantity;
    systemStats.lastGenerated = new Date();
    
    console.log(`${quantity} novos tokens gerados`);
    
    res.json({ 
        success: true, 
        tokens: newTokens,
        quantity: quantity,
        message: `${quantity} tokens gerados com sucesso`
    });
});

// Rota para ativar licença
app.post('/api/activate', (req, res) => {
    const { token, fingerprint, deviceInfo } = req.body;
    
    console.log('Tentativa de ativação:', { token: token?.substring(0, 10) + '...', fingerprint: fingerprint?.substring(0, 8) + '...' });
    
    // Validações básicas
    if (!isValidToken(token)) {
        return res.status(400).json({ 
            success: false, 
            error: 'Token inválido ou malformado' 
        });
    }
    
    if (!isValidFingerprint(fingerprint)) {
        return res.status(400).json({ 
            success: false, 
            error: 'Fingerprint inválido ou malformado' 
        });
    }
    
    // Buscar licença
    const license = licenses.find(l => l.token === token);
    
    if (!license) {
        console.log('Token não encontrado:', token.substring(0, 10) + '...');
        return res.status(404).json({ 
            success: false, 
            error: 'Token não encontrado' 
        });
    }
    
    if (!license.active) {
        console.log('Licença desativada:', token.substring(0, 10) + '...');
        return res.status(403).json({ 
            success: false, 
            error: 'Licença foi desativada' 
        });
    }
    
    // Verificar se licença expirou
    if (license.expiresAt && new Date() > new Date(license.expiresAt)) {
        console.log('Licença expirada:', token.substring(0, 10) + '...');
        return res.status(403).json({ 
            success: false, 
            error: 'Licença expirada' 
        });
    }
    
    // Se já tem fingerprint, verificar se é o mesmo
    if (license.fingerprint && license.fingerprint !== fingerprint) {
        console.log('Tentativa de ativação em outro dispositivo:', {
            stored: license.fingerprint.substring(0, 8) + '...',
            provided: fingerprint.substring(0, 8) + '...'
        });
        return res.status(403).json({ 
            success: false, 
            error: 'Licença já ativada em outro dispositivo' 
        });
    }
    
    // Ativar licença
    if (!license.fingerprint) {
        license.fingerprint = fingerprint;
        license.activatedAt = new Date();
        systemStats.totalActivations++;
        console.log('Licença ativada pela primeira vez:', token.substring(0, 10) + '...');
    }
    
    // Atualizar informações
    license.lastCheck = new Date();
    license.deviceInfo = deviceInfo || null;
    
    systemStats.totalChecks++;
    
    res.json({ 
        success: true, 
        message: 'Licença ativada com sucesso',
        activatedAt: license.activatedAt,
        expiresAt: license.expiresAt,
        maxDevices: license.maxDevices,
        isLifetime: !license.expiresAt
    });
});

// Rota para verificar licença
app.post('/api/verify', (req, res) => {
    const { token, fingerprint } = req.body;
    
    console.log('Verificação de licença:', { token: token?.substring(0, 10) + '...', fingerprint: fingerprint?.substring(0, 8) + '...' });
    
    // Validações básicas
    if (!isValidToken(token) || !isValidFingerprint(fingerprint)) {
        return res.status(400).json({ 
            success: false, 
            error: 'Token ou fingerprint inválido' 
        });
    }
    
    // Buscar licença
    const license = licenses.find(l => 
        l.token === token && 
        l.fingerprint === fingerprint && 
        l.active
    );
    
    if (!license) {
        console.log('Licença não encontrada ou inválida para verificação');
        return res.status(403).json({ 
            success: false, 
            error: 'Licença inválida ou não ativada' 
        });
    }
    
    // Verificar expiração
    if (license.expiresAt && new Date() > new Date(license.expiresAt)) {
        console.log('Licença expirada na verificação');
        return res.status(403).json({ 
            success: false, 
            error: 'Licença expirada' 
        });
    }
    
    // Atualizar último check
    license.lastCheck = new Date();
    systemStats.totalChecks++;
    
    res.json({ 
        success: true, 
        valid: true,
        activatedAt: license.activatedAt,
        lastCheck: license.lastCheck,
        expiresAt: license.expiresAt,
        isLifetime: !license.expiresAt
    });
});

// Rota para desativar licença (admin)
app.post('/api/deactivate', (req, res) => {
    const { adminKey, token } = req.body;
    
    if (adminKey !== 'admin_click2sop_2024') {
        return res.status(403).json({ 
            success: false, 
            error: 'Acesso negado' 
        });
    }
    
    const license = licenses.find(l => l.token === token);
    
    if (!license) {
        return res.status(404).json({ 
            success: false, 
            error: 'Token não encontrado' 
        });
    }
    
    license.active = false;
    
    console.log('Licença desativada:', token.substring(0, 10) + '...');
    
    res.json({ 
        success: true, 
        message: 'Licença desativada com sucesso' 
    });
});

// Rota para resetar fingerprint (admin)
app.post('/api/reset', (req, res) => {
    const { adminKey, token } = req.body;
    
    if (adminKey !== 'admin_click2sop_2024') {
        return res.status(403).json({ 
            success: false, 
            error: 'Acesso negado' 
        });
    }
    
    const license = licenses.find(l => l.token === token);
    
    if (!license) {
        return res.status(404).json({ 
            success: false, 
            error: 'Token não encontrado' 
        });
    }
    
    license.fingerprint = null;
    license.activatedAt = null;
    license.lastCheck = null;
    license.deviceInfo = null;
    
    console.log('Fingerprint resetado:', token.substring(0, 10) + '...');
    
    res.json({ 
        success: true, 
        message: 'Fingerprint resetado com sucesso' 
    });
});

// Rota para estatísticas (admin)
app.get('/api/stats', (req, res) => {
    const { adminKey } = req.query;
    
    if (adminKey !== 'admin_click2sop_2024') {
        return res.status(403).json({ 
            success: false, 
            error: 'Acesso negado' 
        });
    }
    
    const stats = {
        system: systemStats,
        licenses: {
            total: licenses.length,
            active: licenses.filter(l => l.active).length,
            activated: licenses.filter(l => l.fingerprint).length,
            expired: licenses.filter(l => l.expiresAt && new Date() > new Date(l.expiresAt)).length
        },
        recent: {
            activationsLast24h: licenses.filter(l => 
                l.activatedAt && 
                new Date() - new Date(l.activatedAt) < 24 * 60 * 60 * 1000
            ).length,
            checksLast24h: licenses.filter(l => 
                l.lastCheck && 
                new Date() - new Date(l.lastCheck) < 24 * 60 * 60 * 1000
            ).length
        }
    };
    
    res.json({ 
        success: true, 
        stats: stats 
    });
});

// Rota para listar licenças (admin)
app.get('/api/licenses', (req, res) => {
    const { adminKey } = req.query;
    
    if (adminKey !== 'admin_click2sop_2024') {
        return res.status(403).json({ 
            success: false, 
            error: 'Acesso negado' 
        });
    }
    
    const sanitizedLicenses = licenses.map(l => ({
        token: l.token.substring(0, 10) + '...',
        active: l.active,
        activated: !!l.fingerprint,
        createdAt: l.createdAt,
        activatedAt: l.activatedAt,
        lastCheck: l.lastCheck,
        expiresAt: l.expiresAt,
        maxDevices: l.maxDevices
    }));
    
    res.json({ 
        success: true, 
        licenses: sanitizedLicenses,
        total: licenses.length
    });
});

// Webhook para Gumroad (processamento de vendas)
app.post('/api/webhook/gumroad', (req, res) => {
    const { product_id, purchaser_email, sale_id, sale_timestamp } = req.body;
    
    console.log('Webhook Gumroad recebido:', { product_id, purchaser_email, sale_id });
    
    // Verificar se é o produto correto
    if (product_id === 'click2sop-pro') {
        // Gerar novo token para o comprador
        const token = generateSecureToken();
        const license = {
            token: token,
            active: true,
            fingerprint: null,
            createdAt: new Date(),
            activatedAt: null,
            lastCheck: null,
            deviceInfo: null,
            maxDevices: 1,
            expiresAt: null,
            purchaseInfo: {
                email: purchaser_email,
                saleId: sale_id,
                timestamp: sale_timestamp
            }
        };
        
        licenses.push(license);
        systemStats.tokensGenerated++;
        
        // Em produção, enviar email com token para purchaser_email
        console.log(`Novo token gerado para venda: ${token} (${purchaser_email})`);
        
        res.json({ 
            success: true, 
            message: 'Token gerado e enviado' 
        });
    } else {
        res.json({ 
            success: false, 
            message: 'Produto não reconhecido' 
        });
    }
});

// Error handling
app.use((err, req, res, next) => {
    console.error('Erro no servidor:', err);
    res.status(500).json({ 
        success: false, 
        error: 'Erro interno do servidor' 
    });
});

// Cleanup periódico
setInterval(() => {
    console.log(`Sistema ativo. Licenças: ${licenses.length}, Ativas: ${licenses.filter(l => l.active).length}`);
}, 60000); // Log a cada minuto

// Iniciar servidor
app.listen(PORT, () => {
    console.log(`🚀 Click2SOP License Server rodando na porta ${PORT}`);
    console.log(`📊 Total de licenças: ${licenses.length}`);
    console.log(`✅ Licenças ativas: ${licenses.filter(l => l.active).length}`);
    console.log(`🔑 Tokens demo disponíveis: demo-token-123, test-token-456`);
});

module.exports = app;