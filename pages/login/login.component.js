class LoginComponent {
    constructor() {
        this.elements = {};
        this.validDDDs = [
            '11', '12', '13', '14', '15', '16', '17', '18', '19', // SP
            '21', '22', '24', '27', '28', // RJ, ES
            '31', '32', '33', '34', '35', '37', '38', // MG
            '41', '42', '43', '44', '45', '46', '47', '48', '49', // PR, SC
            '51', '53', '54', '55', // RS
            '61', '62', '63', '64', '65', '66', '67', '68', '69', // Centro-Oeste, Norte
            '71', '73', '74', '75', '77', '79', // BA, SE
            '81', '82', '83', '84', '85', '86', '87', '88', '89', // Nordeste
            '91', '92', '93', '94', '95', '96', '97', '98', '99' // Norte
        ];
        this.invalidPatterns = Array.from({ length: 10 }, (_, i) => `${i}`.repeat(11));
        this.errorTimeout = null;
    }

    init() {
        this.clearSession();
        this.cacheElements();
        this.setupEventListeners();
        this.setupPhoneMask();
        this.elements.phoneInput.focus();
    }

    clearSession() {
        localStorage.removeItem('currentUser');
        window.SessionService.clear();
    }

    cacheElements() {
        const elementIds = [
            'qr-scanner-btn', 'phone-input', 'login-btn', 
            'error-message', 'error-text', 'loading-indicator'
        ];
        
        elementIds.forEach(id => {
            this.elements[this.toCamelCase(id)] = document.getElementById(id);
        });
    }

    toCamelCase(str) {
        return str.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    }

    setupPhoneMask() {
        $('#phone-input').mask('(00) 90000-0000', {
            placeholder: '(11) 99999-9999'
        });
    }

    setupEventListeners() {
        this.elements.qrScannerBtn.addEventListener('click', () => this.handleQrScanner());
        this.elements.loginBtn.addEventListener('click', () => this.handleLogin());
        this.elements.phoneInput.addEventListener('input', () => this.updateButtonState());
        this.elements.phoneInput.addEventListener('paste', () => setTimeout(() => this.updateButtonState(), 100));
        this.elements.phoneInput.addEventListener('keypress', (e) => this.handleKeyPress(e));
    }

    handleQrScanner() {
        // Create a temporary scanner for GUID reading
        this.showGuidScanner();
    }

    showGuidScanner() {
        // Hide login form and show scanner
        const loginContainer = document.querySelector('.login-container');
        loginContainer.innerHTML = `
            <img src="/assets/images/qr-master-logo.png" alt="Logo Quermesse" class="logo">
            <h3>Escaneie o Cartão Físico</h3>
            <div id="qr-reader" style="width: 100%; max-width: 400px; margin: 20px auto;"></div>
            <div id="scanner-status" style="text-align: center; margin: 20px 0; color: #6b7280;">
                <p>Posicione o QR Code do cartão na área de leitura</p>
            </div>
            <button id="back-to-login" class="btn-secondary" style="margin-top: 20px;">
                ← Voltar ao Login
            </button>
        `;

        // Setup back button
        document.getElementById('back-to-login').addEventListener('click', () => {
            window.location.reload();
        });

        // Initialize scanner
        this.initGuidScanner();
    }

    async initGuidScanner() {
        try {
            // Load Html5Qrcode library if not already loaded
            if (typeof Html5Qrcode === 'undefined') {
                await this.loadHtml5QrcodeLibrary();
            }

            const html5QrCode = new Html5Qrcode("qr-reader");
            
            // Get cameras and start scanner
            const cameras = await Html5Qrcode.getCameras();
            if (!cameras || cameras.length === 0) {
                this.showError('Nenhuma câmera encontrada');
                return;
            }

            await html5QrCode.start(
                { facingMode: "environment" },
                { 
                    fps: 10,
                    qrbox: { width: 250, height: 250 }
                },
                (decodedText) => this.handleGuidScanSuccess(decodedText, html5QrCode),
                (error) => console.warn('Scanner error:', error)
            );

        } catch (error) {
            console.error('Scanner initialization error:', error);
            this.showError('Erro ao inicializar scanner. Verifique as permissões da câmera.');
        }
    }

    loadHtml5QrcodeLibrary() {
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://unpkg.com/html5-qrcode';
            script.onload = resolve;
            script.onerror = reject;
            document.head.appendChild(script);
        });
    }

    async handleGuidScanSuccess(decodedText, scanner) {
        try {
            // Stop scanner
            await scanner.stop();
            
            // Check if it's a valid GUID
            if (this.isValidGuid(decodedText)) {
                // First check if GUID already has a phone number linked
                try {
                    this.setLoadingState(true);
                    const existingGuidData = await window.ApiService.getUserByPhone(null, decodedText);
                    
                    if (existingGuidData && existingGuidData.telefone && existingGuidData.Tipo_Qrcode === "pre_impresso") {
                        // GUID already has a phone number linked, log in directly
                        window.SessionService.setUser(existingGuidData);
                        this.redirectBasedOnRole(existingGuidData);
                        return;
                    } else {
                        // GUID doesn't have a phone number linked, ask for it
                        this.showPhoneInputModal(decodedText);
                    }
                } catch (error) {
                    console.error('Error checking existing GUID:', error);
                    // If there's an error checking, proceed with phone input modal
                    this.showPhoneInputModal(decodedText);
                } finally {
                    this.setLoadingState(false);
                }
            } else {
                this.showError('QR Code inválido. Deve ser um cartão físico válido.');
                // Restart scanner after error
                setTimeout(() => this.initGuidScanner(), 2000);
            }
        } catch (error) {
            console.error('Error processing scan:', error);
            this.showError('Erro ao processar QR Code');
        }
    }

    isValidGuid(text) {
        const guidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
        return guidRegex.test(text);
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
                    <h2 style="margin-bottom: 20px; color: #2d3748;">Cartão Reconhecido!</h2>
                    <p style="margin-bottom: 20px; color: #6b7280;">Digite o telefone que será vinculado a este cartão:</p>
                    
                    <div class="input-group" style="margin-bottom: 20px; text-align: left;">
                        <label for="modal-phone-input" style="display: block; margin-bottom: 8px; font-weight: 600; color: #4a5568;">Telefone:</label>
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
                        ">Confirmar</button>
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
            this.initGuidScanner(); // Restart scanner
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
                this.initGuidScanner(); // Restart scanner
            }
        });
    }

    async handlePhoneConfirmation(guid, phoneValue, modal) {
        const phone = this.cleanPhone(phoneValue);
        
        if (!this.isValidCellPhone(phone)) {
            this.showError('Número de celular inválido');
            return;
        }

        try {
            modal.remove();
            this.setLoadingState(true);
            
            // Call API with both phone and guid
            const userData = await window.ApiService.getUserByPhone(phone, guid);
            
            if (userData) {
                window.SessionService.setUser(userData);
                this.redirectBasedOnRole(userData);
            } else {
                this.showError('Erro ao processar cartão físico');
            }
        } catch (error) {
            console.error('Error processing phone with GUID:', error);
            this.showError('Erro ao processar cartão físico. Tente novamente.');
        } finally {
            this.setLoadingState(false);
        }
    }


    handleKeyPress(e) {
        if (e.key === 'Enter' && !this.elements.loginBtn.disabled) {
            this.elements.loginBtn.click();
        }
    }


    async handleLogin() {
        const phone = this.cleanPhone(this.elements.phoneInput.value);
        
        if (!this.isValidCellPhone(phone)) {
            this.showError('Número de celular inválido');
            return;
        }

        if (this.handleDevMode(phone)) return;

        try {
            this.setLoadingState(true);
            // Regular login without GUID
            const userData = await window.ApiService.getUserByPhone(phone);
            
            if (userData) {
                window.SessionService.setUser(userData);
                this.redirectBasedOnRole(userData);
            } else {
                this.showError('Usuário não encontrado');
            }
        } catch (error) {
            console.error('Login error:', error);
            this.showError('Erro ao fazer login. Tente novamente.');
        } finally {
            this.setLoadingState(false);
        }
    }

    handleDevMode(phone) {
        const urlParams = new URLSearchParams(window.location.search);
        const isDevMode = urlParams.has('dev');
        
        if (isDevMode && phone === '11999999999') {
            window.SessionService.setUser({
                Cargo: window.CONFIG.ROLES.ENTRY_ATTENDANT,
                Nome: 'Atendente de Entrada (Dev)',
                Id: 'DEV-ATENDENTE-ENTRADA'
            });
            window.location.href = '/pages/scanner/scanner.component.html';
            return true;
        }
        return false;
    }

    setLoadingState(isLoading) {
        this.elements.loadingIndicator.style.display = isLoading ? 'block' : 'none';
        this.elements.loginBtn.disabled = isLoading;
        this.elements.loginBtn.textContent = isLoading ? 'Verificando...' : 'Acessar';
    }

    cleanPhone(phone) {
        return phone.replace(/\D/g, '');
    }

    isValidCellPhone(phone) {
        const cleanedPhone = this.cleanPhone(phone);
        
        if (cleanedPhone.length !== 11) return false;
        if (this.invalidPatterns.includes(cleanedPhone)) return false;
        
        const ddd = cleanedPhone.substring(0, 2);
        const cellNumber = cleanedPhone.substring(2);
        
        return this.validDDDs.includes(ddd) && 
               cellNumber.startsWith('9') && 
               cellNumber.length === 9;
    }

    getValidationMessage(phone) {
        const cleanedPhone = this.cleanPhone(phone);
        
        if (cleanedPhone.length === 0) return '';
        if (cleanedPhone.length < 11) return 'Número incompleto. Digite (DDD) + 9 dígitos do celular.';
        if (cleanedPhone.length > 11) return 'Número muito longo. Use apenas (DDD) + 9 dígitos do celular.';
        
        const ddd = cleanedPhone.substring(0, 2);
        const cellNumber = cleanedPhone.substring(2);
        
        if (!this.validDDDs.includes(ddd)) {
            return `DDD ${ddd} não é válido. Verifique o código da sua região.`;
        }
        
        if (!cellNumber.startsWith('9')) {
            return 'Apenas números de celular são aceitos. Celulares começam com 9.';
        }
        
        if (this.invalidPatterns.includes(cleanedPhone)) {
            return 'Número inválido. Digite um número de celular real.';
        }
        
        return '';
    }

    updateButtonState() {
        const currentInput = this.elements.phoneInput.value;
        const isValid = this.isValidCellPhone(currentInput);
        const validationMessage = this.getValidationMessage(currentInput);
        const hasInput = this.cleanPhone(currentInput).length > 0;
        
        this.elements.loginBtn.disabled = !isValid;
        this.updateInputStyling(isValid, hasInput);
        this.handleValidationMessage(validationMessage, hasInput);
    }

    updateInputStyling(isValid, hasInput) {
        const input = this.elements.phoneInput;
        
        if (hasInput) {
            const color = isValid ? '#10b981' : '#ef4444';
            const shadowColor = isValid ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)';
            
            input.style.borderColor = color;
            input.style.boxShadow = `0 0 0 3px ${shadowColor}`;
        } else {
            input.style.borderColor = '#e2e8f0';
            input.style.boxShadow = 'none';
        }
    }

    handleValidationMessage(message, hasInput) {
        if (message && hasInput) {
            this.showError(message);
        } else {
            this.hideError();
        }
    }

    showError(message) {
        this.elements.errorText.textContent = message;
        this.elements.errorMessage.style.display = 'flex';
        this.elements.errorMessage.classList.add('show');
        
        if (this.errorTimeout) {
            clearTimeout(this.errorTimeout);
        }
        
        this.errorTimeout = setTimeout(() => this.hideError(), 5000);
    }

    hideError() {
        this.elements.errorMessage.classList.remove('show');
        setTimeout(() => {
            this.elements.errorMessage.style.display = 'none';
        }, 300);
    }

    redirectBasedOnRole(userData) {
        const routes = {
            [window.CONFIG.ROLES.ADMIN]: '/pages/admin/admin.component.html',
            [window.CONFIG.ROLES.GUEST]: '/pages/convidado/convidado.component.html',
            [window.CONFIG.ROLES.ENTRY_ATTENDANT]: '/pages/scanner/scanner.component.html',
            [window.CONFIG.ROLES.BOOTH_ATTENDANT]: '/pages/scanner/scanner.component.html'
        };

        // Check for admin role first
        if (userData.cargo === window.CONFIG.ROLES.ADMIN) {
            window.location.href = routes[window.CONFIG.ROLES.ADMIN];
            return;
        }

        // Verificação específica para convidado
        debugger
        if ((userData.Tipo_Qrcode === 'dinamico' || userData.Tipo_Qrcode === 'pre_impresso') && userData.tipo === window.CONFIG.ROLES.GUEST) {
            window.location.href = routes[window.CONFIG.ROLES.GUEST];
        } else if (routes[userData.cargo]) {
            window.location.href = routes[userData.cargo];
        } else {
            debugger
            this.showError('Função de usuário não reconhecida');
        }
    }
}

// Inicialização
document.addEventListener('DOMContentLoaded', () => {
    const loginComponent = new LoginComponent();
    loginComponent.init();
});
