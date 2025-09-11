// Sistema OAuth2 para Click2SOP Pro
console.log('OAuth utilities carregado');

// Configurações OAuth
const OAUTH_CONFIG = {
    google: {
        scopes: [
            'https://www.googleapis.com/auth/drive.file'
        ],
        discoveryUrl: 'https://www.googleapis.com/discovery/v1/apis/drive/v3/rest'
    },
    notion: {
        baseUrl: 'https://api.notion.com/v1',
        version: '2022-06-28'
    }
};

// Classe para gerenciar autenticação
class Click2SOPAuth {
    constructor() {
        this.googleToken = null;
        this.notionToken = null;
        this.isGoogleConnected = false;
        this.isNotionConnected = false;
    }

    // Inicializar - carregar tokens salvos
    async initialize() {
        console.log('Inicializando sistema de autenticação...');
        
        try {
            const stored = await this.getStoredTokens();
            
            if (stored.googleToken) {
                this.googleToken = stored.googleToken;
                this.isGoogleConnected = await this.validateGoogleToken();
            }
            
            if (stored.notionToken) {
                this.notionToken = stored.notionToken;
                this.isNotionConnected = await this.validateNotionToken();
            }
            
            console.log('Sistema auth inicializado:', {
                google: this.isGoogleConnected,
                notion: this.isNotionConnected
            });
            
        } catch (error) {
            console.error('Erro ao inicializar auth:', error);
        }
    }

    // Obter tokens salvos
    async getStoredTokens() {
        return new Promise((resolve) => {
            chrome.storage.local.get([
                'click2sop_google_token',
                'click2sop_notion_token'
            ], (result) => {
                resolve({
                    googleToken: result.click2sop_google_token,
                    notionToken: result.click2sop_notion_token
                });
            });
        });
    }

    // Salvar tokens
    async saveTokens() {
        return new Promise((resolve) => {
            chrome.storage.local.set({
                'click2sop_google_token': this.googleToken,
                'click2sop_notion_token': this.notionToken
            }, resolve);
        });
    }

    // ==================== GOOGLE DRIVE ====================

    // Conectar com Google Drive
    async connectGoogleDrive() {
        console.log('Iniciando conexão com Google Drive...');
        
        try {
            // Primeiro, limpar qualquer token anterior
            await this.clearGoogleAuth();
            
            // Usar Chrome Identity API para OAuth2
            const token = await this.getGoogleOAuthToken();
            
            if (token) {
                this.googleToken = token;
                console.log('Token obtido, validando...');
                
                // Validar o token
                const isValid = await this.validateGoogleToken();
                if (isValid) {
                    this.isGoogleConnected = true;
                    await this.saveTokens();
                    console.log('Google Drive conectado com sucesso');
                    return true;
                } else {
                    throw new Error('Token do Google inválido');
                }
            } else {
                throw new Error('Falha ao obter token do Google');
            }
            
        } catch (error) {
            console.error('Erro ao conectar Google Drive:', error);
            this.isGoogleConnected = false;
            this.googleToken = null;
            throw error;
        }
    }

    // Limpar autenticação do Google
    async clearGoogleAuth() {
        return new Promise((resolve) => {
            chrome.identity.clearAllCachedAuthTokens(() => {
                console.log('Cache de tokens limpo');
                resolve();
            });
        });
    }

    // Obter token OAuth do Google
    async getGoogleOAuthToken() {
        return new Promise((resolve, reject) => {
            // Primeiro, tentar obter o token
            chrome.identity.getAuthToken({
                interactive: true
            }, (token) => {
                if (chrome.runtime.lastError) {
                    const error = chrome.runtime.lastError;
                    console.error('Erro OAuth Google:', error);
                    
                    // Se o erro for de verificação, dar instruções claras
                    if (error.message && error.message.includes('OAuth2 request failed')) {
                        const customError = new Error(
                            'O app precisa ser aprovado no Google Cloud Console.\n\n' +
                            'Para resolver:\n' +
                            '1. Vá em console.cloud.google.com\n' +
                            '2. APIs & Services → OAuth consent screen\n' +
                            '3. Clique em "PUBLISH APP" ou adicione seu email em "Test users"'
                        );
                        reject(customError);
                    } else {
                        reject(error);
                    }
                } else {
                    console.log('Token obtido com sucesso');
                    resolve(token);
                }
            });
        });
    }

    // Validar token do Google
    async validateGoogleToken() {
        if (!this.googleToken) {
            console.log('Nenhum token Google para validar');
            return false;
        }
        
        try {
            console.log('Validando token Google...');
            const response = await fetch('https://www.googleapis.com/oauth2/v1/tokeninfo?access_token=' + this.googleToken);
            
            if (response.ok) {
                const tokenInfo = await response.json();
                console.log('Token válido, info:', tokenInfo);
                return true;
            } else {
                console.error('Token inválido, status:', response.status);
                return false;
            }
        } catch (error) {
            console.error('Erro ao validar token Google:', error);
            return false;
        }
    }

    // Desconectar Google Drive
    async disconnectGoogleDrive() {
        try {
            if (this.googleToken) {
                // Revogar token
                await fetch(`https://oauth2.googleapis.com/revoke?token=${this.googleToken}`, {
                    method: 'POST'
                });
            }
            
            // Limpar dados locais
            this.googleToken = null;
            this.isGoogleConnected = false;
            await this.saveTokens();
            
            console.log('Google Drive desconectado');
            return true;
            
        } catch (error) {
            console.error('Erro ao desconectar Google Drive:', error);
            throw error;
        }
    }

