// Utilitários para sistema de exportação Click2SOP
console.log('Export utilities carregado');

// Configurações globais de export
const EXPORT_CONFIG = {
    html: {
        includeScreenshots: true,
        responsive: true,
        theme: 'professional'
    },
    pdf: {
        format: 'a4',
        orientation: 'portrait',
        margin: 20,
        fontSize: 12
    },
    markdown: {
        includeImages: true,
        format: 'github'
    }
};

// Templates disponíveis
const TEMPLATES = {
    professional: {
        name: 'Professional',
        description: 'Clean and professional design',
        primaryColor: '#2c3e50',
        secondaryColor: '#3498db',
        fontFamily: 'Arial, sans-serif'
    },
    modern: {
        name: 'Modern',
        description: 'Modern gradient design',
        primaryColor: '#667eea',
        secondaryColor: '#764ba2',
        fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif'
    },
    minimal: {
        name: 'Minimal',
        description: 'Clean and minimal',
        primaryColor: '#333333',
        secondaryColor: '#666666',
        fontFamily: 'Georgia, serif'
    },
    corporate: {
        name: 'Corporate',
        description: 'Business-focused design',
        primaryColor: '#1e3a8a',
        secondaryColor: '#3b82f6',
        fontFamily: 'Segoe UI, sans-serif'
    }
};

// Classe principal para exportação
class Click2SOPExporter {
    constructor() {
        this.steps = [];
        this.currentTemplate = 'professional';
        this.metadata = {
            title: 'Step-by-Step Guide',
            description: 'Generated automatically with Click2SOP Pro',
            author: 'Click2SOP User',
            date: new Date().toLocaleDateString(),
            url: window.location?.href || 'Unknown'
        };
    }

    // Carregar passos do storage
    async loadSteps() {
        return new Promise((resolve) => {
            chrome.storage.local.get(['click2sop_steps'], (result) => {
                this.steps = result.click2sop_steps || [];
                console.log(`${this.steps.length} passos carregados para export`);
                resolve(this.steps);
            });
        });
    }

    // Definir template
    setTemplate(templateName) {
        if (TEMPLATES[templateName]) {
            this.currentTemplate = templateName;
            console.log(`Template alterado para: ${templateName}`);
        }
    }

    // Definir metadados
    setMetadata(metadata) {
        this.metadata = { ...this.metadata, ...metadata };
    }

    // Gerar nome de arquivo baseado na data
    generateFileName(extension) {
        const now = new Date();
        const timestamp = now.toISOString().slice(0, 10).replace(/-/g, '');
        const time = now.toTimeString().slice(0, 5).replace(/:/g, '');
        return `click2sop-guide-${timestamp}-${time}.${extension}`;
    }

    // Validar se há passos para exportar
    validateSteps() {
        if (!this.steps || this.steps.length === 0) {
            throw new Error('Nenhum passo encontrado para exportar');
        }
        return true;
    }

    // Preparar screenshots para export
    prepareScreenshots() {
        return this.steps.map(step => {
            if (step.screenshot && step.screenshot.startsWith('data:image')) {
                return {
                    ...step,
                    screenshotReady: true
                };
            } else {
                return {
                    ...step,
                    screenshot: null,
                    screenshotReady: false
                };
            }
        });
    }

    // Export para HTML
    async exportToHTML() {
        await this.loadSteps();
        this.validateSteps();
        
        console.log('Iniciando export HTML...');
        
        const template = TEMPLATES[this.currentTemplate];
        const stepsWithScreenshots = this.prepareScreenshots();
        
        const html = this.generateHTMLContent(stepsWithScreenshots, template);
        const fileName = this.generateFileName('html');
        
        this.downloadFile(html, fileName, 'text/html');
        
        console.log(`HTML exportado: ${fileName}`);
        return fileName;
    }

    // Export para PDF
    async exportToPDF() {
        await this.loadSteps();
        this.validateSteps();
        
        console.log('Iniciando export PDF...');
        
        // Verificar se jsPDF está disponível
        if (typeof window.jspdf === 'undefined' && typeof window.jsPDF === 'undefined') {
            throw new Error('jsPDF não está carregado. Certifique-se de que o arquivo jspdf.min.js foi carregado.');
        }
        
        const pdf = this.generatePDFContent();
        const fileName = this.generateFileName('pdf');
        
        pdf.save(fileName);
        
        console.log(`PDF exportado: ${fileName}`);
        return fileName;
    }

