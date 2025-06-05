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
            attendant: null
        };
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
            await this.state.html5QrCode.stop();
            
            // Check if it's a GUID or phone number
            if (this.isValidGuid(decodedText)) {
                // Check if GUID already exists in the system
                try {
                    debugger

                    const existingGuidData = await window.ApiService.getUserByPhone(null, decodedText);
                    
                    if (existingGuidData && existingGuidData.encontrado) {
                        // GUID already exists, process directly with the linked phone
                        this.state.currentGuestData = existingGuidData;
                        this.state.currentGuestId = existingGuidData.telefone;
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
        console.warn('Scanner error:', error);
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
        return parseFloat(
            value
                .replace('R$', '')
                .replace(/\./g, '')
                .replace(',', '.')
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
                <div class="credit-input-group">
                    <div class="input-container">
                        <button id="refund-btn" class="btn-danger">💸 Solicitar Extorno</button>
                    </div>
                </div>
            `;
        } else if (attendantRole === window.CONFIG.ROLES.BOOTH_ATTENDANT) {
            const availableProducts = this.getAvailableProducts();
            const productOptions = availableProducts.map(product => 
                `<option value="${product.index}" data-price="${product.preco}">${product.item} - R$ ${product.preco.toFixed(2)}</option>`
            ).join('');

            actionInput = `
                <div class="debit-input-group">
                    <label for="product-select">Selecionar Produto</label>
                    <div class="input-container">
                        <select id="product-select" class="product-select">
                            <option value="">Selecione um produto...</option>
                            ${productOptions}
                        </select>
                        <div class="selected-product-info" id="selected-product-info" style="display: none;">
                            <span id="selected-product-name"></span>
                            <span id="selected-product-price"></span>
                        </div>
                        <button id="debit-btn" class="debit-btn" disabled>Debitar</button>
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
            const refundBtn = document.getElementById('refund-btn');
            if (creditBtn) {
                creditBtn.addEventListener('click', () => this.handleCreditBalance());
            }
            if (refundBtn) {
                refundBtn.addEventListener('click', () => this.handleRefundBalance());
            }
        } else if (attendantRole === window.CONFIG.ROLES.BOOTH_ATTENDANT) {
            const debitBtn = document.getElementById('debit-btn');
            const productSelect = document.getElementById('product-select');
            
            if (debitBtn) {
                debitBtn.addEventListener('click', () => this.handleDebitBalance());
            }
            
            if (productSelect) {
                productSelect.addEventListener('change', () => this.handleProductSelection());
            }
        }

    }

    showLoadingState() {
        // Implement loading state logic
        const loadingIndicator = document.createElement('div');
        loadingIndicator.id = 'loading-indicator';
        loadingIndicator.textContent = 'Carregando...';
        document.body.appendChild(loadingIndicator);
    }

    hideLoadingState() {
        const loadingIndicator = document.getElementById('loading-indicator');
        if (loadingIndicator) {
            loadingIndicator.remove();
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

    restartScanner() {
        document.getElementById('scanner-section').classList.remove('hidden');
        document.getElementById('operation-section').classList.add('hidden');
        
        if (this.state.html5QrCode) {
            // Check if scanner is running before trying to stop it
            if (this.state.html5QrCode.getState() === Html5QrcodeScannerState.SCANNING) {
                this.state.html5QrCode.stop()
                    .then(() => this.initScanner())
                    .catch(console.error);
            } else {
                // Scanner is not running, just initialize it
                this.initScanner();
            }
        } else {
            // No scanner instance, create new one
            this.initScanner();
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
                
                debugger

                const result = await window.ApiService.creditBalance(
                    this.state.currentGuestData.telefone, 
                    creditAmount, 
                    this.state.attendant.atendente_id || this.state.attendant.Id
                );

                this.showMessage('Saldo creditado com sucesso', 'success');
                
                await this.processGuestData(this.state.currentGuestData.telefone);
                
                creditAmountInput.value = '';
            } catch (error) {
                console.error('Erro ao creditar saldo:', error);
                this.showMessage(error.message || 'Erro ao creditar saldo', 'error');
            } finally {
                this.hideLoadingState();
            }
        });
    }

    resetScanner() {
        // Reset state variables
        this.state.currentGuestId = null;
        this.state.currentGuestData = null;

        // Show scanner section and hide operation section
        document.getElementById('scanner-section').classList.remove('hidden');
        document.getElementById('operation-section').classList.add('hidden');

        // Clear guest info
        const guestInfoEl = document.getElementById('guest-info');
        if (guestInfoEl) {
            guestInfoEl.innerHTML = '';
        }

        // Restart the scanner with proper state checking
        if (this.state.html5QrCode) {
            try {
                // Check if scanner is running before trying to stop it
                if (this.state.html5QrCode.getState() === Html5QrcodeScannerState.SCANNING) {
                    this.state.html5QrCode.stop()
                        .then(() => this.initScanner())
                        .catch(error => {
                            console.error('Error stopping scanner:', error);
                            this.initScanner();
                        });
                } else {
                    // Scanner is not running, just initialize it
                    this.initScanner();
                }
            } catch (error) {
                console.error('Error checking scanner state:', error);
                // If we can't check state, try to initialize a new scanner
                this.state.html5QrCode = null;
                this.initScanner();
            }
        } else {
            // No scanner instance, create new one
            this.initScanner();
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

        // Add global window method for HTML onclick
        window.resetScanner = () => this.resetScanner();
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

    handleProductSelection() {
        const productSelect = document.getElementById('product-select');
        const debitBtn = document.getElementById('debit-btn');
        const productInfo = document.getElementById('selected-product-info');
        const productName = document.getElementById('selected-product-name');
        const productPrice = document.getElementById('selected-product-price');

        if (!productSelect.value) {
            debitBtn.disabled = true;
            productInfo.style.display = 'none';
            return;
        }

        const selectedOption = productSelect.options[productSelect.selectedIndex];
        const price = parseFloat(selectedOption.dataset.price);
        
        productName.textContent = selectedOption.text.split(' - R$')[0];
        productPrice.textContent = `R$ ${price.toFixed(2)}`;
        productInfo.style.display = 'block';
        
        // Check if guest has sufficient balance
        if (price > this.state.currentGuestData.saldo) {
            debitBtn.disabled = true;
            this.showMessage('Saldo insuficiente para este produto', 'warning');
        } else {
            debitBtn.disabled = false;
        }
    }

    async handleDebitBalance() {
        const productSelect = document.getElementById('product-select');
        
        if (!productSelect || !productSelect.value) {
            this.showMessage('Selecione um produto', 'error');
            return;
        }

        const selectedOption = productSelect.options[productSelect.selectedIndex];
        const productPrice = parseFloat(selectedOption.dataset.price);
        const productName = selectedOption.text.split(' - R$')[0];

        if (productPrice > this.state.currentGuestData.saldo) {
            this.showMessage('Saldo insuficiente', 'error');
            return;
        }

        this.showConfirmationModal('debit', productPrice, productName, async () => {
            try {
                this.showLoadingState();
                
                const result = await window.ApiService.debitBalance(
                    this.state.currentGuestData.telefone, 
                    productPrice, 
                    productName,
                    this.state.attendant.atendente_id || this.state.attendant.Id
                );

                this.showMessage('Saldo debitado com sucesso', 'success');
                
                await this.processGuestData(this.state.currentGuestData.telefone);
                
                // Reset product selection
                productSelect.value = '';
                this.handleProductSelection();
            } catch (error) {
                console.error('Erro ao debitar saldo:', error);
                this.showMessage(error.message || 'Erro ao debitar saldo', 'error');
            } finally {
                this.hideLoadingState();
            }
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
                    <p><strong>Saldo Atual:</strong> R$ ${this.state.currentGuestData.saldo.toFixed(2)}</p>
                    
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

        // Focus on amount input
        refundAmountInput.focus();
    }

    async handleRefundBalance() {
        // Show detailed refund modal directly
        this.showRefundModal();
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
                refundReason
            );

            this.showMessage('Extorno processado com sucesso', 'success');
            
            // Refresh guest data to show updated balance
            await this.processGuestData(this.state.currentGuestData.telefone);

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
