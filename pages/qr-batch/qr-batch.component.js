class QrBatchComponent {
    constructor() {
        this.qrCodes = [];
        this.generatedGuids = [];
    }

    init() {
        this.setupEventListeners();
    }

    setupEventListeners() {
        const backBtn = document.getElementById('back-btn');
        const generateBtn = document.getElementById('generate-btn');
        const downloadBtn = document.getElementById('download-pdf-btn');

        if (backBtn) {
            backBtn.addEventListener('click', () => {
                window.location.href = '/pages/login/login.component.html';
            });
        }

        if (generateBtn) {
            generateBtn.addEventListener('click', () => this.generateQrCodes());
        }

        if (downloadBtn) {
            downloadBtn.addEventListener('click', () => this.downloadPdf());
        }
    }

    generateGuid() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            const r = Math.random() * 16 | 0;
            const v = c == 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }

    async generateQrCodes() {
        const loadingIndicator = document.getElementById('loading-indicator');
        const qrGrid = document.getElementById('qr-grid');
        const generateBtn = document.getElementById('generate-btn');
        const downloadBtn = document.getElementById('download-pdf-btn');

        try {
            // Show loading
            loadingIndicator.style.display = 'block';
            qrGrid.style.display = 'none';
            generateBtn.disabled = true;
            downloadBtn.disabled = true;

            // Clear previous data
            this.qrCodes = [];
            this.generatedGuids = [];
            qrGrid.innerHTML = '';

            // Generate 8 GUIDs
            for (let i = 1; i <= 8; i++) {
                const guid = this.generateGuid();
                this.generatedGuids.push(guid);
            }

            // Send GUIDs to API to create batch QR codes
            const apiResponse = await window.ApiService.createBatchQrCodes(this.generatedGuids);
            
            if (!apiResponse.quantidade || apiResponse.quantidade !== this.generatedGuids.length) {
                throw new Error('Erro ao criar QR codes no servidor - quantidade não confere');
            }

            // Generate QR codes for display
            for (let i = 0; i < this.generatedGuids.length; i++) {
                const guid = this.generatedGuids[i];
                
                // Create QR code
                const qr = qrcode(0, 'M');
                qr.addData(guid);
                qr.make();
                
                // Create card element
                const cardElement = this.createQrCard(i + 1, guid, qr);
                qrGrid.appendChild(cardElement);
                
                // Store for PDF generation
                this.qrCodes.push({
                    number: i + 1,
                    guid: guid,
                    qrDataUrl: qr.createDataURL(8, 0) // Higher resolution for PDF
                });

                // Small delay to show progress
                await new Promise(resolve => setTimeout(resolve, 100));
            }

            // Show results
            loadingIndicator.style.display = 'none';
            qrGrid.style.display = 'grid';
            downloadBtn.disabled = false;
            
            this.showMessage('8 QR Codes gerados e registrados com sucesso!', 'success');

        } catch (error) {
            console.error('Error generating QR codes:', error);
            this.showMessage(error.message || 'Erro ao gerar QR Codes. Tente novamente.', 'error');
            loadingIndicator.style.display = 'none';
        } finally {
            generateBtn.disabled = false;
        }
    }

    createQrCard(number, guid, qr) {
        const card = document.createElement('div');
        card.className = 'qr-card';
        
        card.innerHTML = `
            <div class="card-number">${number}</div>
            <div class="qr-code">
                ${qr.createImgTag(6, 0)}
            </div>
            <div class="card-info">
                <div class="card-title">Cartão Quermesse #${number}</div>
                <div class="card-guid">${guid}</div>
            </div>
        `;

        return card;
    }

    async downloadPdf() {
        if (this.qrCodes.length === 0) {
            this.showMessage('Nenhum QR Code para download. Gere os códigos primeiro.', 'warning');
            return;
        }

        try {
            const downloadBtn = document.getElementById('download-pdf-btn');
            downloadBtn.disabled = true;
            downloadBtn.textContent = '📄 Gerando PDF...';

            // Create PDF
            const { jsPDF } = window.jspdf;
            const pdf = new jsPDF('p', 'mm', 'a4');
            
            // A4 dimensions: 210mm x 297mm
            const pageWidth = 210;
            const pageHeight = 297;
            const margin = 20;
            const cardWidth = (pageWidth - margin * 3) / 2; // 2 columns
            const cardHeight = (pageHeight - margin * 3) / 4; // 4 rows
            
            // Add title
            pdf.setFontSize(16);
            pdf.setFont(undefined, 'bold');
            pdf.text('QR Codes - Cartões Quermesse', pageWidth / 2, 15, { align: 'center' });
            
            // Add generation date
            pdf.setFontSize(10);
            pdf.setFont(undefined, 'normal');
            const date = new Date().toLocaleDateString('pt-BR');
            pdf.text(`Gerado em: ${date}`, pageWidth / 2, 22, { align: 'center' });

            // Add QR codes (2x4 grid)
            for (let i = 0; i < this.qrCodes.length; i++) {
                const qrData = this.qrCodes[i];
                const row = Math.floor(i / 2);
                const col = i % 2;
                
                const x = margin + col * (cardWidth + margin);
                const y = margin + 15 + row * (cardHeight + margin);
                
                // Draw card border
                pdf.setDrawColor(200, 200, 200);
                pdf.setLineWidth(0.5);
                pdf.rect(x, y, cardWidth, cardHeight);
                
                // Add card number
                pdf.setFontSize(12);
                pdf.setFont(undefined, 'bold');
                pdf.text(`#${qrData.number}`, x + cardWidth - 10, y + 8, { align: 'right' });
                
                // Add QR code image
                const qrSize = 40;
                const qrX = x + (cardWidth - qrSize) / 2;
                const qrY = y + 15;
                
                try {
                    pdf.addImage(qrData.qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);
                } catch (imgError) {
                    console.warn('Could not add QR image to PDF:', imgError);
                    // Draw placeholder rectangle
                    pdf.rect(qrX, qrY, qrSize, qrSize);
                    pdf.text('QR Code', qrX + qrSize/2, qrY + qrSize/2, { align: 'center' });
                }
                
                // Add title
                pdf.setFontSize(10);
                pdf.setFont(undefined, 'bold');
                pdf.text(`Cartão Quermesse #${qrData.number}`, x + cardWidth/2, qrY + qrSize + 8, { align: 'center' });
                
                // Add GUID (split into multiple lines if needed)
                pdf.setFontSize(8);
                pdf.setFont(undefined, 'normal');
                const guidLines = this.splitTextToFit(qrData.guid, cardWidth - 10, pdf);
                let guidY = qrY + qrSize + 15;
                guidLines.forEach(line => {
                    pdf.text(line, x + cardWidth/2, guidY, { align: 'center' });
                    guidY += 4;
                });
            }

            // Save PDF
            const filename = `qr-codes-quermesse-${new Date().toISOString().split('T')[0]}.pdf`;
            pdf.save(filename);
            
            this.showMessage('PDF baixado com sucesso!', 'success');

        } catch (error) {
            console.error('Error generating PDF:', error);
            this.showMessage('Erro ao gerar PDF. Tente novamente.', 'error');
        } finally {
            const downloadBtn = document.getElementById('download-pdf-btn');
            downloadBtn.disabled = false;
            downloadBtn.textContent = '📄 Download PDF';
        }
    }

    splitTextToFit(text, maxWidth, pdf) {
        const words = text.split('-');
        const lines = [];
        let currentLine = '';
        
        for (let i = 0; i < words.length; i++) {
            const word = words[i] + (i < words.length - 1 ? '-' : '');
            const testLine = currentLine + word;
            const textWidth = pdf.getTextWidth(testLine);
            
            if (textWidth > maxWidth && currentLine !== '') {
                lines.push(currentLine.trim());
                currentLine = word;
            } else {
                currentLine = testLine;
            }
        }
        
        if (currentLine.trim() !== '') {
            lines.push(currentLine.trim());
        }
        
        return lines;
    }

    showMessage(text, type = 'info') {
        const messageDiv = document.createElement('div');
        messageDiv.className = `feedback-message ${type}`;
        messageDiv.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : type === 'warning' ? '#f59e0b' : '#3b82f6'};
            color: white;
            padding: 12px 20px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            z-index: 1000;
            font-weight: 500;
            max-width: 300px;
            word-wrap: break-word;
        `;
        
        messageDiv.innerHTML = `
            <span style="margin-right: 8px;">${this.getMessageIcon(type)}</span>
            <span>${text}</span>
        `;
        
        document.body.appendChild(messageDiv);
        setTimeout(() => messageDiv.remove(), 4000);
    }

    getMessageIcon(type) {
        const icons = {
            'success': '✅',
            'error': '❌',
            'info': 'ℹ️',
            'warning': '⚠️'
        };
        return icons[type] || 'ℹ️';
    }
}

// Initialize component
document.addEventListener('DOMContentLoaded', () => {
    const qrBatchComponent = new QrBatchComponent();
    qrBatchComponent.init();
});