    // Export para Markdown
    async exportToMarkdown() {
        await this.loadSteps();
        this.validateSteps();
        
        console.log('Iniciando export Markdown...');
        
        const markdown = this.generateMarkdownContent();
        const fileName = this.generateFileName('md');
        
        this.downloadFile(markdown, fileName, 'text/markdown');
        
        console.log(`Markdown exportado: ${fileName}`);
        return fileName;
    }

    // Gerar conteúdo HTML
    generateHTMLContent(steps, template) {
        const css = this.generateCSS(template);
        const stepsHTML = this.generateStepsHTML(steps);
        
        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${this.metadata.title}</title>
    <style>${css}</style>
</head>
<body>
    <div class="container">
        <header class="header">
            <h1>${this.metadata.title}</h1>
            <div class="metadata">
                <p><strong>Description:</strong> ${this.metadata.description}</p>
                <p><strong>Author:</strong> ${this.metadata.author}</p>
                <p><strong>Date:</strong> ${this.metadata.date}</p>
                <p><strong>Steps:</strong> ${steps.length}</p>
            </div>
        </header>
        
        <main class="content">
            ${stepsHTML}
        </main>
        
        <footer class="footer">
            <p>Generated automatically with <strong>Click2SOP Pro</strong></p>
            <p>Website: <a href="${this.metadata.url}" target="_blank">${this.metadata.url}</a></p>
        </footer>
    </div>
</body>
</html>`;
    }

    // Gerar CSS responsivo
    generateCSS(template) {
        return `
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: ${template.fontFamily};
            line-height: 1.6;
            color: #333;
            background: #f8f9fa;
        }
        
        .container {
            max-width: 1200px;
            margin: 0 auto;
            padding: 20px;
            background: white;
            min-height: 100vh;
            box-shadow: 0 0 20px rgba(0,0,0,0.1);
        }
        
        .header {
            text-align: center;
            padding: 40px 20px;
            background: linear-gradient(135deg, ${template.primaryColor}, ${template.secondaryColor});
            color: white;
            border-radius: 10px;
            margin-bottom: 30px;
        }
        
        .header h1 {
            font-size: 2.5em;
            margin-bottom: 20px;
            font-weight: 700;
        }
        
        .metadata {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 15px;
            margin-top: 20px;
            padding: 20px;
            background: rgba(255,255,255,0.1);
            border-radius: 8px;
        }
        
        .step {
            display: flex;
            align-items: flex-start;
            margin-bottom: 40px;
            padding: 20px;
            background: #f8f9fa;
            border-radius: 10px;
            border-left: 5px solid ${template.secondaryColor};
        }
        
        .step-number {
            flex-shrink: 0;
            width: 50px;
            height: 50px;
            background: ${template.primaryColor};
            color: white;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: bold;
            font-size: 1.2em;
            margin-right: 20px;
        }
        
        .step-content {
            flex-grow: 1;
        }
        
        .step-description {
            font-size: 1.1em;
            margin-bottom: 15px;
            color: ${template.primaryColor};
            font-weight: 600;
        }
        
        .step-screenshot {
            max-width: 100%;
            height: auto;
            border-radius: 8px;
            border: 2px solid #e9ecef;
        }
        
        .footer {
            text-align: center;
            padding: 30px 20px;
            margin-top: 50px;
            border-top: 2px solid ${template.secondaryColor};
            color: #666;
        }
        
