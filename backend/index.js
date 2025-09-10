// Backend simples para sistema de licenças Click2SOP
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Simulação de database em memória (para desenvolvimento)
let licenses = [
    {
        token: 'demo-token-123',
        active: true,
        fingerprint: null,
        createdAt: new Date()
    }
];

// Rota de teste
app.get('/', (req, res) => {
    res.json({ 
        message: 'Click2SOP License Server funcionando!',
        version: '1.0.0',
        timestamp: new Date()
    });
});

// Rota para ativar licença
app.post('/api/activate', (req, res) => {
    const { token, fingerprint } = req.body;
    
    if (!token || !fingerprint) {
        return res.status(400).json({ 
            success: false, 
            error: 'Token e fingerprint são obrigatórios' 
        });
    }
    
    // Buscar licença
    const license = licenses.find(l => l.token === token);
    
    if (!license) {
        return res.status(404).json({ 
            success: false, 
            error: 'Token inválido' 
        });
    }
    
    if (!license.active) {
        return res.status(403).json({ 
            success: false, 
            error: 'Licença desativada' 
        });
    }
    
    // Se já tem fingerprint, verificar se é o mesmo
    if (license.fingerprint && license.fingerprint !== fingerprint) {
        return res.status(403).json({ 
            success: false, 
            error: 'Licença já ativada em outro dispositivo' 
        });
    }
    
    // Ativar licença
    license.fingerprint = fingerprint;
    license.activatedAt = new Date();
    
    res.json({ 
        success: true, 
        message: 'Licença ativada com sucesso',
        expiresAt: null // Licença vitalícia
    });
});

// Rota para verificar licença
app.post('/api/verify', (req, res) => {
    const { token, fingerprint } = req.body;
    
    if (!token || !fingerprint) {
        return res.status(400).json({ 
            success: false, 
            error: 'Token e fingerprint são obrigatórios' 
        });
    }
    
    const license = licenses.find(l => 
        l.token === token && 
        l.fingerprint === fingerprint && 
        l.active
    );
    
    if (!license) {
        return res.status(403).json({ 
            success: false, 
            error: 'Licença inválida ou não ativada' 
        });
    }
    
    res.json({ 
        success: true, 
        valid: true,
        activatedAt: license.activatedAt
    });
});

// Iniciar servidor
app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
});

module.exports = app;