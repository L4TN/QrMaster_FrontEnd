// Simple UUID generator for browser compatibility
function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

class ScannerComponent {
    constructor() {
        this.state = {
            html5QrCode: null,
            currentGuestId: null,
            currentGuestData: null,
            attendant: null,
            currentGuid: null // Track the GUID for operations
        };
        this.scanErrorCount = 0;
        this.lastErrorTime = 0;
        this.errorThrottleMs = 1000; // Minimum time between error messages
        this.maxConsecutiveErrors = 5; // Max errors before pausing scanner
        this.initializeComponent();
    }

    async initializeComponent() {
        this.validateAndSetupUser();
        await this.initScanner();
        this.setupEventListeners();
    }

    validateAndSetupUser() {
        const attendant = window.SessionService.getUser();
        if (!attendant) {
            window.location.href = '/pages/login/login.component.html';
            return;
        }
        this.state.attendant = attendant;
        this.updateAttendantInfo();
    }

    updateAttendantInfo() {
        const attendantNameEl = document.getElementById('attendant-name');
        if (attendantNameEl) {
            attendantNameEl.textContent = `${this.state.attendant.nome} - ${this.state.attendant.cargo} - ${this.state.attendant.atendente_id}`;
        }
    }

    getAvailableProducts() {
        if (!this.state.attendant.produtos) return [];
        
        return window.CONFIG.CARDAPIO.filter(product => 
            this.state.attendant.produtos.includes(product.index.toString())
        );
    }

    async initScanner() {
        try {
            // Check if we're on HTTPS or localhost
            if (!this.isSecureContext()) {
                this.showCameraUnavailableMessage();
                return;
            }

            // Check if camera is available
            const cameras = await Html5Qrcode.getCameras();
            if (!cameras || cameras.length === 0) {
                this.showMessage('Nenhuma câmera encontrada', 'error');
                return;
            }

            // Force cleanup of any existing scanner instance
            await this.cleanupScanner();

            // Wait a moment to ensure cleanup is complete
            await new Promise(resolve => setTimeout(resolve, 100));

            // Clear the QR reader container completely
            const qrReader = document.getElementById('qr-reader');
            if (qrReader) {
                qrReader.innerHTML = '';
            }

            // Create new scanner instance
            this.state.html5QrCode = new Html5Qrcode("qr-reader");
            
            // Try different camera configurations
            const cameraConfigs = [
                { facingMode: "environment" }, // Back camera
                { facingMode: "user" }, // Front camera
                cameras[0].id // First available camera
            ];

            let scannerStarted = false;
            
            for (const cameraConfig of cameraConfigs) {
                try {
                    await this.state.html5QrCode.start(
                        cameraConfig,
                        { 
                            fps: 10,
                            qrbox: { width: 240, height: 150 },
                            aspectRatio: 1.0
                        },
                        this.handleScanSuccess.bind(this),
                        this.handleScanError.bind(this)
                    );
                    scannerStarted = true;
                    console.log('Scanner started with config:', cameraConfig);
                    break;
                } catch (configError) {
                    console.warn('Failed to start with config:', cameraConfig, configError);
                    continue;
                }
            }

            if (!scannerStarted) {
                throw new Error('Não foi possível iniciar a câmera com nenhuma configuração');
            }

        } catch (error) {
            console.error('Scanner initialization error:', error);
            this.showCameraUnavailableMessage();
        }
    }

    isSecureContext() {
        return window.isSecureContext || window.location.protocol === 'https:' || window.location.hostname === 'localhost';
    }

    showCameraUnavailableMessage() {
        const scannerStatus = document.getElementById('scanner-status');
        if (scannerStatus) {
            scannerStatus.innerHTML = `
                <div class="camera-unavailable">
                    <h3>📷 Câmera não disponível</h3>
                    <p>A câmera não pode ser acessada. Possíveis motivos:</p>
                    <ul>
                        <li>Site não está em HTTPS</li>
                        <li>Permissão de câmera negada</li>
                        <li>Câmera em uso por outro aplicativo</li>
                        <li>Dispositivo não possui câmera</li>
                    </ul>
                    <p><strong>Solução:</strong> Digite o número do telefone manualmente ou use um dispositivo com câmera.</p>
                    <button id="manual-input-btn" class="btn-primary">📱 Inserir Telefone Manualmente</button>
                </div>
            `;
            
            const manualInputBtn = document.getElementById('manual-input-btn');
            if (manualInputBtn) {
                manualInputBtn.addEventListener('click', () => this.showManualInput());
            }
        }
    }