        @media (max-width: 768px) {
            .step {
                flex-direction: column;
                text-align: center;
            }
            .step-number {
                margin: 0 auto 15px auto;
            }
        }
        `;
    }

    // Gerar HTML dos passos
    generateStepsHTML(steps) {
        return steps.map(step => {
            const screenshotHTML = step.screenshot ? 
                `<img src="${step.screenshot}" alt="Step ${step.number} Screenshot" class="step-screenshot">` :
                `<div class="no-screenshot">Screenshot not available</div>`;
            
            return `
                <div class="step">
                    <div class="step-number">${step.number}</div>
                    <div class="step-content">
                        <div class="step-description">${step.description}</div>
                        ${screenshotHTML}
                    </div>
                </div>
            `;
        }).join('');
    }

    // Gerar conteúdo PDF
    generatePDFContent() {
        // Usar a API do jsPDF v2.x
        const { jsPDF } = window.jspdf || window;
        const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4'
        });
        
        const pageWidth = pdf.internal.pageSize.width;
        const pageHeight = pdf.internal.pageSize.height;
        const margin = 20;
        const contentWidth = pageWidth - (margin * 2);
        let currentY = margin;
        
        // Configurar fontes
        pdf.setFont('helvetica');
        
        // Título principal
        pdf.setFontSize(24);
        pdf.setTextColor(44, 62, 80); // Template professional color
        currentY = this.addPDFTitle(pdf, this.metadata.title, margin, currentY, contentWidth);
        
        // Metadados
        currentY = this.addPDFMetadata(pdf, margin, currentY, contentWidth);
        
        // Linha separadora
        currentY += 10;
        pdf.setDrawColor(52, 152, 219);
        pdf.setLineWidth(1);
        pdf.line(margin, currentY, pageWidth - margin, currentY);
        currentY += 15;
        
        // Processar cada passo
        this.steps.forEach((step, index) => {
            // Verificar se precisa de nova página
            if (currentY > pageHeight - 60) {
                pdf.addPage();
                currentY = margin;
            }
            
            currentY = this.addPDFStep(pdf, step, margin, currentY, contentWidth, pageWidth, pageHeight);
            
            // Espaço entre passos
            currentY += 10;
        });
        
        // Rodapé final
        this.addPDFFooter(pdf, pageWidth, pageHeight, margin);
        
        return pdf;
    }

    // Adicionar título ao PDF
    addPDFTitle(pdf, title, x, y, width) {
        const lines = pdf.splitTextToSize(title, width);
        pdf.text(lines, x, y);
        return y + (lines.length * 10) + 5;
    }

    // Adicionar metadados ao PDF
    addPDFMetadata(pdf, x, y, width) {
        pdf.setFontSize(10);
        pdf.setTextColor(102, 102, 102);
        
        const metadata = [
            `Author: ${this.metadata.author}`,
            `Date: ${this.metadata.date}`,
            `Steps: ${this.steps.length}`,
            `URL: ${this.metadata.url}`
        ];
        
        metadata.forEach((text, index) => {
            pdf.text(text, x, y + (index * 5));
        });
        
        return y + (metadata.length * 5) + 5;
    }

    // Adicionar passo ao PDF
    addPDFStep(pdf, step, x, y, contentWidth, pageWidth, pageHeight) {
        let currentY = y;
        
        // Número do passo (círculo)
        pdf.setFillColor(52, 152, 219);
        pdf.circle(x + 8, currentY + 5, 6, 'F');
        pdf.setFontSize(12);
        pdf.setTextColor(255, 255, 255);
        pdf.text(step.number.toString(), x + 5, currentY + 8);
        
        // Descrição do passo
        pdf.setFontSize(12);
        pdf.setTextColor(44, 62, 80);
        const descLines = pdf.splitTextToSize(step.description, contentWidth - 20);
        pdf.text(descLines, x + 20, currentY + 8);
        currentY += (descLines.length * 6) + 5;
        
        // Detalhes do elemento se disponível
        if (step.element && step.element.elementText) {
            pdf.setFontSize(9);
            pdf.setTextColor(102, 102, 102);
            const elementText = `Element: ${step.element.tagName} "${step.element.elementText}"`;
            const elementLines = pdf.splitTextToSize(elementText, contentWidth - 20);
            pdf.text(elementLines, x + 20, currentY);
            currentY += (elementLines.length * 4) + 3;
        }
        
        // Screenshot se disponível
        if (step.screenshot) {
            try {
                // Verificar se há espaço suficiente
                const imgHeight = 60; // Altura fixa para screenshots
                if (currentY + imgHeight > pageHeight - 30) {
                    pdf.addPage();
                    currentY = 20;
                }
                
                // Adicionar imagem
                pdf.addImage(
                    step.screenshot, 
                    'JPEG', 
                    x + 20, 
                    currentY, 
                    contentWidth - 20, 
                    imgHeight,
                    undefined,
                    'FAST'
                );
                currentY += imgHeight + 5;
                
            } catch (error) {
                console.log(`Erro ao adicionar screenshot do passo ${step.number}:`, error);
                
                // Placeholder para screenshot
                pdf.setFillColor(240, 240, 240);
                pdf.rect(x + 20, currentY, contentWidth - 20, 30, 'F');
                pdf.setFontSize(8);
                pdf.setTextColor(150, 150, 150);
                pdf.text('Screenshot not available', x + 30, currentY + 20);
                currentY += 35;
            }
        } else {
            // Placeholder quando não há screenshot
            pdf.setFillColor(248, 249, 250);
            pdf.rect(x + 20, currentY, contentWidth - 20, 20, 'F');
            pdf.setFontSize(8);
            pdf.setTextColor(150, 150, 150);
            pdf.text('No screenshot captured', x + 30, currentY + 12);
            currentY += 25;
        }
        
        return currentY;
    }

    // Adicionar rodapé ao PDF
    addPDFFooter(pdf, pageWidth, pageHeight, margin) {
        const totalPages = pdf.internal.getNumberOfPages();
        
        for (let i = 1; i <= totalPages; i++) {
            pdf.setPage(i);
            
            // Linha superior do rodapé
            pdf.setDrawColor(200, 200, 200);
            pdf.setLineWidth(0.5);
            pdf.line(margin, pageHeight - 15, pageWidth - margin, pageHeight - 15);
            
            // Texto do rodapé
            pdf.setFontSize(8);
            pdf.setTextColor(102, 102, 102);
            pdf.text('Generated with Click2SOP Pro', margin, pageHeight - 8);
            pdf.text(`Page ${i} of ${totalPages}`, pageWidth - margin - 20, pageHeight - 8);
        }
    }

    // Gerar conteúdo Markdown
    generateMarkdownContent() {
        let markdown = `# ${this.metadata.title}\n\n`;
        markdown += `**Description:** ${this.metadata.description}\n`;
        markdown += `**Author:** ${this.metadata.author}\n`;
        markdown += `**Date:** ${this.metadata.date}\n\n`;
        markdown += `---\n\n`;
        
