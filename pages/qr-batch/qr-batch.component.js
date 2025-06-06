class QrBatchComponent {
    constructor() {
        this.qrCodes = [];
        this.generatedGuids = [];
    }

    init() {
        this.setupEventListeners();
        this.updateQRSizeDisplay();
        this.updateStatusDisplay();
        this.checkAdminAccess();
    }

    checkAdminAccess() {
        const user = window.SessionService.getUser();
        const userRole = window.SessionService.getUserRoleADM();
        
        if (!user || userRole !== window.CONFIG.ROLES.ADMIN) {
            // Redirect to login if not admin
            window.location.href = '/pages/login/login.component.html';
            return;
        }
    }


    setupEventListeners() {
        const backBtn = document.getElementById('back-btn');
        const generateBtn = document.getElementById('generate-btn');
        const downloadBtn = document.getElementById('download-pdf-btn');
        const previewBtn = document.getElementById('preview-btn');
        const qrSizeSlider = document.getElementById('qrSize');
        const positionMode = document.getElementById('positionMode');
        const fillMode = document.getElementById('fillMode');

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

        if (previewBtn) {
            previewBtn.addEventListener('click', () => this.previewPositioning());
        }

        if (qrSizeSlider) {
            qrSizeSlider.addEventListener('input', () => this.updateQRSizeDisplay());
        }

        if (positionMode) {
            positionMode.addEventListener('change', () => this.togglePositionMode());
        }

        if (fillMode) {
            fillMode.addEventListener('change', () => this.updateStatusDisplay());
        }
    }

    updateQRSizeDisplay() {
        const size = document.getElementById('qrSize').value;
        document.getElementById('qrSizeValue').textContent = size + 'px';
    }

    updateStatusDisplay() {
        const fillMode = document.getElementById('fillMode').value;
        const positionMode = document.getElementById('positionMode').value;
        const statusElement = document.getElementById('positionStatus');
        
        if (positionMode === 'manual') {
            statusElement.textContent = 'Posicionamento Manual';
        } else if (fillMode === 'fill') {
            statusElement.textContent = 'Preenchimento Completo';
        } else {
            statusElement.textContent = 'Ajuste por Tamanho';
        }
    }

    togglePositionMode() {
        const mode = document.getElementById('positionMode').value;
        const manualControls = document.getElementById('manualControls');
        manualControls.style.display = mode === 'manual' ? 'block' : 'none';
        this.updateStatusDisplay();
    }

    async previewPositioning() {
        try {
            // Generate a sample GUID for preview
            const sampleGuid = this.generateGuid();
            
            // Create QR code
            const qr = qrcode(0, 'M');
            qr.addData(sampleGuid);
            qr.make();
            
            // Generate preview card
            const previewCanvas = await this.generateCardWithQR(sampleGuid, qr);
            
            // Show preview in a modal
            this.showPreviewModal(previewCanvas);
            
        } catch (error) {
            console.error('Error generating preview:', error);
            this.showMessage('Erro ao gerar prévia. Tente novamente.', 'error');
        }
    }

    showPreviewModal(canvas) {
        // Create modal
        const modal = document.createElement('div');
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.8);
            display: flex;
            justify-content: center;
            align-items: center;
            z-index: 1000;
        `;

        const modalContent = document.createElement('div');
        modalContent.style.cssText = `
            background: white;
            padding: 20px;
            border-radius: 12px;
            max-width: 90%;
            max-height: 90%;
            text-align: center;
        `;

        const title = document.createElement('h3');
        title.textContent = 'Prévia do Posicionamento';
        title.style.marginBottom = '15px';

        const previewCanvas = document.createElement('canvas');
        previewCanvas.width = canvas.width;
        previewCanvas.height = canvas.height;
        previewCanvas.style.cssText = `
            max-width: 100%;
            height: auto;
            border: 2px solid #e2e8f0;
            border-radius: 8px;
        `;

        const ctx = previewCanvas.getContext('2d');
        ctx.drawImage(canvas, 0, 0);

        const closeBtn = document.createElement('button');
        closeBtn.textContent = 'Fechar';
        closeBtn.style.cssText = `
            background: #64748b;
            color: white;
            border: none;
            padding: 10px 20px;
            border-radius: 6px;
            margin-top: 15px;
            cursor: pointer;
        `;

        closeBtn.addEventListener('click', () => modal.remove());
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });

        modalContent.appendChild(title);
        modalContent.appendChild(previewCanvas);
        modalContent.appendChild(closeBtn);
        modal.appendChild(modalContent);
        document.body.appendChild(modal);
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

            // Register with API - this is required, not optional
            let apiRegistered = false;
            try {
                console.log('Sending GUIDs to API:', this.generatedGuids);
                const apiResponse = await window.ApiService.createBatchQrCodes(this.generatedGuids);
                console.log('API Response:', apiResponse);
                
                if (apiResponse && apiResponse.quantidade === this.generatedGuids.length) {
                    apiRegistered = true;
                    console.log('QR codes registered with API successfully');
                } else {
                    throw new Error('API response invalid or quantity mismatch');
                }
            } catch (apiError) {
                console.error('API registration failed:', apiError);
                throw new Error(`Failed to register QR codes with API: ${apiError.message}`);
            }

            // Generate QR codes for display
            for (let i = 0; i < this.generatedGuids.length; i++) {
                const guid = this.generatedGuids[i];
                
                // Create QR code
                const qr = qrcode(0, 'M');
                qr.addData(guid);
                qr.make();
                
                // Create card element with positioned QR code
                const cardElement = await this.createQrCard(i + 1, guid, qr);
                qrGrid.appendChild(cardElement);
                
                // Generate the final card image for PDF
                const cardCanvas = await this.generateCardWithQR(guid, qr);
                
                // Store for PDF generation - use a safe method to get image data
                let cardImageDataUrl;
                try {
                    cardImageDataUrl = cardCanvas.toDataURL('image/png', 1.0);
                } catch (error) {
                    console.warn('Canvas tainted, using fallback method:', error);
                    // Create a new clean canvas and copy the content
                    const cleanCanvas = document.createElement('canvas');
                    cleanCanvas.width = cardCanvas.width;
                    cleanCanvas.height = cardCanvas.height;
                    const cleanCtx = cleanCanvas.getContext('2d');
                    
                    // Recreate the card without external images
                    const fallbackCard = this.createFallbackCard(guid);
                    cleanCtx.drawImage(fallbackCard, 0, 0);
                    
                    // Generate QR and add it
                    const qrDataURL = await this.generateQRCode(guid, 420);
                    const qrImg = await this.loadImage(qrDataURL);
                    this.drawQRCodeAtPosition(cleanCtx, qrImg, cleanCanvas.width, cleanCanvas.height);
                    
                    cardImageDataUrl = cleanCanvas.toDataURL('image/png', 1.0);
                }
                
                this.qrCodes.push({
                    number: i + 1,
                    guid: guid,
                    cardImageDataUrl: cardImageDataUrl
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

    async createQrCard(number, guid, qr) {
        const card = document.createElement('div');
        card.className = 'qr-card physical-card';
        
        // Create canvas to generate the card with QR code positioned correctly
        const cardCanvas = await this.generateCardWithQR(guid, qr);
        
        card.innerHTML = `
            <div class="card-preview">
                <canvas class="card-canvas" width="${cardCanvas.width}" height="${cardCanvas.height}"></canvas>
                <div class="card-number-badge">#${number}</div>
            </div>
            <div class="card-info">
                <div class="card-title">Cartão Festa Junina #${number}</div>
                <div class="card-guid">${guid}</div>
            </div>
        `;

        // Copy the generated canvas to the display canvas
        const displayCanvas = card.querySelector('.card-canvas');
        const displayCtx = displayCanvas.getContext('2d');
        displayCtx.drawImage(cardCanvas, 0, 0);

        return card;
    }

    async generateCardWithQR(guid, qr) {
        try {
            // Load the card template image
            const cardImage = await this.loadCardImage();
            
            // Create canvas for the card
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            
            // Set canvas size to match the card dimensions (but larger for display)
            canvas.width = cardImage.width || 1200; // Larger for better display quality
            canvas.height = cardImage.height || 757; // Proportional to credit card size
            
            // Draw the card background
            ctx.drawImage(cardImage, 0, 0, canvas.width, canvas.height);
            
            // Generate QR code image
            const qrSize = 420; // Base size for QR generation
            const qrDataURL = await this.generateQRCode(guid, qrSize);
            const qrImg = await this.loadImage(qrDataURL);
            
            // Position QR code using the same logic as your example
            this.drawQRCodeAtPosition(ctx, qrImg, canvas.width, canvas.height);
            
            return canvas;
        } catch (error) {
            console.error('Error generating card with QR:', error);
            // Create a fallback canvas with basic design
            return this.createFallbackCard(guid);
        }
    }

    createFallbackCard(guid) {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        // Larger card dimensions for display (better quality)
        canvas.width = 1200; // Larger for better display
        canvas.height = 757; // Proportional to credit card
        
        // Draw background
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Draw border
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 4;
        ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
        
        // Add title
        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 36px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('Festa Junina', canvas.width / 2, 80);
        
        // Add GUID
        ctx.font = '20px monospace';
        ctx.fillStyle = '#64748b';
        const guidLines = this.wrapText(ctx, guid, canvas.width - 40);
        guidLines.forEach((line, index) => {
            ctx.fillText(line, canvas.width / 2, 150 + (index * 25));
        });
        
        return canvas;
    }

    wrapText(ctx, text, maxWidth) {
        const words = text.split('-');
        const lines = [];
        let currentLine = '';
        
        for (let word of words) {
            const testLine = currentLine + (currentLine ? '-' : '') + word;
            const metrics = ctx.measureText(testLine);
            
            if (metrics.width > maxWidth && currentLine !== '') {
                lines.push(currentLine);
                currentLine = word;
            } else {
                currentLine = testLine;
            }
        }
        
        if (currentLine) {
            lines.push(currentLine);
        }
        
        return lines;
    }

    async generateQRCode(text, size) {
        try {
            // Try using qrcode library if available
            if (typeof QRCode !== 'undefined') {
                const canvas = document.createElement('canvas');
                await QRCode.toCanvas(canvas, text, {
                    width: size,
                    height: size,
                    margin: 1,
                    color: {
                        dark: '#000000',
                        light: '#FFFFFF'
                    }
                });
                return canvas.toDataURL();
            }
        } catch (error) {
            console.log('Using fallback QR generation method');
        }
        
        // Fallback to qrcode-generator library
        try {
            const qr = qrcode(0, 'M');
            qr.addData(text);
            qr.make();
            return qr.createDataURL(8, 0);
        } catch (fallbackError) {
            console.error('QR generation failed:', fallbackError);
            throw new Error('Failed to generate QR code');
        }
    }

    drawQRCodeAtPosition(ctx, qrImg, imageWidth, imageHeight) {
        const positionMode = document.getElementById('positionMode').value;
        const fillMode = document.getElementById('fillMode').value;
        const qrSize = parseInt(document.getElementById('qrSize').value);
        
        let x, y, finalSize;
        
        if (positionMode === 'manual') {
            // Manual positioning
            const xPercent = parseFloat(document.getElementById('qrX').value) / 100;
            const yPercent = parseFloat(document.getElementById('qrY').value) / 100;
            x = Math.floor(imageWidth * xPercent);
            y = Math.floor(imageHeight * yPercent);
            finalSize = qrSize;
        } else {
            // Automatic positioning in the designated square area
            const quadradoX = Math.floor(imageWidth * 0.085);  // 8.5% from left
            const quadradoY = Math.floor(imageHeight * 0.165); // 16.5% from top
            const quadradoWidth = Math.floor(imageWidth * 0.40);  // 40% of width
            const quadradoHeight = Math.floor(imageHeight * 0.45); // 45% of height
            
            if (fillMode === 'fill') {
                // Fill the square completely (ignore size slider)
                finalSize = Math.min(quadradoWidth, quadradoHeight);
                x = quadradoX + Math.floor((quadradoWidth - finalSize) / 2);
                y = quadradoY + Math.floor((quadradoHeight - finalSize) / 2);
            } else {
                // Use size slider, but limit to available space
                const maxSize = Math.min(quadradoWidth, quadradoHeight);
                finalSize = Math.min(qrSize, maxSize);
                x = quadradoX + Math.floor((quadradoWidth - finalSize) / 2);
                y = quadradoY + Math.floor((quadradoHeight - finalSize) / 2);
            }
        }
        
        // Ensure QR code doesn't go outside image bounds
        x = Math.max(0, Math.min(x, imageWidth - finalSize));
        y = Math.max(0, Math.min(y, imageHeight - finalSize));
        
        // Draw background (only in auto mode)
        if (positionMode === 'auto') {
            const quadradoX = Math.floor(imageWidth * 0.085);
            const quadradoY = Math.floor(imageHeight * 0.165);
            const quadradoWidth = Math.floor(imageWidth * 0.40);
            const quadradoHeight = Math.floor(imageHeight * 0.45);
            
            // Fill entire square with white background
            ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
            ctx.fillRect(quadradoX, quadradoY, quadradoWidth, quadradoHeight);
            
            // Add subtle border around the square
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.15)';
            ctx.lineWidth = 1;
            ctx.strokeRect(quadradoX, quadradoY, quadradoWidth, quadradoHeight);
        } else {
            // Manual mode: small border around QR only
            ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
            ctx.fillRect(x - 2, y - 2, finalSize + 4, finalSize + 4);
            
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x - 2, y - 2, finalSize + 4, finalSize + 4);
        }
        
        // Draw QR Code
        ctx.drawImage(qrImg, x, y, finalSize, finalSize);
        
        console.log(`QR Code positioned at: x=${x}, y=${y}, size=${finalSize}`);
        console.log(`Percentages: x=${(x/imageWidth*100).toFixed(1)}%, y=${(y/imageHeight*100).toFixed(1)}%`);
    }

    async loadImage(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = src;
        });
    }

    async loadCardImage() {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = (error) => {
                console.error('Failed to load card template image:', error);
                // Fallback to generated card if real image fails
                resolve(this.createFallbackCardImage());
            };
            // Convert the actual image to base64 to avoid CORS issues
            img.src = 'cartao-fisico-impressao.jpg'; // Path to your card template image
        });
    }

    createFallbackCardImage() {
        // Create a fallback image element from canvas
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        // Set canvas to larger display dimensions
        canvas.width = 1200; // Larger for display
        canvas.height = 757; // Proportional
        
        // Create the fallback design
        const imageData = this.getCardImageDataUrl();
        const img = new Image();
        img.src = imageData;
        
        // Return the canvas as an image-like object
        const fallbackImg = new Image();
        fallbackImg.src = imageData;
        return fallbackImg;
    }

    getCardImageDataUrl() {
        // This is a base64 encoded version of the card template
        // In a real application, you would convert your image to base64
        // For now, we'll use a fallback that creates a similar design
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        // Set canvas to display dimensions
        canvas.width = 1200; // Larger for display
        canvas.height = 757; // Proportional
        
        // Create gradient background similar to the original
        const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        gradient.addColorStop(0, '#FFB347'); // Orange
        gradient.addColorStop(0.5, '#4A90E2'); // Blue
        gradient.addColorStop(1, '#FFB347'); // Orange
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Add decorative elements
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        for (let i = 0; i < 20; i++) {
            const x = Math.random() * canvas.width;
            const y = Math.random() * canvas.height;
            const size = Math.random() * 30 + 10;
            ctx.fillRect(x, y, size, size);
        }
        
        // Add title
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 48px Arial';
        ctx.textAlign = 'left';
        ctx.fillText('FESTA', 50, 80);
        ctx.fillText('JUNINA', 50, 130);
        
        // Add year
        ctx.font = 'bold 72px Arial';
        ctx.textAlign = 'right';
        ctx.fillText('2025', canvas.width - 50, canvas.height - 50);
        
        // Add QR code placeholder area (light background)
        const qrAreaX = Math.floor(canvas.width * 0.085);
        const qrAreaY = Math.floor(canvas.height * 0.165);
        const qrAreaWidth = Math.floor(canvas.width * 0.40);
        const qrAreaHeight = Math.floor(canvas.height * 0.45);
        
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.fillRect(qrAreaX, qrAreaY, qrAreaWidth, qrAreaHeight);
        
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
        ctx.lineWidth = 2;
        ctx.strokeRect(qrAreaX, qrAreaY, qrAreaWidth, qrAreaHeight);
        
        // Add validity text
        ctx.fillStyle = '#000000';
        ctx.font = 'bold 24px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('VÁLIDO ATÉ: 29/06/2025', canvas.width / 2, canvas.height - 80);
        
        // Add bottom text
        ctx.font = '18px Arial';
        ctx.fillText('EM CASO DE PERDA SERÁ NECESSÁRIO ADQUIRIR UM NOVO CARTÃO', canvas.width / 2, canvas.height - 30);
        
        return canvas.toDataURL('image/png');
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
            
            // Card dimensions (back to 2 per row)
            const cardWidth = 85.6; // mm (standard credit card width)
            const cardHeight = 53.98; // mm (standard credit card height)
            const margin = 10;
            
            // Calculate positions for 2x4 grid
            const cardsPerRow = 2;
            const cardsPerCol = 4;
            const totalCardsPerPage = cardsPerRow * cardsPerCol;
            
            const startX = (pageWidth - (cardsPerRow * cardWidth + (cardsPerRow - 1) * margin)) / 2;
            const startY = (pageHeight - (cardsPerCol * cardHeight + (cardsPerCol - 1) * margin)) / 2;

            // Add title
            pdf.setFontSize(16);
            pdf.setFont(undefined, 'bold');
            pdf.text('Cartões Festa Junina com QR Codes', pageWidth / 2, 15, { align: 'center' });
            
            // Add generation date
            pdf.setFontSize(10);
            pdf.setFont(undefined, 'normal');
            const date = new Date().toLocaleDateString('pt-BR');
            pdf.text(`Gerado em: ${date}`, pageWidth / 2, 22, { align: 'center' });

            // Process cards in batches per page
            for (let pageIndex = 0; pageIndex < Math.ceil(this.qrCodes.length / totalCardsPerPage); pageIndex++) {
                if (pageIndex > 0) {
                    pdf.addPage();
                }
                
                const startCardIndex = pageIndex * totalCardsPerPage;
                const endCardIndex = Math.min(startCardIndex + totalCardsPerPage, this.qrCodes.length);
                
                for (let i = startCardIndex; i < endCardIndex; i++) {
                    const cardData = this.qrCodes[i];
                    const cardIndex = i - startCardIndex;
                    const row = Math.floor(cardIndex / cardsPerRow);
                    const col = cardIndex % cardsPerRow;
                    
                    const x = startX + col * (cardWidth + margin);
                    const y = startY + row * (cardHeight + margin);
                    
                    // Add the complete card image with positioned QR code
                    try {
                        pdf.addImage(cardData.cardImageDataUrl, 'PNG', x, y, cardWidth, cardHeight);
                    } catch (imgError) {
                        console.warn('Could not add card image:', imgError);
                        // Draw fallback rectangle
                        pdf.setFillColor(240, 240, 240);
                        pdf.rect(x, y, cardWidth, cardHeight, 'F');
                        pdf.setDrawColor(0, 0, 0);
                        pdf.rect(x, y, cardWidth, cardHeight);
                        
                        // Add card number as fallback
                        pdf.setFontSize(12);
                        pdf.setFont(undefined, 'bold');
                        pdf.text(`Cartão #${cardData.number}`, x + cardWidth/2, y + cardHeight/2, { align: 'center' });
                        
                        // Add GUID as fallback
                        pdf.setFontSize(8);
                        pdf.setFont(undefined, 'normal');
                        const guidLines = this.splitTextToFit(cardData.guid, cardWidth - 10, pdf);
                        guidLines.forEach((line, lineIndex) => {
                            pdf.text(line, x + cardWidth/2, y + cardHeight/2 + 10 + (lineIndex * 5), { align: 'center' });
                        });
                    }
                }
            }

            // Save PDF
            const filename = `cartoes-festa-junina-${new Date().toISOString().split('T')[0]}.pdf`;
            pdf.save(filename);
            
            this.showMessage('PDF com cartões físicos gerado com sucesso!', 'success');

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
        setTimeout(() => {
            if (messageDiv.parentNode) {
                messageDiv.remove();
            }
        }, 4000);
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