    // Upload de arquivo para Google Drive
    async uploadToGoogleDrive(fileName, content, mimeType, parentFolderId = null) {
        if (!this.isGoogleConnected) {
            throw new Error('Google Drive não está conectado');
        }

        console.log(`Uploading ${fileName} para Google Drive...`);

        try {
            // Criar metadata do arquivo
            const metadata = {
                name: fileName,
                parents: parentFolderId ? [parentFolderId] : undefined
            };

            // Preparar dados para upload
            const form = new FormData();
            form.append('metadata', new Blob([JSON.stringify(metadata)], {type: 'application/json'}));
            
            if (typeof content === 'string') {
                form.append('file', new Blob([content], {type: mimeType}));
            } else {
                form.append('file', content);
            }

            // Upload via Google Drive API
            const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.googleToken}`
                },
                body: form
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Upload falhou: ${response.status} - ${errorText}`);
            }

            const result = await response.json();
            console.log('Upload concluído:', result);
            
            return {
                success: true,
                fileId: result.id,
                fileName: result.name,
                webViewLink: `https://drive.google.com/file/d/${result.id}/view`
            };

        } catch (error) {
            console.error('Erro no upload para Google Drive:', error);
            throw error;
        }
    }

    // Criar pasta no Google Drive
    async createGoogleDriveFolder(folderName, parentId = null) {
        if (!this.isGoogleConnected) {
            throw new Error('Google Drive não está conectado');
        }

        try {
            const metadata = {
                name: folderName,
                mimeType: 'application/vnd.google-apps.folder',
                parents: parentId ? [parentId] : undefined
            };

            const response = await fetch('https://www.googleapis.com/drive/v3/files', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.googleToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(metadata)
            });

            if (!response.ok) {
                throw new Error(`Erro ao criar pasta: ${response.status}`);
            }

            const result = await response.json();
            console.log('Pasta criada:', result);
            
            return {
                success: true,
                folderId: result.id,
                folderName: result.name
            };

        } catch (error) {
            console.error('Erro ao criar pasta:', error);
            throw error;
        }
    }

    // Testar conexão com Google Drive API
    async testGoogleDriveConnection() {
        if (!this.isGoogleConnected || !this.googleToken) {
            throw new Error('Google Drive não está conectado');
        }
        
        try {
            console.log('Testando conexão com Google Drive API...');
            const response = await fetch('https://www.googleapis.com/drive/v3/about?fields=user', {
                headers: {
                    'Authorization': `Bearer ${this.googleToken}`,
                    'Content-Type': 'application/json'
                }
            });
            
            if (response.ok) {
                const data = await response.json();
                console.log('Conexão com Google Drive OK:', data.user);
                return data;
            } else {
                const error = await response.text();
                console.error('Erro ao testar Google Drive:', response.status, error);
                throw new Error(`Erro API: ${response.status} - ${error}`);
            }
        } catch (error) {
            console.error('Erro ao testar Google Drive:', error);
            throw error;
        }
    }

    // ==================== NOTION ====================

    // Conectar com Notion
    async connectNotion(notionToken) {
        console.log('Conectando com Notion...');
        
        try {
            this.notionToken = notionToken;
            this.isNotionConnected = await this.validateNotionToken();
            
            if (this.isNotionConnected) {
                await this.saveTokens();
                console.log('Notion conectado com sucesso');
                return true;
            } else {
                throw new Error('Token do Notion inválido');
            }
            
        } catch (error) {
            console.error('Erro ao conectar Notion:', error);
            this.isNotionConnected = false;
            throw error;
        }
    }

    // Validar token do Notion
    async validateNotionToken() {
        if (!this.notionToken) return false;
        
        try {
            const response = await fetch(`${OAUTH_CONFIG.notion.baseUrl}/users/me`, {
                headers: {
                    'Authorization': `Bearer ${this.notionToken}`,
                    'Notion-Version': OAUTH_CONFIG.notion.version
                }
            });
            
            return response.ok;
        } catch (error) {
            console.error('Erro ao validar token Notion:', error);
            return false;
        }
    }

    // Desconectar Notion
    async disconnectNotion() {
        this.notionToken = null;
        this.isNotionConnected = false;
        await this.saveTokens();
        console.log('Notion desconectado');
        return true;
    }

    // Criar página no Notion
    async createNotionPage(pageData) {
        if (!this.isNotionConnected) {
            throw new Error('Notion não está conectado');
        }

        console.log('Criando página no Notion...');

        try {
            const response = await fetch(`${OAUTH_CONFIG.notion.baseUrl}/pages`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.notionToken}`,
                    'Content-Type': 'application/json',
                    'Notion-Version': OAUTH_CONFIG.notion.version
                },
                body: JSON.stringify(pageData)
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Erro ao criar página: ${response.status} - ${errorText}`);
            }

            const result = await response.json();
            console.log('Página criada no Notion:', result);
            
            return {
                success: true,
                pageId: result.id,
                pageUrl: result.url
            };

        } catch (error) {
            console.error('Erro ao criar página no Notion:', error);
            throw error;
        }
    }

    // Obter status das conexões
    getConnectionStatus() {
        return {
            google: {
                connected: this.isGoogleConnected,
                hasToken: !!this.googleToken
            },
            notion: {
                connected: this.isNotionConnected,
                hasToken: !!this.notionToken
            }
        };
    }
}

// Instância global
window.Click2SOPAuth = Click2SOPAuth;

console.log('OAuth utilities inicializado');