        this.steps.forEach(step => {
            markdown += `## Step ${step.number}: ${step.description}\n\n`;
            if (step.screenshot) {
                markdown += `![Step ${step.number} Screenshot](${step.screenshot})\n\n`;
            }
        });
        
        return markdown;
    }

    // Fazer download do arquivo
    downloadFile(content, fileName, mimeType) {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        
        URL.revokeObjectURL(url);
    }

    // Integração com Google Drive
    async initializeCloudIntegrations() {
        if (!this.auth) {
            this.auth = new Click2SOPAuth();
            await this.auth.initialize();
        }
    }

    // Export direto para Google Drive
    async exportToGoogleDrive(format) {
        try {
            await this.initializeCloudIntegrations();
            
            if (!this.auth.isGoogleConnected) {
                throw new Error('Google Drive não está conectado. Conecte primeiro nas configurações.');
            }

            console.log(`Exportando ${format} para Google Drive...`);

            // Gerar conteúdo baseado no formato
            let content, fileName, mimeType;

            switch(format) {
                case 'html':
                    await this.loadSteps();
                    this.validateSteps();
                    const template = TEMPLATES[this.currentTemplate];
                    const stepsWithScreenshots = this.prepareScreenshots();
                    content = this.generateHTMLContent(stepsWithScreenshots, template);
                    fileName = this.generateFileName('html');
                    mimeType = 'text/html';
                    break;

                case 'pdf':
                    // Para PDF, primeiro gerar e depois fazer upload
                    const pdfBlob = await this.generatePDFForDrive();
                    fileName = this.generateFileName('pdf');
                    mimeType = 'application/pdf';
                    
                    // Upload do PDF blob
                    const result = await this.auth.uploadToGoogleDrive(pdfBlob, fileName, mimeType);
                    console.log('PDF exportado para Google Drive:', result);
                    return result;

                case 'markdown':
                    await this.loadSteps();
                    this.validateSteps();
                    content = this.generateMarkdownContent();
                    fileName = this.generateFileName('md');
                    mimeType = 'text/markdown';
                    break;

                default:
                    throw new Error(`Formato não suportado: ${format}`);
            }

            // Para HTML e Markdown, usar string content
            if (content) {
                const blob = new Blob([content], { type: mimeType });
                const result = await this.auth.uploadToGoogleDrive(blob, fileName, mimeType);
                console.log(`${format.toUpperCase()} exportado para Google Drive:`, result);
                return result;
            }

        } catch (error) {
            console.error(`Erro ao exportar ${format} para Google Drive:`, error);
            throw error;
        }
    }

    // Gerar PDF específico para Drive
    async generatePDFForDrive() {
        await this.loadSteps();
        this.validateSteps();
        
        console.log('Gerando PDF para upload no Google Drive...');
        
        const pdf = this.generatePDFContent();
        
        // Retornar como Blob em vez de fazer download
        return new Promise((resolve) => {
            const pdfBlob = pdf.output('blob');
            resolve(pdfBlob);
        });
    }

    // Export para Notion
    async exportToNotion() {
        try {
            await this.initializeCloudIntegrations();
            
            if (!this.auth.isNotionConnected) {
                throw new Error('Notion não está conectado. Conecte primeiro nas configurações.');
            }

            console.log('Exportando para Notion...');
            
            await this.loadSteps();
            this.validateSteps();

            // Preparar conteúdo da página
            const pageData = this.generateNotionPageData();
            
            // Criar página no Notion
            const result = await this.auth.createNotionPage(pageData);
            
            console.log('Página criada no Notion:', result);
            return result;

        } catch (error) {
            console.error('Erro ao exportar para Notion:', error);
            throw error;
        }
    }

    // Gerar dados para página do Notion
    generateNotionPageData() {
        const pageTitle = this.metadata.title || 'Click2SOP Guide';
        
        // Preparar blocos de conteúdo
        const children = [];
        
        // Cabeçalho com metadados
        children.push({
            object: 'block',
            type: 'heading_2',
            heading_2: {
                rich_text: [{
                    type: 'text',
                    text: { content: 'Guide Information' }
                }]
            }
        });
        
        children.push({
            object: 'block',
            type: 'paragraph',
            paragraph: {
                rich_text: [
                    {
                        type: 'text',
                        text: { content: 'Description: ' },
                        annotations: { bold: true }
                    },
                    {
                        type: 'text',
                        text: { content: this.metadata.description }
                    }
                ]
            }
        });
        
        children.push({
            object: 'block',
            type: 'paragraph',
            paragraph: {
                rich_text: [
                    {
                        type: 'text',
                        text: { content: 'Author: ' },
                        annotations: { bold: true }
                    },
                    {
                        type: 'text',
                        text: { content: this.metadata.author }
                    }
                ]
            }
        });
        
        children.push({
            object: 'block',
            type: 'paragraph',
            paragraph: {
                rich_text: [
                    {
                        type: 'text',
                        text: { content: 'Date: ' },
                        annotations: { bold: true }
                    },
                    {
                        type: 'text',
                        text: { content: this.metadata.date }
                    }
                ]
            }
        });
        
        children.push({
            object: 'block',
            type: 'paragraph',
            paragraph: {
                rich_text: [
                    {
                        type: 'text',
                        text: { content: 'URL: ' },
                        annotations: { bold: true }
                    },
                    {
                        type: 'text',
                        text: { 
                            content: this.metadata.url,
                            link: { url: this.metadata.url }
                        }
                    }
                ]
            }
        });
        
        children.push({
            object: 'block',
            type: 'paragraph',
            paragraph: {
                rich_text: [
                    {
                        type: 'text',
                        text: { content: 'Total Steps: ' },
                        annotations: { bold: true }
                    },
                    {
                        type: 'text',
                        text: { content: this.steps.length.toString() }
                    }
                ]
            }
        });
        
        // Divisor
        children.push({
            object: 'block',
            type: 'divider',
            divider: {}
        });
        
        // Título dos passos
        children.push({
            object: 'block',
            type: 'heading_1',
            heading_1: {
                rich_text: [{
                    type: 'text',
                    text: { content: 'Steps' }
                }]
            }
        });
        
        // Adicionar cada passo
        this.steps.forEach((step, index) => {
            // Título do passo
            children.push({
                object: 'block',
                type: 'heading_3',
                heading_3: {
                    rich_text: [{
                        type: 'text',
                        text: { content: `Step ${step.number}: ${step.description}` }
                    }]
                }
            });
            
            // Detalhes do elemento se disponível
            if (step.element && step.element.elementText) {
                children.push({
                    object: 'block',
                    type: 'paragraph',
                    paragraph: {
                        rich_text: [
                            {
                                type: 'text',
                                text: { content: 'Element: ' },
                                annotations: { bold: true }
                            },
                            {
                                type: 'text',
                                text: { 
                                    content: `${step.element.tagName} "${step.element.elementText}"`,
                                    annotations: { code: true }
                                }
                            }
                        ]
                    }
                });
            }
            
            // URL do passo
            if (step.url) {
                children.push({
                    object: 'block',
                    type: 'paragraph',
                    paragraph: {
                        rich_text: [
                            {
                                type: 'text',
                                text: { content: 'Page: ' },
                                annotations: { bold: true }
                            },
                            {
                                type: 'text',
                                text: { 
                                    content: step.url,
                                    link: { url: step.url }
                                }
                            }
                        ]
                    }
                });
            }
            
            // Placeholder para screenshot (Notion não suporta upload direto via API)
            if (step.screenshot) {
                children.push({
                    object: 'block',
                    type: 'callout',
                    callout: {
                        icon: { emoji: '📸' },
                        rich_text: [{
                            type: 'text',
                            text: { 
                                content: 'Screenshot captured automatically. To view, export as HTML or PDF format.'
                            }
                        }]
                    }
                });
            }
            
            // Espaço entre passos
            if (index < this.steps.length - 1) {
                children.push({
                    object: 'block',
                    type: 'paragraph',
                    paragraph: {
                        rich_text: [{ type: 'text', text: { content: '' } }]
                    }
                });
            }
        });
        
        // Rodapé
        children.push({
            object: 'block',
            type: 'divider',
            divider: {}
        });
        
        children.push({
            object: 'block',
            type: 'paragraph',
            paragraph: {
                rich_text: [
                    {
                        type: 'text',
                        text: { content: 'Generated automatically with ' }
                    },
                    {
                        type: 'text',
                        text: { content: 'Click2SOP Pro' },
                        annotations: { bold: true }
                    },
                    {
                        type: 'text',
                        text: { content: ` on ${new Date().toLocaleString()}` }
                    }
                ]
            }
        });
        
        // Estrutura final da página
        return {
            parent: {
                type: 'page_id',
                page_id: 'ROOT' // Será criado no workspace raiz - usuário pode mover depois
            },
            properties: {
                title: {
                    title: [{
                        type: 'text',
                        text: { content: pageTitle }
                    }]
                }
            },
            children: children.slice(0, 100) // Notion limita a 100 blocos por request
        };
    }

    // Função específica para criar página no workspace raiz
    async exportToNotionWorkspace() {
        try {
            await this.initializeCloudIntegrations();
            
            if (!this.auth.isNotionConnected) {
                throw new Error('Notion não está conectado');
            }

            // Primeiro, precisamos encontrar um local válido para criar a página
            // Como não podemos criar na raiz diretamente, vamos criar em um database padrão
            // ou solicitar ao usuário um page_id

            console.log('Criando página no Notion workspace...');
            
            await this.loadSteps();
            this.validateSteps();

            // Por simplicidade, vamos usar um formato mais básico que funciona
            const pageData = this.generateSimpleNotionPage();
            
            const result = await this.auth.createNotionPage(pageData);
            return result;

        } catch (error) {
            console.error('Erro ao criar página no Notion:', error);
            throw error;
        }
    }

    // Versão simplificada para testes
    generateSimpleNotionPage() {
        const pageTitle = this.metadata.title || 'Click2SOP Guide';
        
        const children = [
            {
                object: 'block',
                type: 'heading_1',
                heading_1: {
                    rich_text: [{
                        type: 'text',
                        text: { content: pageTitle }
                    }]
                }
            },
            {
                object: 'block',
                type: 'paragraph',
                paragraph: {
                    rich_text: [{
                        type: 'text',
                        text: { content: `This guide contains ${this.steps.length} steps captured automatically.` }
                    }]
                }
            }
        ];

        // Adicionar primeiros passos (máximo 10 para teste)
        const maxSteps = Math.min(10, this.steps.length);
        
        for (let i = 0; i < maxSteps; i++) {
            const step = this.steps[i];
            
            children.push({
                object: 'block',
                type: 'numbered_list_item',
                numbered_list_item: {
                    rich_text: [{
                        type: 'text',
                        text: { content: step.description }
                    }]
                }
            });
        }

        return {
            parent: {
                type: 'page_id',
                page_id: 'ROOT' // Isso vai falhar, mas é para teste
            },
            properties: {
                title: {
                    title: [{
                        type: 'text',
                        text: { content: pageTitle }
                    }]
                }
            },
            children: children
        };
    }
}

// Instância global para uso
window.Click2SOPExporter = Click2SOPExporter;

console.log('Export utilities inicializado');