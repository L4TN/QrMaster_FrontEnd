class QrBatchComponent {
    constructor() {
        this.qrCodes = [];
        this.generatedGuids = [];
        this.currentPage = 1;
        this.itemsPerPage = 8;
        this.totalPages = 1;
    }

    init() {
        this.setupEventListeners();
        this.updateQRSizeDisplay();
        this.updateStatusDisplay();
        this.updateGenerateButtonText();
        this.validateAndUpdateInputs(); // Initial validation
        this.checkAdminAccess();
    }

    updateGenerateButtonText() {
        const quantity = parseInt(document.getElementById('qr-quantity').value) || 8;
        const perPage = parseInt(document.getElementById('qr-per-page').value) || 20;
        const generateBtn = document.getElementById('generate-btn');
        if (generateBtn) {
            generateBtn.textContent = `🎫 Gerar ${quantity} QR Codes (${perPage}/página)`;
        }
    }

    validateAndUpdateInputs() {
        const quantityInput = document.getElementById('qr-quantity');
        const perPageInput = document.getElementById('qr-per-page');
        const generateBtn = document.getElementById('generate-btn');
        
        const quantity = parseInt(quantityInput.value) || 0;
        const perPage = parseInt(perPageInput.value) || 0;
        
        // Check if values are valid
        const isQuantityValid = quantity >= 1 && quantity <= 500;
        const isPerPageValid = perPage >= 1 && perPage <= 50;
        const isValid = isQuantityValid && isPerPageValid;
        
        // Update input styles
        quantityInput.style.borderColor = isQuantityValid ? '' : '#ef4444';
        perPageInput.style.borderColor = isPerPageValid ? '' : '#ef4444';
        
        // Enable/disable generate button
        if (generateBtn) {
            generateBtn.disabled = !isValid;
            generateBtn.style.opacity = isValid ? '1' : '0.5';
            generateBtn.style.cursor = isValid ? 'pointer' : 'not-allowed';
        }
        
        // Update button text
        this.updateGenerateButtonText();
        
        // Show validation messages
        this.showValidationMessages(isQuantityValid, isPerPageValid);
    }

    enforceInputLimits() {
        const quantityInput = document.getElementById('qr-quantity');
        const perPageInput = document.getElementById('qr-per-page');
        
        // Enforce limits on quantity
        let quantity = parseInt(quantityInput.value) || 1;
        if (quantity < 1) quantity = 1;
        if (quantity > 500) quantity = 500;
        quantityInput.value = quantity;
        
        // Enforce limits on per page
        let perPage = parseInt(perPageInput.value) || 1;
        if (perPage < 1) perPage = 1;
        if (perPage > 50) perPage = 50;
        perPageInput.value = perPage;
        
        // Revalidate after enforcing limits
        this.validateAndUpdateInputs();
    }

    showValidationMessages(isQuantityValid, isPerPageValid) {
        // Remove existing validation messages
        const existingMessages = document.querySelectorAll('.validation-message');
        existingMessages.forEach(msg => msg.remove());
        
        if (!isQuantityValid) {
            this.showInputValidationMessage('qr-quantity', 'Quantidade deve ser entre 1 e 500');
        }
        
        if (!isPerPageValid) {
            this.showInputValidationMessage('qr-per-page', 'QRs por página deve ser entre 1 e 50');
        }
    }

    showInputValidationMessage(inputId, message) {
        const input = document.getElementById(inputId);
        if (!input) return;
        
        const messageDiv = document.createElement('div');
        messageDiv.className = 'validation-message';
        messageDiv.style.cssText = `
            color: #ef4444;
            font-size: 12px;
            margin-top: 4px;
            font-weight: 500;
        `;
        messageDiv.textContent = message;
        
        // Insert after the input's parent group
        const inputGroup = input.closest('.input-group');
        if (inputGroup) {
            inputGroup.appendChild(messageDiv);
        }
    }

    updateDisplayedCards() {
        if (this.qrCodes.length > 0) {
            this.displayCurrentPage();
        }
    }

    async goToPreviousPage() {
        if (this.currentPage > 1) {
            this.currentPage--;
            await this.displayCurrentPage();
            this.updatePaginationControls();
        }
    }

    async goToNextPage() {
        if (this.currentPage < this.totalPages) {
            this.currentPage++;
            await this.displayCurrentPage();
            this.updatePaginationControls();
        }
    }

    updatePaginationControls() {
        const prevBtn = document.getElementById('prev-page');
        const nextBtn = document.getElementById('next-page');
        const pageInfo = document.getElementById('page-info');

        if (prevBtn) prevBtn.disabled = this.currentPage <= 1;
        if (nextBtn) nextBtn.disabled = this.currentPage >= this.totalPages;
        if (pageInfo) pageInfo.textContent = `Página ${this.currentPage} de ${this.totalPages}`;
    }

    async displayCurrentPage() {
        const qrGrid = document.getElementById('qr-grid');
        qrGrid.innerHTML = '';

        const startIndex = (this.currentPage - 1) * this.itemsPerPage;
        const endIndex = Math.min(startIndex + this.itemsPerPage, this.qrCodes.length);

        for (let i = startIndex; i < endIndex; i++) {
            const qrData = this.qrCodes[i];
            const cardElement = await this.createDisplayCard(qrData);
            qrGrid.appendChild(cardElement);
        }
    }

    createDisplayCard(qrData) {
        const printMode = document.getElementById('printMode').value;
        const showGuid = document.getElementById('show-guid').checked;
        const card = document.createElement('div');
        card.className = printMode === 'qr-only' ? 'qr-card qr-only-card' : 'qr-card physical-card';
        
        const cardTitle = printMode === 'qr-only' ? `QR Code #${qrData.number}` : `Cartão Festa Junina #${qrData.number}`;
        const guidDisplay = showGuid ? `<div class="card-guid">${qrData.guid}</div>` : '';
        
        card.innerHTML = `
            <div class="card-preview">
                <canvas class="card-canvas" width="${qrData.canvas.width}" height="${qrData.canvas.height}"></canvas>
                <div class="card-number-badge">#${qrData.number}</div>
            </div>
            <div class="card-info">
                <div class="card-title">${cardTitle}</div>
                ${guidDisplay}
            </div>
        `;

        // Copy the generated canvas to the display canvas
        const displayCanvas = card.querySelector('.card-canvas');
        const displayCtx = displayCanvas.getContext('2d');
        displayCtx.drawImage(qrData.canvas, 0, 0);

        return card;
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
        const printMode = document.getElementById('printMode');
        const prevPageBtn = document.getElementById('prev-page');
        const nextPageBtn = document.getElementById('next-page');
        const quantityInput = document.getElementById('qr-quantity');

        if (backBtn) {
            backBtn.addEventListener('click', () => {
                window.location.href = '/pages/admin/admin.component.html';
            });
        }

        if (generateBtn) {
            generateBtn.addEventListener('click', () => this.generateQrCodes());
        }

        if (downloadBtn) {
            downloadBtn.addEventListener('click', () => this.downloadPdfs());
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

        if (printMode) {
            printMode.addEventListener('change', () => this.togglePrintMode());
        }

        if (prevPageBtn) {
            prevPageBtn.addEventListener('click', () => this.goToPreviousPage());
        }

        if (nextPageBtn) {
            nextPageBtn.addEventListener('click', () => this.goToNextPage());
        }

        if (quantityInput) {
            quantityInput.addEventListener('input', () => this.validateAndUpdateInputs());
            quantityInput.addEventListener('blur', () => this.enforceInputLimits());
        }

        const qrPerPageInput = document.getElementById('qr-per-page');
        if (qrPerPageInput) {
            qrPerPageInput.addEventListener('input', () => this.validateAndUpdateInputs());
            qrPerPageInput.addEventListener('blur', () => this.enforceInputLimits());
        }

        const showGuidCheckbox = document.getElementById('show-guid');
        if (showGuidCheckbox) {
            showGuidCheckbox.addEventListener('change', () => this.updateDisplayedCards());
        }
    }

    updateQRSizeDisplay() {
        const size = document.getElementById('qrSize').value;
        document.getElementById('qrSizeValue').textContent = size + 'px';
    }

    updateStatusDisplay() {
        const printMode = document.getElementById('printMode').value;
        const fillMode = document.getElementById('fillMode').value;
        const positionMode = document.getElementById('positionMode').value;
        const statusElement = document.getElementById('positionStatus');
        
        if (printMode === 'qr-only') {
            statusElement.textContent = 'Modo: Somente QR Codes';
        } else if (positionMode === 'manual') {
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

    togglePrintMode() {
        const printMode = document.getElementById('printMode').value;
        const positionControls = document.querySelector('.qr-controls:nth-child(2)');
        const manualControls = document.getElementById('manualControls');
        const previewBtn = document.getElementById('preview-btn');
        
        if (printMode === 'qr-only') {
            // Hide positioning controls for QR-only mode
            positionControls.style.display = 'none';
            manualControls.style.display = 'none';
            previewBtn.style.display = 'none';
        } else {
            // Show positioning controls for card mode
            positionControls.style.display = 'grid';
            previewBtn.style.display = 'inline-block';
            this.togglePositionMode(); // Update manual controls visibility
        }
        
        this.updateStatusDisplay();
    }

    async previewPositioning() {
        try {
            const printMode = document.getElementById('printMode').value;
            
            // Generate a sample GUID for preview
            const sampleGuid = this.generateGuid();
            
            // Create QR code
            const qr = qrcode(0, 'M');
            qr.addData(sampleGuid);
            qr.make();
            
            // Generate preview based on print mode
            let previewCanvas;
            if (printMode === 'qr-only') {
                previewCanvas = await this.generateQROnlyCanvas(sampleGuid, qr);
            } else {
                previewCanvas = await this.generateCardWithQR(sampleGuid, qr);
            }
            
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
        const paginationControls = document.getElementById('pagination-controls');
        const generateBtn = document.getElementById('generate-btn');
        const downloadBtn = document.getElementById('download-pdf-btn');
        const quantity = parseInt(document.getElementById('qr-quantity').value) || 8;

        try {
            // Show loading
            loadingIndicator.style.display = 'block';
            qrGrid.style.display = 'none';
            paginationControls.style.display = 'none';
            generateBtn.disabled = true;
            downloadBtn.disabled = true;

            // Clear previous data
            this.qrCodes = [];
            this.generatedGuids = [];
            this.currentPage = 1;
            qrGrid.innerHTML = '';

            // Generate GUIDs based on quantity
            for (let i = 1; i <= quantity; i++) {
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
                
                // Generate the final image for PDF based on print mode
                const printMode = document.getElementById('printMode').value;
                let cardCanvas;
                
                if (printMode === 'qr-only') {
                    cardCanvas = await this.generateQROnlyCanvas(guid, qr);
                } else {
                    cardCanvas = await this.generateCardWithQR(guid, qr);
                }
                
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
                    
                    if (printMode === 'qr-only') {
                        // Recreate QR-only canvas
                        const fallbackQR = await this.generateQROnlyCanvas(guid, qr);
                        cleanCtx.drawImage(fallbackQR, 0, 0);
                    } else {
                        // Recreate the card without external images
                        const fallbackCard = this.createFallbackCard(guid);
                        cleanCtx.drawImage(fallbackCard, 0, 0);
                        
                        // Generate QR and add it
                        const qrDataURL = await this.generateQRCode(guid, 420);
                        const qrImg = await this.loadImage(qrDataURL);
                        this.drawQRCodeAtPosition(cleanCtx, qrImg, cleanCanvas.width, cleanCanvas.height);
                    }
                    
                    cardImageDataUrl = cleanCanvas.toDataURL('image/png', 1.0);
                }
                
                this.qrCodes.push({
                    number: i + 1,
                    guid: guid,
                    canvas: cardCanvas,
                    cardImageDataUrl: cardImageDataUrl
                });

                // Small delay to show progress
                await new Promise(resolve => setTimeout(resolve, 50));
            }

            // Setup pagination
            this.totalPages = Math.ceil(this.qrCodes.length / this.itemsPerPage);
            this.currentPage = 1;

            // Show results
            loadingIndicator.style.display = 'none';
            qrGrid.style.display = 'grid';
            
            if (this.totalPages > 1) {
                paginationControls.style.display = 'flex';
                this.updatePaginationControls();
            }
            
            this.displayCurrentPage();
            downloadBtn.disabled = false;
            
            this.showMessage(`${quantity} QR Codes gerados e registrados com sucesso!`, 'success');

        } catch (error) {
            console.error('Error generating QR codes:', error);
            this.showMessage(error.message || 'Erro ao gerar QR Codes. Tente novamente.', 'error');
            loadingIndicator.style.display = 'none';
        } finally {
            generateBtn.disabled = false;
        }
    }

    async createQrCard(number, guid, qr) {
        const printMode = document.getElementById('printMode').value;
        const card = document.createElement('div');
        card.className = printMode === 'qr-only' ? 'qr-card qr-only-card' : 'qr-card physical-card';
        
        // Create canvas based on print mode
        let cardCanvas;
        if (printMode === 'qr-only') {
            cardCanvas = await this.generateQROnlyCanvas(guid, qr);
        } else {
            cardCanvas = await this.generateCardWithQR(guid, qr);
        }
        
        const cardTitle = printMode === 'qr-only' ? `QR Code #${number}` : `Cartão Festa Junina #${number}`;
        
        card.innerHTML = `
            <div class="card-preview">
                <canvas class="card-canvas" width="${cardCanvas.width}" height="${cardCanvas.height}"></canvas>
                <div class="card-number-badge">#${number}</div>
            </div>
            <div class="card-info">
                <div class="card-title">${cardTitle}</div>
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

    async generateQROnlyCanvas(guid, qr) {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        // Square canvas for QR-only mode
        canvas.width = 600;
        canvas.height = 600;
        
        // White background
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Generate QR code
        const qrSize = 400; // Large QR for good scanning
        const qrDataURL = await this.generateQRCode(guid, qrSize);
        const qrImg = await this.loadImage(qrDataURL);
        
        // Center the QR code
        const qrX = (canvas.width - qrSize) / 2;
        const qrY = (canvas.height - qrSize) / 2 - 30; // Slightly up to leave room for text
        
        // Draw QR code
        ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
        
        // Add GUID text below QR code (only if show-guid is checked)
        const showGuid = document.getElementById('show-guid').checked;
        if (showGuid) {
            ctx.fillStyle = '#000000';
            ctx.font = '16px monospace';
            ctx.textAlign = 'center';
            
            // Split GUID into multiple lines for better readability
            const guidParts = guid.split('-');
            const line1 = guidParts.slice(0, 2).join('-');
            const line2 = guidParts.slice(2, 4).join('-');
            const line3 = guidParts[4];
            
            ctx.fillText(line1, canvas.width / 2, qrY + qrSize + 25);
            ctx.fillText(line2, canvas.width / 2, qrY + qrSize + 45);
            ctx.fillText(line3, canvas.width / 2, qrY + qrSize + 65);
        }
        
        // Add border
        ctx.strokeStyle = '#CCCCCC';
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);
        
        return canvas;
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

    async downloadPdfs() {
        if (this.qrCodes.length === 0) {
            this.showMessage('Nenhum QR Code para download. Gere os códigos primeiro.', 'warning');
            return;
        }

        try {
            const printMode = document.getElementById('printMode').value;
            const downloadBtn = document.getElementById('download-pdf-btn');
            const qrPerPage = parseInt(document.getElementById('qr-per-page').value) || 20;
            
            downloadBtn.disabled = true;
            downloadBtn.textContent = '📄 Gerando PDFs...';

            // A4 dimensions: 210mm x 297mm
            const pageWidth = 210;
            const pageHeight = 297;
            const margin = 2; // Minimal margin for maximum space
            
            let cardWidth, cardHeight, cardsPerRow, cardsPerCol;
            
            if (printMode === 'qr-only') {
                // Calculate optimal grid based on qrPerPage
                cardsPerCol = Math.ceil(Math.sqrt(qrPerPage));
                cardsPerRow = Math.ceil(qrPerPage / cardsPerCol);
                
                // Calculate maximum size that fits
                const availableWidth = pageWidth - (margin * 2);
                const availableHeight = pageHeight - (margin * 2);
                
                cardWidth = Math.floor(availableWidth / cardsPerRow);
                cardHeight = Math.floor(availableHeight / cardsPerCol);
                
                // Make them square (use smaller dimension)
                const cardSize = Math.min(cardWidth, cardHeight);
                cardWidth = cardSize;
                cardHeight = cardSize;
            } else {
                // Card mode: try to fit as many as possible while maintaining aspect ratio
                const cardAspectRatio = 85.6 / 53.98; // Credit card ratio
                
                // Try different grid configurations to maximize cards
                let bestConfig = { rows: 1, cols: 1, width: 0, height: 0 };
                let maxCards = 0;
                
                for (let rows = 1; rows <= 10; rows++) {
                    for (let cols = 1; cols <= 10; cols++) {
                        const testWidth = (pageWidth - margin * 2) / cols;
                        const testHeight = (pageHeight - margin * 2) / rows;
                        
                        // Check if this maintains aspect ratio
                        const actualHeight = testWidth / cardAspectRatio;
                        
                        if (actualHeight <= testHeight && rows * cols <= qrPerPage && rows * cols > maxCards) {
                            maxCards = rows * cols;
                            bestConfig = { rows, cols, width: testWidth, height: actualHeight };
                        }
                    }
                }
                
                cardsPerRow = bestConfig.cols;
                cardsPerCol = bestConfig.rows;
                cardWidth = bestConfig.width;
                cardHeight = bestConfig.height;
            }
            
            const totalCardsPerPage = Math.min(cardsPerRow * cardsPerCol, qrPerPage);
            const startX = (pageWidth - (cardsPerRow * cardWidth)) / 2;
            const startY = (pageHeight - (cardsPerCol * cardHeight)) / 2;

            // Calculate number of PDFs needed
            const totalPdfs = Math.ceil(this.qrCodes.length / totalCardsPerPage);

            for (let pdfIndex = 0; pdfIndex < totalPdfs; pdfIndex++) {
                const { jsPDF } = window.jspdf;
                const pdf = new jsPDF('p', 'mm', 'a4');
                
                const startCardIndex = pdfIndex * totalCardsPerPage;
                const endCardIndex = Math.min(startCardIndex + totalCardsPerPage, this.qrCodes.length);
                const cardsInThisPdf = endCardIndex - startCardIndex;

                // No title, no borders - just QR codes to maximize space
                let cardCount = 0;
                for (let i = startCardIndex; i < endCardIndex && cardCount < totalCardsPerPage; i++) {
                    const cardData = this.qrCodes[i];
                    const row = Math.floor(cardCount / cardsPerRow);
                    const col = cardCount % cardsPerRow;
                    
                    const x = startX + col * cardWidth;
                    const y = startY + row * cardHeight;
                    
                    // Add the complete card image with positioned QR code
                    try {
                        pdf.addImage(cardData.cardImageDataUrl, 'PNG', x, y, cardWidth, cardHeight);
                    } catch (imgError) {
                        console.warn('Could not add card image:', imgError);
                        // Draw minimal fallback
                        pdf.setFillColor(255, 255, 255);
                        pdf.rect(x, y, cardWidth, cardHeight, 'F');
                        
                        // Add minimal QR placeholder
                        pdf.setFillColor(0, 0, 0);
                        const qrSize = Math.min(cardWidth, cardHeight) * 0.8;
                        const qrX = x + (cardWidth - qrSize) / 2;
                        const qrY = y + (cardHeight - qrSize) / 2;
                        pdf.rect(qrX, qrY, qrSize, qrSize, 'F');
                    }
                    cardCount++;
                }

                // Save PDF with minimal filename
                const filenamePrefix = printMode === 'qr-only' ? 'qr' : 'cards';
                const filename = `${filenamePrefix}-${pdfIndex + 1}-${new Date().toISOString().split('T')[0]}.pdf`;
                pdf.save(filename);
                
                // Small delay between downloads
                await new Promise(resolve => setTimeout(resolve, 300));
            }
            
            const successMessage = `${totalPdfs} PDFs gerados (${totalCardsPerPage} QRs por página)`;
            this.showMessage(successMessage, 'success');

        } catch (error) {
            console.error('Error generating PDFs:', error);
            this.showMessage('Erro ao gerar PDFs. Tente novamente.', 'error');
        } finally {
            const downloadBtn = document.getElementById('download-pdf-btn');
            downloadBtn.disabled = false;
            downloadBtn.textContent = '📄 Download PDFs';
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