    showManualInput() {
        const scannerSection = document.getElementById('scanner-section');
        scannerSection.innerHTML = `
            <div class="manual-input-container">
                <h2>📱 Inserir Telefone Manualmente</h2>
                <div class="input-group">
                    <label for="manual-phone">Telefone do convidado:</label>
                    <input type="tel" id="manual-phone" placeholder="(11) 99999-9999" maxlength="15">
                </div>
                <div class="button-group">
                    <button id="process-manual-phone" class="btn-primary">Processar</button>
                    <button id="back-to-scanner" class="btn-secondary">Voltar ao Scanner</button>
                </div>
            </div>
        `;

        // Setup phone mask
        if (typeof $ !== 'undefined') {
            $('#manual-phone').mask('(00) 90000-0000', {
                placeholder: '(11) 99999-9999'
            });
        }

        const processBtn = document.getElementById('process-manual-phone');
        const backBtn = document.getElementById('back-to-scanner');
        const phoneInput = document.getElementById('manual-phone');

        if (processBtn) {
            processBtn.addEventListener('click', () => {
                const phone = phoneInput.value.replace(/\D/g, '');
                if (this.isValidPhone(phone)) {
                    this.processGuestData(phone);
                } else {
                    this.showMessage('Número de telefone inválido', 'error');
                }
            });
        }

        if (backBtn) {
            backBtn.addEventListener('click', () => {
                window.location.reload();
            });
        }

        if (phoneInput) {
            phoneInput.focus();
            phoneInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    processBtn.click();
                }
            });
        }
    }

    async handleScanSuccess(decodedText) {
        try {
            // Reset error count on successful scan
            this.scanErrorCount = 0;
            
            await this.state.html5QrCode.stop();
            
            // Check if it's a GUID or phone number
            if (this.isValidGuid(decodedText)) {
                // Check if GUID already exists in the system
                try {             

                    const existingGuidData = await window.ApiService.getUserByPhone(null, decodedText);
                    
                    if (existingGuidData && (existingGuidData.tipo_qrcode === "pre_impresso" || existingGuidData.Tipo_Qrcode === "pre_impresso")) {
                        // GUID already exists, process directly with the linked phone
                        this.state.currentGuestData = existingGuidData;
                        this.state.currentGuestId = existingGuidData.telefone;
                        this.state.currentGuid = decodedText; // Store the GUID
                        this.toggleSections();
                        this.displayGuestInfo(existingGuidData);
                        this.showMessage('Cartão físico encontrado!', 'success');
                    } else {
                        // GUID doesn't exist, ask for phone to link
                        await this.processGuidData(decodedText);
                    }
                } catch (error) {
                    console.error('Error checking existing GUID:', error);
                    // If there's an error checking, proceed with normal GUID flow
                    await this.processGuidData(decodedText);
                }
            } else if (this.isValidPhone(decodedText)) {
                this.state.currentGuestId = `${decodedText}-${generateUUID()}`;
                await this.processGuestData(decodedText);
            } else {
                this.showMessage('QR Code inválido. Deve conter um número de telefone válido ou GUID de cartão.', 'error');
                this.restartScanner();
            }
        } catch (error) {
            console.error('Scan processing error:', error);
            this.showMessage('Error processing QR Code', 'error');
            this.restartScanner();
        }
    }





    handleScanError(error) {
        // Only treat actual critical errors as problems, not normal scanning attempts
        const errorString = error.toString().toLowerCase();
        
        // These are normal scanning states, not actual errors
        const normalScanningErrors = [
            'no multiformat readers were able to detect the code',
            'qr code parse error',
            'no code found',
            'unable to detect code',
            'code not found'
        ];
        
        // Check if this is just a normal scanning attempt
        const isNormalScanningAttempt = normalScanningErrors.some(normalError => 
            errorString.includes(normalError)
        );
        
        if (isNormalScanningAttempt) {
            // This is normal - scanner is just looking for QR codes
            // Reset error count since this isn't a real error
            this.scanErrorCount = 0;
            return;
        }
        
        // Only handle actual critical errors
        const now = Date.now();
        
        // Throttle error messages to prevent spam
        if (now - this.lastErrorTime < this.errorThrottleMs) {
            return;
        }
        
        this.lastErrorTime = now;
        this.scanErrorCount++;
        
        console.warn('Critical scanner error:', error);
        
        // Only pause scanner for actual critical errors, and increase threshold
        if (this.scanErrorCount >= 10) { // Increased from 5 to 10
            console.warn('Too many critical scanner errors, pausing scanner temporarily');
            this.pauseScannerTemporarily();
        }
    }

    isValidPhone(phone) {
        const phoneRegex = /^[1-9]{2}[9]?[0-9]{8}$/;
        return phoneRegex.test(phone);
    }

    isValidGuid(text) {
        const guidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
        return guidRegex.test(text);
    }

    parseMoneyInput(value) {
        if (!value) return 0;
        // Handle Brazilian currency format: R$ 1.234,56
        return parseFloat(
            value
                .replace('R$', '')
                .replace(/\s/g, '') // Remove spaces
                .replace(/\./g, '') // Remove thousand separators
                .replace(',', '.') // Convert decimal comma to dot
        );
    }

    formatPhone(phone) {
        const cleaned = phone.replace(/\D/g, '');
        const match = cleaned.match(/^(\d{2})(\d{5})(\d{4})$/);
        return match ? `(${match[1]}) ${match[2]}-${match[3]}` : phone;
    }

    async processGuestData(phone, guid = null) {
        try {
            this.toggleSections();
            const guestData = await this.fetchGuestData(phone, guid);
            
            if (!guestData || !guestData.telefone) {
                this.showMessage('Guest not found', 'error');
                this.restartScanner();
                return;
            }

            this.state.currentGuestData = guestData;
            this.state.currentGuid = guestData.guuid || guid; // Store GUID as strong key
            this.displayGuestInfo(guestData);
        } catch (error) {
            console.error('Guest data fetch error:', error);
            this.showMessage('Error fetching guest data', 'error');
            this.restartScanner();
        }
    }

    async processGuidData(guid) {
        try {
            this.toggleSections();
            this.showLoadingState();
            
            // Store the GUID for later use
            this.state.currentGuid = guid;
            
            // Always ask for phone number when GUID is scanned
            this.showPhoneInputModal(guid);
            
        } catch (error) {
            console.error('Error processing GUID data:', error);
            this.showMessage('Erro ao processar cartão físico. Tente novamente.', 'error');
            this.restartScanner();
        } finally {
            this.hideLoadingState();
        }
    }

    async fetchGuestData(phone, guid = null) {
        try {
            const userData = await window.ApiService.getUserByPhone(phone, guid);
            
            if (!userData) {
                this.showMessage('User not registered', 'error');
                return null;
            }

            return userData;
        } catch (error) {
            console.error('API fetch error:', error);
            this.showMessage('Network error', 'error');
            return null;
        }
    }

    toggleSections() {
        document.getElementById('scanner-section').classList.add('hidden');
        document.getElementById('operation-section').classList.remove('hidden');
    }

    displayGuestInfo(guestData) {
        const guestInfoEl = document.getElementById('guest-info');
        if (!guestInfoEl) return;

        const attendantRole = this.state.attendant.cargo;
        let actionInput = '';

        if (attendantRole === window.CONFIG.ROLES.ENTRY_ATTENDANT) {
            actionInput = `
                <div class="credit-input-group">
                    <label for="credit-amount">Adicionar Crédito</label>
                    <div class="input-container">
                        <input 
                            type="text" 
                            id="credit-amount" 
                            placeholder="Valor do crédito"
                        >
                        <button id="credit-btn" class="credit-btn">Creditar</button>
                    </div>
                </div>
            `;
        } else if (attendantRole === window.CONFIG.ROLES.BOOTH_ATTENDANT) {
            const availableProducts = this.getAvailableProducts();
            const productOptions = availableProducts.map(product => 
                `<option value="${product.index}" data-price="${product.preco}" data-name="${product.item}">${product.item} - R$ ${product.preco.toFixed(2)}</option>`
            ).join('');

            const productButtons = availableProducts.map(product => 
                `<div class="product-item" data-index="${product.index}" data-price="${product.preco}" data-name="${product.item}">
                    <div class="product-info">
                        <span class="product-name">${product.item}</span>
                        <span class="product-price">R$ ${product.preco.toFixed(2)}</span>
                    </div>
                    <div class="quantity-controls">
                        <button class="quantity-btn minus-btn" data-action="decrease">−</button>
                        <span class="quantity-display">0</span>
                        <button class="quantity-btn plus-btn" data-action="increase">+</button>
                    </div>
                </div>`
            ).join('');

            actionInput = `
                <div class="debit-input-group">
                    <label style="font-size: 0.9rem; margin-bottom: 8px; display: block;">Selecione os produtos:</label>
                    <div class="input-container">
                        <div class="products-grid">
                            ${productButtons}
                        </div>
                        
                        <div id="selected-products-summary" class="selected-products-summary" style="display: none;">
                            <div class="summary-header">
                                <h4>🛒 Selecionados</h4>
                                <button id="clear-all-btn" class="clear-all-btn">Limpar</button>
                            </div>
                            <div id="products-summary"></div>
                            <div class="total-section">
                                <div class="total-display">
                                    <div class="total-label">Total:</div>
                                    <div class="total-value">R$ <span id="total-amount">0,00</span></div>
                                </div>
                                <button id="debit-selected-btn" class="debit-btn" disabled>
                                    💳 Debitar Selecionados
                                </button>
                            </div>
                        </div>
                        
                        <div class="alternative-debit-section" style="margin-top: 20px; padding-top: 20px; border-top: 2px solid #e2e8f0;">
                            <label style="font-size: 0.9rem; margin-bottom: 8px; display: block; color: #6b7280;">Ou débito manual:</label>
                            <div class="input-container">
                                <select id="product-select" style="width: 100%; padding: 12px 15px; border: 2px solid #e2e8f0; border-radius: 8px; font-size: 1rem; background: white; margin-bottom: 10px;">
                                    <option value="">Selecione um produto</option>
                                    ${productOptions}
                                </select>
                                <button id="debit-btn" class="debit-btn" disabled>
                                    💳 Debitar
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="credit-input-group">
                    <div class="input-container">
                        <button id="refund-btn" class="btn-danger">💸 Solicitar Estorno</button>
                    </div>
                </div>
            `;
        }

        guestInfoEl.innerHTML = `
            <div class="guest-details">
                <p><strong>📱 Telefone:</strong> ${this.formatPhone(guestData.telefone)}</p>
                <p><strong>🏷️ Tipo:</strong> ${guestData.tipo}</p>
                <p><strong>💰 Saldo:</strong> R$ ${guestData.saldo.toFixed(2)}</p>
                ${actionInput}
            </div>
        `;

        if (attendantRole === window.CONFIG.ROLES.ENTRY_ATTENDANT) {
            const creditBtn = document.getElementById('credit-btn');
            if (creditBtn) {
                creditBtn.addEventListener('click', () => this.handleCreditBalance());
            }
        } else if (attendantRole === window.CONFIG.ROLES.BOOTH_ATTENDANT) {
            // Initialize selected products array
            this.selectedProducts = [];
            
            // Use setTimeout to ensure DOM elements are ready
            setTimeout(() => {
                const debitSelectedBtn = document.getElementById('debit-selected-btn');
                const clearAllBtn = document.getElementById('clear-all-btn');
                const quantityButtons = document.querySelectorAll('.quantity-btn');
                
                if (debitSelectedBtn) {
                    debitSelectedBtn.addEventListener('click', () => this.handleDebitSelectedProducts());
                }
                
                if (clearAllBtn) {
                    clearAllBtn.addEventListener('click', () => this.clearAllSelections());
                }
                
                quantityButtons.forEach(button => {
                    button.addEventListener('click', (e) => {
                        e.preventDefault();
                        this.handleQuantityChange(button);
                    });
                });

                const refundBtn = document.getElementById('refund-btn');
                if (refundBtn) {
                    refundBtn.addEventListener('click', () => this.handleRefundBalance());
                }

                // Setup manual debit functionality
                const productSelect = document.getElementById('product-select');
                const debitBtn = document.getElementById('debit-btn');
                
                if (productSelect && debitBtn) {
                    productSelect.addEventListener('change', () => {
                        debitBtn.disabled = !productSelect.value;
                    });
                    
                    debitBtn.addEventListener('click', () => this.handleSingleProductDebit());
                }
            }, 100);
        }

    }

    showLoadingState() {
        // Remove existing loading indicator if any
        this.hideLoadingState();
        
        const loadingOverlay = document.createElement('div');
        loadingOverlay.id = 'loading-overlay';
        loadingOverlay.innerHTML = `
            <div class="loading-spinner">
                <div class="spinner"></div>
                <p class="loading-text">Processando...</p>
            </div>
        `;
        document.body.appendChild(loadingOverlay);
    }

    hideLoadingState() {
        const loadingOverlay = document.getElementById('loading-overlay');
        if (loadingOverlay) {
            loadingOverlay.remove();
        }
    }

    showPhoneInputModal(guid) {
        const modalHtml = `
            <div id="phone-modal" class="modal" style="
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.5);
                display: flex;
                justify-content: center;
                align-items: center;
                z-index: 1000;
            ">
                <div class="modal-content" style="
                    background: white;
                    border-radius: 15px;
                    padding: 30px;
                    max-width: 400px;
                    width: 90%;
                    text-align: center;
                    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2);
                ">
                    <h2 style="margin-bottom: 20px; color: #2d3748;">🎫 Cartão Físico Detectado</h2>
                    <p style="margin-bottom: 20px; color: #6b7280;">Digite o telefone que será vinculado a este cartão:</p>
                    
                    <div class="input-group" style="margin-bottom: 20px; text-align: left;">
                        <label for="modal-phone-input" style="display: block; margin-bottom: 8px; font-weight: 600; color: #4a5568;">Telefone do Convidado:</label>
                        <input type="tel" id="modal-phone-input" 
                               placeholder="(11) 99999-9999" 
                               maxlength="15"
                               style="
                                   width: 100%;
                                   padding: 12px 15px;
                                   border: 2px solid #e2e8f0;
                                   border-radius: 8px;
                                   font-size: 1rem;
                                   box-sizing: border-box;
                               ">
                    </div>
                    
                    <div class="modal-buttons" style="display: flex; gap: 10px;">
                        <button id="confirm-phone" class="btn-primary" style="
                            flex: 1;
                            padding: 12px;
                            background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
                            color: white;
                            border: none;
                            border-radius: 8px;
                            font-weight: 600;
                            cursor: pointer;
                        ">Vincular Cartão</button>
                        <button id="cancel-phone" class="btn-secondary" style="
                            flex: 1;
                            padding: 12px;
                            background: #e2e8f0;
                            color: #4a5568;
                            border: none;
                            border-radius: 8px;
                            font-weight: 600;
                            cursor: pointer;
                        ">Cancelar</button>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHtml);

        const modal = document.getElementById('phone-modal');
        const phoneInput = document.getElementById('modal-phone-input');
        const confirmBtn = document.getElementById('confirm-phone');
        const cancelBtn = document.getElementById('cancel-phone');

        // Setup phone mask
        if (typeof $ !== 'undefined') {
            $('#modal-phone-input').mask('(00) 90000-0000', {
                placeholder: '(11) 99999-9999'
            });
        }

        // Focus on input
        phoneInput.focus();

        // Event listeners
        confirmBtn.addEventListener('click', () => this.handlePhoneConfirmation(guid, phoneInput.value, modal));
        cancelBtn.addEventListener('click', () => {
            modal.remove();
            this.restartScanner();
        });

        // Enter key support
        phoneInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                confirmBtn.click();
            }
        });

        // Close on outside click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
                this.restartScanner();
            }
        });
    }

    async handlePhoneConfirmation(guid, phoneValue, modal) {
        const phone = phoneValue.replace(/\D/g, '');
        
        if (!this.isValidPhone(phone)) {
            this.showMessage('Número de telefone inválido', 'error');
            return;
        }

        try {
            modal.remove();
            this.showLoadingState();
            
            // Call getUserByPhone with both phone and guid to link them
            const userData = await window.ApiService.getUserByPhone(phone, guid);
            
            if (userData) {
                this.state.currentGuestData = userData;
                this.state.currentGuestId = userData.telefone;
                this.state.currentGuid = guid; // Store the GUID
                this.displayGuestInfo(userData);
                this.showMessage('Cartão físico vinculado com sucesso!', 'success');
            } else {
                this.showMessage('Erro ao vincular cartão físico ao telefone', 'error');
                this.restartScanner();
            }
        } catch (error) {
            console.error('Error linking phone with GUID:', error);
            this.showMessage('Erro ao vincular cartão físico. Tente novamente.', 'error');
            this.restartScanner();
        } finally {
            this.hideLoadingState();
        }
    }

    showMessage(text, type = 'info') {
        const messageDiv = document.createElement('div');
        messageDiv.className = `feedback-message ${type}`;
        messageDiv.innerHTML = `
            <span class="message-icon">${this.getMessageIcon(type)}</span>
            <span class="message-text">${text}</span>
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

    pauseScannerTemporarily() {
        if (this.state.html5QrCode) {
            try {
                this.state.html5QrCode.stop().then(() => {
                    // Update scanner status to show it's paused
                    const scannerStatus = document.getElementById('scanner-status');
                    if (scannerStatus) {
                        scannerStatus.innerHTML = `
                            <div style="text-align: center; padding: 20px; background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; margin: 10px;">
                                <p style="color: #dc2626; font-weight: bold; margin-bottom: 15px;">⚠️ Scanner pausado devido a muitos erros de leitura</p>
                                <p style="color: #6b7280; margin-bottom: 15px; font-size: 0.9rem;">
                                    Se o problema persistir, recomendamos recarregar a página para reiniciar completamente o scanner.
                                </p>
                                <div style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
                                    <button id="resume-scanner-btn" class="btn-primary" style="padding: 8px 16px; font-size: 0.9rem;">
                                        🔄 Tentar Novamente
                                    </button>
                                    <button id="reload-page-btn" class="btn-secondary" style="padding: 8px 16px; font-size: 0.9rem; background: #6b7280; color: white; border: none; border-radius: 4px; cursor: pointer;">
                                        🔄 Recarregar Página
                                    </button>
                                </div>
                            </div>
                        `;
                        
                        const resumeBtn = document.getElementById('resume-scanner-btn');
                        const reloadBtn = document.getElementById('reload-page-btn');
                        
                        if (resumeBtn) {
                            resumeBtn.addEventListener('click', () => {
                                this.scanErrorCount = 0;
                                this.lastErrorTime = 0;
                                this.initScanner();
                            });
                        }
                        
                        if (reloadBtn) {
                            reloadBtn.addEventListener('click', () => {
                                window.location.reload();
                            });
                        }
                    }
                }).catch(error => {
                    console.error('Error stopping scanner during pause:', error);
                });
            } catch (error) {
                console.error('Error pausing scanner:', error);
            }
        }
        
        // Auto-resume after 5 seconds
        setTimeout(() => {
            if (this.scanErrorCount >= this.maxConsecutiveErrors) {
                this.scanErrorCount = 0;
                this.lastErrorTime = 0;
                this.initScanner();
            }
        }, 5000);
    }

    async restartScanner() {
        // Reset error tracking when manually restarting
        this.scanErrorCount = 0;
        this.lastErrorTime = 0;
        
        document.getElementById('scanner-section').classList.remove('hidden');
        document.getElementById('operation-section').classList.add('hidden');
        
        try {
            // Force cleanup of any existing scanner
            await this.cleanupScanner();
            
            // Wait a moment to ensure cleanup is complete
            await new Promise(resolve => setTimeout(resolve, 200));
            
            // Initialize new scanner
            await this.initScanner();
        } catch (error) {
            console.error('Error restarting scanner:', error);
            this.showMessage('Erro ao reiniciar scanner', 'error');
        }
    }

    setupEventListeners() {
        const newScanBtn = document.getElementById('new-scan-btn');
        if (newScanBtn) {
            newScanBtn.addEventListener('click', () => this.restartScanner());
        }
    }

    async handleCreditBalance() {
        const creditAmountInput = document.getElementById('credit-amount');
        if (!creditAmountInput) {
            this.showMessage('Campo de valor não encontrado', 'error');
            return;
        }

        const creditAmount = this.parseMoneyInput(creditAmountInput.value);

        if (isNaN(creditAmount) || creditAmount <= 0) {
            this.showMessage('Valor de crédito inválido', 'error');
            return;
        }

        this.showConfirmationModal('credit', creditAmount, async () => {
            try {
                this.showLoadingState();
                
                

                const result = await window.ApiService.creditBalance(
                    this.state.currentGuestData.telefone, 
                    creditAmount, 
                    this.state.attendant.atendente_id || this.state.attendant.Id,
                    this.state.currentGuid // Pass GUID if available
                );

                this.showMessage('Saldo creditado com sucesso', 'success');
                
                // Refresh using GUID as primary key if available
                await this.processGuestData(
                    this.state.currentGuid ? null : this.state.currentGuestData.telefone,
                    this.state.currentGuid
                );
                
                creditAmountInput.value = '';
            } catch (error) {
                console.error('Erro ao creditar saldo:', error);
                this.showMessage(error.message || 'Erro ao creditar saldo', 'error');
            } finally {
                this.hideLoadingState();
            }
        });
    }

    async resetScanner() {
        // Reset state variables
        this.state.currentGuestId = null;
        this.state.currentGuestData = null;
        this.state.currentGuid = null; // Reset GUID as well
        
        // Reset error tracking
        this.scanErrorCount = 0;
        this.lastErrorTime = 0;

        // Show scanner section and hide operation section
        document.getElementById('scanner-section').classList.remove('hidden');
        document.getElementById('operation-section').classList.add('hidden');

        // Clear guest info
        const guestInfoEl = document.getElementById('guest-info');
        if (guestInfoEl) {
            guestInfoEl.innerHTML = '';
        }

        try {
            // Force cleanup of any existing scanner
            await this.cleanupScanner();
            
            // Wait a moment to ensure cleanup is complete
            await new Promise(resolve => setTimeout(resolve, 200));
            
            // Initialize new scanner
            await this.initScanner();
        } catch (error) {
            console.error('Error resetting scanner:', error);
            this.showMessage('Erro ao reiniciar scanner', 'error');
        }
    }

    async cleanupScanner() {
        if (this.state.html5QrCode) {
            try {
                // Check if scanner is running before trying to stop it
                const state = this.state.html5QrCode.getState();
                if (state === Html5QrcodeScannerState.SCANNING) {
                    await this.state.html5QrCode.stop();
                }
            } catch (error) {
                console.warn('Error stopping scanner during cleanup:', error);
                // Continue with cleanup even if stop fails
            }
            
            // Clear the scanner instance
            this.state.html5QrCode = null;
        }
        
        // Clear the QR reader container completely
        const qrReader = document.getElementById('qr-reader');
        if (qrReader) {
            qrReader.innerHTML = '';
        }
        
        // Stop any media streams that might still be active
        try {
            const mediaDevices = navigator.mediaDevices;
            if (mediaDevices && mediaDevices.getUserMedia) {
                // Get all active media streams and stop them
                const stream = await navigator.mediaDevices.getUserMedia({ video: true }).catch(() => null);
                if (stream) {
                    stream.getTracks().forEach(track => track.stop());
                }
            }
        } catch (error) {
            console.warn('Error stopping media streams:', error);
        }
    }

    setupEventListeners() {
        const newScanBtn = document.getElementById('new-scan-btn');
        if (newScanBtn) {
            newScanBtn.addEventListener('click', () => this.resetScanner());
        }

        // Logout functionality
        const logoutBtn = document.getElementById('logout-btn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.createLogoutModal());
        }
    }

    // Create logout confirmation modal (same as guest screen)
    createLogoutModal() {
        const modalHtml = `
            <div id="logout-modal" class="modal">
                <div class="modal-content">
                    <h2>Sair da Conta</h2>
                    <p>Tem certeza que deseja sair?</p>
                    <div class="modal-buttons">
                        <button id="confirm-logout" class="btn btn-danger">Sair</button>
                        <button id="cancel-logout" class="btn btn-secondary">Cancelar</button>
                    </div>
                </div>
            </div>
        `;
        
        const modalContainer = document.createElement('div');
        modalContainer.innerHTML = modalHtml;
        document.body.appendChild(modalContainer.firstElementChild);

        const modal = document.getElementById('logout-modal');
        const confirmBtn = document.getElementById('confirm-logout');
        const cancelBtn = document.getElementById('cancel-logout');

        confirmBtn.addEventListener('click', () => {
            // Clear all session-related data
            window.SessionService.clear(); // Clears current user
            localStorage.clear(); // Additional safeguard to clear all local storage
            
            // Redirect to login page with absolute path
            window.location.href = '/pages/login/login.component.html';
        });

        cancelBtn.addEventListener('click', () => {
            modal.remove();
        });

        // Close modal if clicked outside
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });

        // Add some basic CSS for the modal
        const style = document.createElement('style');
        style.textContent = `
            .modal {
                position: fixed;
                z-index: 1000;
                left: 0;
                top: 0;
                width: 100%;
                height: 100%;
                overflow: auto;
                background-color: rgba(0,0,0,0.4);
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .modal-content {
                background-color: #fefefe;
                padding: 20px;
                border-radius: 10px;
                width: 300px;
                text-align: center;
                box-shadow: 0 4px 6px rgba(0,0,0,0.1);
            }
            .modal-buttons {
                display: flex;
                justify-content: space-between;
                margin-top: 20px;
            }
            .btn {
                padding: 10px 20px;
                border: none;
                border-radius: 5px;
                cursor: pointer;
                transition: background-color 0.3s;
            }
            .btn-danger {
                background-color: #dc3545;
                color: white;
            }
            .btn-secondary {
                background-color: #6c757d;
                color: white;
            }
            .btn:hover {
                opacity: 0.9;
            }
        `;
        document.head.appendChild(style);
    }

    handleQuantityChange(button) {
        const action = button.dataset.action;
        const productItem = button.closest('.product-item');
        const productIndex = productItem.dataset.index;
        const productName = productItem.dataset.name;
        const productPrice = parseFloat(productItem.dataset.price);
        const quantityDisplay = productItem.querySelector('.quantity-display');
        
        let currentQuantity = parseInt(quantityDisplay.textContent);
        
        if (action === 'increase') {
            // Check if adding one more would exceed balance
            const currentTotal = this.calculateSelectedTotal();
            if (currentTotal + productPrice > this.state.currentGuestData.saldo) {
                this.showMessage('Saldo insuficiente para adicionar mais deste produto', 'warning');
                return;
            }
            currentQuantity++;
        } else if (action === 'decrease' && currentQuantity > 0) {
            currentQuantity--;
        }
        
        // Update display
        quantityDisplay.textContent = currentQuantity;
        
        // Update selected products array
        const existingIndex = this.selectedProducts.findIndex(p => p.index === productIndex);
        
        if (currentQuantity === 0) {
            // Remove from selection if quantity is 0
            if (existingIndex >= 0) {
                this.selectedProducts.splice(existingIndex, 1);
            }
            productItem.classList.remove('selected');
        } else {
            // Add or update in selection
            if (existingIndex >= 0) {
                this.selectedProducts[existingIndex].quantity = currentQuantity;
            } else {
                this.selectedProducts.push({
                    index: productIndex,
                    name: productName,
                    price: productPrice,
                    quantity: currentQuantity
                });
            }
            productItem.classList.add('selected');
        }
        
        this.updateProductsSummary();
    }

    calculateSelectedTotal() {
        return this.selectedProducts.reduce((total, product) => total + (product.price * product.quantity), 0);
    }

    clearAllSelections() {
        this.selectedProducts = [];
        document.querySelectorAll('.product-item').forEach(item => {
            item.classList.remove('selected');
            const quantityDisplay = item.querySelector('.quantity-display');
            if (quantityDisplay) {
                quantityDisplay.textContent = '0';
            }
        });
        this.updateProductsSummary();
        this.showMessage('Todas as seleções foram removidas', 'info');
    }

    updateProductsSummary() {
        const productsSummary = document.getElementById('products-summary');
        const totalAmountEl = document.getElementById('total-amount');
        const selectedProductsSummary = document.getElementById('selected-products-summary');
        const debitSelectedBtn = document.getElementById('debit-selected-btn');

        if (!productsSummary || !totalAmountEl || !selectedProductsSummary || !debitSelectedBtn) {
            console.error('Products summary elements not found');
            return;
        }

        if (this.selectedProducts.length === 0) {
            selectedProductsSummary.style.display = 'none';
            debitSelectedBtn.disabled = true;
            return;
        }

        selectedProductsSummary.style.display = 'block';

        // Display selected products with quantities and remove buttons
        productsSummary.innerHTML = this.selectedProducts.map((product, index) => `
            <div class="summary-product-item">
                <div class="summary-product-info">
                    <span class="summary-product-name">${product.name}</span>
                    <span class="summary-product-quantity">Qtd: ${product.quantity}</span>
                    <span class="summary-product-price">R$ ${(product.price * product.quantity).toFixed(2)}</span>
                </div>
                <button class="remove-product-btn" onclick="window.scannerComponent.removeProductFromSummary(${index})">
                    ✕
                </button>
            </div>
        `).join('');

        // Update total
        const totalAmount = this.calculateSelectedTotal();
        totalAmountEl.textContent = totalAmount.toFixed(2).replace('.', ',');
        
        // Enable/disable debit button based on balance
        debitSelectedBtn.disabled = totalAmount > this.state.currentGuestData.saldo;
        
        // Make scanner component globally accessible
        window.scannerComponent = this;
    }

    removeProductFromSummary(index) {
        if (index >= 0 && index < this.selectedProducts.length) {
            const removedProduct = this.selectedProducts[index];
            this.selectedProducts.splice(index, 1);
            
            // Update product item visual state and quantity
            const productItem = document.querySelector(`[data-index="${removedProduct.index}"]`);
            if (productItem) {
                productItem.classList.remove('selected');
                const quantityDisplay = productItem.querySelector('.quantity-display');
                if (quantityDisplay) {
                    quantityDisplay.textContent = '0';
                }
            }
            
            this.updateProductsSummary();
            this.showMessage(`${removedProduct.name} removido`, 'info');
        }
    }

    async handleDebitSelectedProducts() {
        if (this.selectedProducts.length === 0) {
            this.showMessage('Nenhum produto selecionado', 'error');
            return;
        }

        const totalAmount = this.calculateSelectedTotal();

        if (totalAmount > this.state.currentGuestData.saldo) {
            this.showMessage('Saldo insuficiente para todos os produtos selecionados', 'error');
            return;
        }

        this.showMultiProductConfirmationModal(this.selectedProducts, totalAmount, async () => {
            try {
                this.showLoadingState();
                
                // Process each product debit sequentially, handling quantities
                for (const product of this.selectedProducts) {
                    for (let i = 0; i < product.quantity; i++) {
                        await window.ApiService.debitBalance(
                            this.state.currentGuestData.telefone, 
                            product.price, 
                            product.name,
                            this.state.attendant.atendente_id || this.state.attendant.Id,
                            this.state.currentGuid // Pass GUID if available
                        );
                    }
                }

                this.showMessage(`${this.selectedProducts.length} produtos debitados com sucesso`, 'success');
                
                // Clear all selections
                this.clearAllSelections();
                document.getElementById('selected-products-summary').style.display = 'none';
                
                // Refresh guest data using GUID as primary key if available
                await this.processGuestData(
                    this.state.currentGuid ? null : this.state.currentGuestData.telefone,
                    this.state.currentGuid
                );
                
            } catch (error) {
                console.error('Erro ao debitar produtos:', error);
                this.showMessage(error.message || 'Erro ao debitar produtos', 'error');
            } finally {
                this.hideLoadingState();
            }
        });
    }


    showMultiProductConfirmationModal(products, totalAmount, callback) {
        const existingModal = document.getElementById('confirmation-modal');
        if (existingModal) {
            existingModal.remove();
        }

        const productsList = products.map(p => 
            `<div class="product-line">• ${p.name} (${p.quantity}x) - R$ ${(p.price * p.quantity).toFixed(2)}</div>`
        ).join('');
        
        const modalHtml = `
            <div id="confirmation-modal" class="modal confirmation-modal">
                <div class="modal-content">
                    <h2>Confirmar Débito de Múltiplos Produtos?</h2>
                    <div class="products-list">
                        ${productsList}
                    </div>
                    <p><strong>Total: R$ ${totalAmount.toFixed(2)}</strong></p>
                    <div class="modal-buttons">
                        <button id="confirm-action" class="btn btn-primary">Confirmar</button>
                        <button id="cancel-action" class="btn btn-secondary">Cancelar</button>
                    </div>
                </div>
            </div>
        `;

        const modalContainer = document.createElement('div');
        modalContainer.innerHTML = modalHtml;
        document.body.appendChild(modalContainer.firstElementChild);

        const modal = document.getElementById('confirmation-modal');
        const confirmBtn = document.getElementById('confirm-action');
        const cancelBtn = document.getElementById('cancel-action');

        confirmBtn.addEventListener('click', () => {
            modal.remove();
            if (callback && typeof callback === 'function') {
                callback();
            }
        });

        cancelBtn.addEventListener('click', () => modal.remove());

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    }

    showConfirmationModal(type, amount, productNameOrCallback, callback = null) {
        const existingModal = document.getElementById('confirmation-modal');
        if (existingModal) {
            existingModal.remove();
        }

        // Handle different parameter patterns
        let productName = null;
        let actualCallback = null;
        
        if (typeof productNameOrCallback === 'function') {
            // Credit/Refund operation: (type, amount, callback)
            actualCallback = productNameOrCallback;
        } else {
            // Debit operation: (type, amount, productName, callback)
            productName = productNameOrCallback;
            actualCallback = callback;
        }

        const productInfo = productName ? `<p><strong>Produto:</strong> ${productName}</p>` : '';
        
        let title = 'Confirmar operação?';
        if (type === 'credit') title = 'Confirmar operação de Crédito?';
        else if (type === 'debit') title = 'Confirmar operação de Débito?';
        else if (type === 'refund') title = 'Confirmar operação de Extorno?';
        
        const modalHtml = `
            <div id="confirmation-modal" class="modal confirmation-modal">
                <div class="modal-content">
                    <h2>${title}</h2>
                    <p><strong>Valor:</strong> R$ ${amount.toFixed(2)}</p>
                    ${productInfo}
                    <div class="modal-buttons">
                        <button id="confirm-action" class="btn btn-primary">Confirmar</button>
                        <button id="cancel-action" class="btn btn-secondary">Cancelar</button>
                    </div>
                </div>
            </div>
        `;

        const modalContainer = document.createElement('div');
        modalContainer.innerHTML = modalHtml;
        document.body.appendChild(modalContainer.firstElementChild);

        const modal = document.getElementById('confirmation-modal');
        const confirmBtn = document.getElementById('confirm-action');
        const cancelBtn = document.getElementById('cancel-action');

        confirmBtn.addEventListener('click', () => {
            modal.remove();
            if (actualCallback && typeof actualCallback === 'function') {
                actualCallback();
            }
        });

        cancelBtn.addEventListener('click', () => modal.remove());

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    }

    showRefundModal() {
        const existingModal = document.getElementById('refund-modal');
        if (existingModal) {
            existingModal.remove();
        }

        const modalHtml = `
            <div id="refund-modal" class="modal refund-modal">
                <div class="modal-content">
                    <h2>💸 Solicitar Extorno</h2>
                    <p><strong>Telefone do Convidado:</strong> ${this.formatPhone(this.state.currentGuestData.telefone)}</p>
                    <p><strong>Saldo Atual:</strong> R$ ${this.state.currentGuestData.saldo.toFixed(2).replace('.', ',')}</p>
                    
                    <div class="input-group">
                        <label for="refund-amount-modal">Valor do Extorno</label>
                        <input 
                            type="text" 
                            id="refund-amount-modal" 
                            placeholder="R$ 0,00"
                            class="refund-input"
                        >
                    </div>
                    
                    <div class="input-group">
                        <label for="refund-reason">Motivo do Extorno</label>
                        <select id="refund-reason" class="refund-reason-select">
                            <option value="Comida fria ou estragada">Comida fria ou estragada</option>
                            <option value="Produto não disponível">Produto não disponível</option>
                            <option value="Erro no pedido">Erro no pedido</option>
                            <option value="Brincadeira não funcionou">Brincadeira não funcionou</option>
                            <option value="Fila muito longa">Fila muito longa</option>
                            <option value="Cobrança duplicada">Cobrança duplicada</option>
                            <option value="Desistência da compra">Desistência da compra</option>
                            <option value="Solicitação do cliente">Solicitação do cliente</option>
                            <option value="Outros">Outros</option>
                        </select>
                    </div>
                    
                    <div class="modal-buttons">
                        <button id="confirm-refund" class="btn btn-danger">Enviar análise </button>
                        <button id="cancel-refund" class="btn btn-secondary">Cancelar</button>
                    </div>
                </div>
            </div>
        `;

        const modalContainer = document.createElement('div');
        modalContainer.innerHTML = modalHtml;
        document.body.appendChild(modalContainer.firstElementChild);

        const modal = document.getElementById('refund-modal');
        const confirmBtn = document.getElementById('confirm-refund');
        const cancelBtn = document.getElementById('cancel-refund');
        const refundAmountInput = document.getElementById('refund-amount-modal');

        confirmBtn.addEventListener('click', () => this.processRefundFromModal());
        cancelBtn.addEventListener('click', () => modal.remove());

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });

        // Setup currency mask for refund amount input
        if (typeof $ !== 'undefined') {
            $('#refund-amount-modal').mask('000.000.000.000.000,00', {
                reverse: true,
                placeholder: "R$ 0,00"
            });
        }

        // Focus on amount input
        refundAmountInput.focus();
    }

    async handleRefundBalance() {
        // Show detailed refund modal directly
        this.showRefundModal();
    }

    async handleSingleProductDebit() {
        const productSelect = document.getElementById('product-select');
        if (!productSelect || !productSelect.value) {
            this.showMessage('Selecione um produto', 'error');
            return;
        }

        const selectedOption = productSelect.options[productSelect.selectedIndex];
        const productPrice = parseFloat(selectedOption.dataset.price);
        const productName = selectedOption.dataset.name;

        if (productPrice > this.state.currentGuestData.saldo) {
            this.showMessage('Saldo insuficiente', 'error');
            return;
        }

        this.showConfirmationModal('debit', productPrice, productName, async () => {
            try {
                this.showLoadingState();
                
                await window.ApiService.debitBalance(
                    this.state.currentGuestData.telefone, 
                    productPrice, 
                    productName,
                    this.state.attendant.atendente_id || this.state.attendant.Id,
                    this.state.currentGuid // Pass GUID if available
                );

                this.showMessage('Produto debitado com sucesso', 'success');
                
                // Reset selection
                productSelect.value = '';
                document.getElementById('debit-btn').disabled = true;
                
                // Refresh guest data using GUID as primary key if available
                await this.processGuestData(
                    this.state.currentGuid ? null : this.state.currentGuestData.telefone,
                    this.state.currentGuid
                );
                
            } catch (error) {
                console.error('Erro ao debitar produto:', error);
                this.showMessage(error.message || 'Erro ao debitar produto', 'error');
            } finally {
                this.hideLoadingState();
            }
        });
    }

    async processRefundFromModal() {
        const refundAmountInput = document.getElementById('refund-amount-modal');
        const refundReasonSelect = document.getElementById('refund-reason');
        const modal = document.getElementById('refund-modal');

        if (!refundAmountInput || !refundReasonSelect) {
            this.showMessage('Campos obrigatórios não encontrados', 'error');
            return;
        }

        const refundAmount = this.parseMoneyInput(refundAmountInput.value);
        const refundReason = refundReasonSelect.value;

        if (isNaN(refundAmount) || refundAmount <= 0) {
            this.showMessage('Valor de extorno inválido', 'error');
            return;
        }

        if (!refundReason) {
            this.showMessage('Motivo do extorno é obrigatório', 'error');
            return;
        }

        if (refundAmount > this.state.currentGuestData.saldo) {
            this.showMessage('Valor de extorno maior que o saldo disponível', 'error');
            return;
        }

        try {
            modal.remove();
            this.showLoadingState();
            
            const result = await window.ApiService.refundBalance(
                this.state.currentGuestData.telefone,
                refundAmount,
                this.state.attendant.atendente_id || this.state.attendant.Id,
                refundReason,
                this.state.currentGuid // Pass GUID if available
            );

            this.showMessage('Extorno processado com sucesso', 'success');
            
            // Refresh guest data using GUID as primary key if available
            await this.processGuestData(
                this.state.currentGuid ? null : this.state.currentGuestData.telefone,
                this.state.currentGuid
            );

        } catch (error) {
            console.error('Erro ao processar extorno:', error);
            this.showMessage(error.message || 'Erro ao processar extorno', 'error');
        } finally {
            this.hideLoadingState();
        }
    }

}

document.addEventListener('DOMContentLoaded', () => {
    try {
        new ScannerComponent();
    } catch (error) {
        console.error('Erro ao inicializar ScannerComponent:', error);
    }
});
