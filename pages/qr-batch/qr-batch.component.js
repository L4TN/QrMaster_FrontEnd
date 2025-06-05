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
            
            // Responsive margins and sizing
            const isMobile = window.innerWidth <= 768;
            const margin = isMobile ? 8 : 12;
            const cardWidth = (pageWidth - margin * 3) / 2; // 2 columns
            const cardHeight = isMobile ? 60 : 55; // Slightly taller on mobile for better text fit
            const qrSize = isMobile ? 30 : 35; // Smaller QR on mobile
            
            // Add title
            pdf.setFontSize(isMobile ? 14 : 16);
            pdf.setFont(undefined, 'bold');
            pdf.text('QR Codes - Cartões Quermesse', pageWidth / 2, 15, { align: 'center' });
            
            // Add generation date
            pdf.setFontSize(isMobile ? 8 : 10);
            pdf.setFont(undefined, 'normal');
            const date = new Date().toLocaleDateString('pt-BR');
            pdf.text(`Gerado em: ${date}`, pageWidth / 2, 22, { align: 'center' });

            // Calculate starting Y position to ensure all cards fit
            const totalHeight = 4 * (cardHeight + 3); // 4 rows
            const startY = Math.max(30, (pageHeight - totalHeight - 30) / 2 + 30);

            // Add QR codes (2x4 grid)
            for (let i = 0; i < this.qrCodes.length; i++) {
                const qrData = this.qrCodes[i];
                const row = Math.floor(i / 2);
                const col = i % 2;
                
                const x = margin + col * (cardWidth + margin);
                const y = startY + row * (cardHeight + 3);
                
                // Ensure we don't exceed page boundaries
                if (y + cardHeight > pageHeight - margin) {
                    console.warn(`Card ${i + 1} would exceed page boundaries, adjusting...`);
                    break;
                }
                
                // Draw card border
                pdf.setDrawColor(200, 200, 200);
                pdf.setLineWidth(0.5);
                pdf.rect(x, y, cardWidth, cardHeight);
                
                // Add card number
                pdf.setFontSize(isMobile ? 10 : 12);
                pdf.setFont(undefined, 'bold');
                pdf.text(`#${qrData.number}`, x + cardWidth - 8, y + 6, { align: 'right' });
                
                // Add QR code image - centered horizontally
                const qrX = x + (cardWidth - qrSize) / 2;
                const qrY = y + 8;
                
                try {
                    pdf.addImage(qrData.qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);
                } catch (imgError) {
                    console.warn('Could not add QR image to PDF:', imgError);
                    // Draw placeholder rectangle
                    pdf.rect(qrX, qrY, qrSize, qrSize);
                    pdf.setFontSize(6);
                    pdf.text('QR Code', qrX + qrSize/2, qrY + qrSize/2, { align: 'center' });
                }
                
                // Add title
                pdf.setFontSize(isMobile ? 7 : 8);
                pdf.setFont(undefined, 'bold');
                const titleY = qrY + qrSize + 4;
                pdf.text(`Cartão Quermesse #${qrData.number}`, x + cardWidth/2, titleY, { align: 'center' });
                
                // Add GUID (split into multiple lines if needed)
                pdf.setFontSize(isMobile ? 5 : 6);
                pdf.setFont(undefined, 'normal');
                const availableWidth = cardWidth - 4; // Leave some padding
                const guidLines = this.splitTextToFit(qrData.guid, availableWidth, pdf);
                let guidY = titleY + 3;
                
                guidLines.forEach((line, lineIndex) => {
                    // Ensure we don't exceed card boundaries
                    if (guidY + 2 <= y + cardHeight - 2) {
                        pdf.text(line, x + cardWidth/2, guidY, { align: 'center' });
                        guidY += 2.2;
                    }
                });
            }

            // Save PDF with mobile-friendly options
            const filename = `qr-codes-quermesse-${new Date().toISOString().split('T')[0]}.pdf`;
            
            if (isMobile) {
                // On mobile, try to open in new tab first, then fallback to download
                try {
                    const pdfBlob = pdf.output('blob');
                    const url = URL.createObjectURL(pdfBlob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = filename;
                    link.target = '_blank';
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    URL.revokeObjectURL(url);
                } catch (mobileError) {
                    console.warn('Mobile download fallback:', mobileError);
                    pdf.save(filename);
                }
            } else {
                pdf.save(filename);
            }
            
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
        // For GUIDs, split more intelligently
        const guidParts = text.split('-');
        const lines = [];
        let currentLine = '';
        
        for (let i = 0; i < guidParts.length; i++) {
            const part = guidParts[i];
            const separator = i < guidParts.length - 1 ? '-' : '';
            const testLine = currentLine + part + separator;
            const textWidth = pdf.getTextWidth(testLine);
            
            if (textWidth > maxWidth && currentLine !== '') {
                // Remove trailing dash if present
                lines.push(currentLine.replace(/-$/, ''));
                currentLine = part + separator;
            } else {
                currentLine = testLine;
            }
        }
        
        if (currentLine.trim() !== '') {
            // Remove trailing dash if present
            lines.push(currentLine.replace(/-$/, ''));
        }
        
        // If we still have lines that are too long, split them character by character
        const finalLines = [];
        lines.forEach(line => {
            if (pdf.getTextWidth(line) <= maxWidth) {
                finalLines.push(line);
            } else {
                // Split long lines character by character
                let tempLine = '';
                for (let char of line) {
                    const testChar = tempLine + char;
                    if (pdf.getTextWidth(testChar) > maxWidth && tempLine !== '') {
                        finalLines.push(tempLine);
                        tempLine = char;
                    } else {
                        tempLine = testChar;
                    }
                }
                if (tempLine !== '') {
                    finalLines.push(tempLine);
                }
            }
        });
        
        return finalLines;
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
