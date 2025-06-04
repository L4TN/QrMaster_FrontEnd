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
            
            if (!this.isValidPhone(decodedText)) {
                this.showMessage('Invalid phone number', 'error');
                this.restartScanner();
                return;
            }

            this.state.currentGuestId = `${decodedText}-${generateUUID()}`;
            await this.processGuestData(decodedText);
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

    async processGuestData(phone) {
        try {
            this.toggleSections();
            const guestData = await this.fetchGuestData(phone);
            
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

    async fetchGuestData(phone) {
        try {
            const userData = await window.ApiService.getUserByPhone(phone);
            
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
            if (creditBtn) {
                creditBtn.addEventListener('click', () => this.handleCreditBalance());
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

        // Add global window method for HTML onclick
        window.resetScanner = () => this.resetScanner();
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
            // Credit operation: (type, amount, callback)
            actualCallback = productNameOrCallback;
        } else {
            // Debit operation: (type, amount, productName, callback)
            productName = productNameOrCallback;
            actualCallback = callback;
        }

        const productInfo = productName ? `<p><strong>Produto:</strong> ${productName}</p>` : '';
        
        const modalHtml = `
            <div id="confirmation-modal" class="modal confirmation-modal">
                <div class="modal-content">
                    <h2>${type === 'credit' ? 'Confirmar operação de Crédito?' : 'Confirmar operação de Débito?'}</h2>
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

}

document.addEventListener('DOMContentLoaded', () => {
    try {
        new ScannerComponent();
    } catch (error) {
        console.error('Erro ao inicializar ScannerComponent:', error);
    }
});
