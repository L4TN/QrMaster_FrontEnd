class LoginComponent {
    constructor() {
        this.elements = {};
        this.validDDDs = [
            '11', '12', '13', '14', '15', '16', '17', '18', '19',
            '21', '22', '24', '27', '28', '31', '32', '33', '34', '35', '37', '38',
            '41', '42', '43', '44', '45', '46', '47', '48', '49', '51', '53', '54', '55',
            '61', '62', '63', '64', '65', '66', '67', '68', '69', '71', '73', '74', '75', '77', '79',
            '81', '82', '83', '84', '85', '86', '87', '88', '89', '91', '92', '93', '94', '95', '96', '97', '98', '99'
        ];
        this.invalidPatterns = Array.from({ length: 10 }, (_, i) => `${i}`.repeat(11));
    }

    init() {
        debugger
        this.clearSession();
        this.cacheElements();
        this.setupEventListeners();
        this.setupPhoneMask();
        this.elements.phoneInput.focus();
    }

    clearSession() {
        debugger
        localStorage.removeItem('currentUser');
        window.SessionService?.clear();
    }

    cacheElements() {
        debugger
        const ids = ['qr-scanner-btn', 'phone-input', 'login-btn', 'error-message', 'error-text', 'loading-indicator'];
        ids.forEach(id => {
            this.elements[id.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = document.getElementById(id);
        });
    }

    setupPhoneMask() {
        debugger
        $('#phone-input').mask('(00) 90000-0000', { placeholder: '(11) 99999-9999' });
    }

    setupEventListeners() {
        debugger
        this.elements.qrScannerBtn?.addEventListener('click', () => this.handleQrScanner());
        this.elements.loginBtn.addEventListener('click', () => this.handleLogin());
        this.elements.phoneInput.addEventListener('input', () => this.updateButtonState());
        this.elements.phoneInput.addEventListener('paste', () => setTimeout(() => this.updateButtonState(), 100));
        this.elements.phoneInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !this.elements.loginBtn.disabled) {
                this.elements.loginBtn.click();
            }
        });
    }

    async handleQrScanner() {
        debugger
        try {
            const template = await this.loadTemplate('qr-scanner-template.html');
            document.querySelector('.login-container').innerHTML = template;
            
            document.getElementById('back-to-login').addEventListener('click', () => window.location.reload());
            await this.initQrScanner();
        } catch (error) {
            this.showError('Erro ao carregar scanner');
        }
    }

    async initQrScanner() {
        
        try {
            if (typeof Html5Qrcode === 'undefined') {
                await this.loadScript('https://unpkg.com/html5-qrcode');
            }

            const scanner = new Html5Qrcode("qr-reader");
            const cameras = await Html5Qrcode.getCameras();
            
            if (!cameras?.length) {
                this.showError('Nenhuma câmera encontrada');
                return;
            }

            await scanner.start(
                { facingMode: "environment" },
                { fps: 10, qrbox: { width: 250, height: 250 } },
                (text) => this.handleQrSuccess(text, scanner),
                (error) => console.warn('Scanner error:', error)
            );
        } catch (error) {
            this.showError('Erro ao inicializar scanner. Verifique as permissões da câmera.');
        }
    }

    loadScript(src) {
        
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = src;
            script.onload = resolve;
            script.onerror = reject;
            document.head.appendChild(script);
        });
    }

    async handleQrSuccess(text, scanner) {
        
        try {
            await scanner.stop();
            
            if (!this.isValidGuid(text)) {
                this.showError('QR Code inválido. Deve ser um cartão físico válido.');
                setTimeout(() => this.initQrScanner(), 2000);
                return;
            }

            this.setLoadingState(true);
            
            try {
                const userData = await window.ApiService.getUserByPhone(null, text);
                
                if (userData?.telefone && (userData.tipo_qrcode === "pre_impresso" || userData.Tipo_Qrcode === "pre_impresso")) {
                    this.processUser(userData);
                } else {
                    await this.showPhoneModal(text);
                }
            } catch (error) {
                await this.showPhoneModal(text);
            } finally {
                this.setLoadingState(false);
            }
        } catch (error) {
            this.showError('Erro ao processar QR Code');
        }
    }

    isValidGuid(text) {
        
        return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(text);
    }

    async showPhoneModal(guid) {
        
        try {
            const modalHtml = await this.loadTemplate('phone-modal-template.html');
            document.body.insertAdjacentHTML('beforeend', modalHtml);

            const modal = document.getElementById('phone-modal');
            const phoneInput = document.getElementById('modal-phone-input');
            
            $('#modal-phone-input').mask('(00) 90000-0000', { placeholder: '(11) 99999-9999' });
            phoneInput.focus();

            const handleConfirm = () => this.handlePhoneConfirmation(guid, phoneInput.value, modal);
            const handleCancel = () => { modal.remove(); this.initQrScanner(); };

            document.getElementById('confirm-phone').addEventListener('click', handleConfirm);
            document.getElementById('cancel-phone').addEventListener('click', handleCancel);
            phoneInput.addEventListener('keypress', (e) => e.key === 'Enter' && handleConfirm());
            modal.addEventListener('click', (e) => e.target === modal && handleCancel());
        } catch (error) {
            this.showError('Erro ao carregar modal de telefone');
        }
    }

    async loadTemplate(name) {
        
        const response = await fetch(`/pages/login/templates/${name}`);
        if (!response.ok) throw new Error(`Failed to load template: ${name}`);
        return response.text();
    }

    async handlePhoneConfirmation(guid, phoneValue, modal) {
        
        const phone = this.cleanPhone(phoneValue);
        
        if (!this.isValidPhone(phone)) {
            this.showError('Número de celular inválido');
            return;
        }

        try {
            modal.remove();
            this.setLoadingState(true);
            
            const userData = await window.ApiService.getUserByPhone(phone, guid);
            userData ? this.processUser(userData) : this.showError('Erro ao processar cartão físico');
        } catch (error) {
            this.showError('Erro ao processar cartão físico. Tente novamente.');
        } finally {
            this.setLoadingState(false);
        }
    }

    async handleLogin() {
        
        const phone = this.cleanPhone(this.elements.phoneInput.value);
        
        if (!this.isValidPhone(phone)) {
            this.showError('Número de celular inválido');
            return;
        }

        try {
            this.setLoadingState(true);
            const userData = await window.ApiService.getUserByPhone(phone);
            userData ? this.processUser(userData) : this.showError('Usuário não encontrado');
        } catch (error) {
            this.showError('Erro ao fazer login. Tente novamente.');
        } finally {
            this.setLoadingState(false);
        }
    }

    processUser(userData) {
        
        window.SessionService.setUser(userData);
        this.redirectUser(userData);
    }

    setLoadingState(loading) {
        
        this.elements.loadingIndicator.style.display = loading ? 'block' : 'none';
        this.elements.loginBtn.disabled = loading;
        this.elements.loginBtn.textContent = loading ? 'Verificando...' : 'Acessar';
    }

    cleanPhone(phone) {
        
        return phone.replace(/\D/g, '');
    }

    isValidPhone(phone) {
        
        const clean = this.cleanPhone(phone);
        if (clean.length !== 11 || this.invalidPatterns.includes(clean)) return false;
        
        const ddd = clean.substring(0, 2);
        const number = clean.substring(2);
        
        return this.validDDDs.includes(ddd) && number.startsWith('9') && number.length === 9;
    }

    getValidationMessage(phone) {
        
        const clean = this.cleanPhone(phone);
        
        if (!clean) return '';
        if (clean.length < 11) return 'Número incompleto. Digite (DDD) + 9 dígitos do celular.';
        if (clean.length > 11) return 'Número muito longo. Use apenas (DDD) + 9 dígitos do celular.';
        
        const ddd = clean.substring(0, 2);
        const number = clean.substring(2);
        
        if (!this.validDDDs.includes(ddd)) return `DDD ${ddd} não é válido. Verifique o código da sua região.`;
        if (!number.startsWith('9')) return 'Apenas números de celular são aceitos. Celulares começam com 9.';
        if (this.invalidPatterns.includes(clean)) return 'Número inválido. Digite um número de celular real.';
        
        return '';
    }


    updateButtonState() {
        
        const input = this.elements.phoneInput.value;
        const isValid = this.isValidPhone(input);
        const message = this.getValidationMessage(input);
        const hasInput = this.cleanPhone(input).length > 0;
        
        this.elements.loginBtn.disabled = !isValid;
        this.updateInputStyle(isValid, hasInput);
        hasInput && message ? this.showError(message) : this.hideError();
    }

    updateInputStyle(isValid, hasInput) {
        
        const input = this.elements.phoneInput;
        
        if (hasInput) {
            const color = isValid ? '#10b981' : '#ef4444';
            const shadow = isValid ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)';
            input.style.borderColor = color;
            input.style.boxShadow = `0 0 0 3px ${shadow}`;
        } else {
            input.style.borderColor = '#e2e8f0';
            input.style.boxShadow = 'none';
        }
    }

    showError(message) {
        
        this.elements.errorText.textContent = message;
        this.elements.errorMessage.style.display = 'flex';
        this.elements.errorMessage.classList.add('show');
        
        clearTimeout(this.errorTimeout);
        this.errorTimeout = setTimeout(() => this.hideError(), 5000);
    }

    hideError() {
        
        this.elements.errorMessage.classList.remove('show');
        setTimeout(() => this.elements.errorMessage.style.display = 'none', 300);
    }

redirectUser(userData) {
    const routes = {
        [window.CONFIG.ROLES.ADMIN]: '/pages/admin/admin.component.html',
        [window.CONFIG.ROLES.GUEST]: '/pages/convidado/convidado.component.html',
        [window.CONFIG.ROLES.ENTRY_ATTENDANT]: '/pages/scanner/scanner.component.html',
        [window.CONFIG.ROLES.BOOTH_ATTENDANT]: '/pages/scanner/scanner.component.html'
    };

    const cargo = userData.cargo?.toLowerCase() || '';
    const tipo = userData.tipo?.toLowerCase() || '';
    
    let redirectTo = null;

    if (cargo === window.CONFIG.ROLES.ADMIN.toLowerCase()) {
        redirectTo = routes[window.CONFIG.ROLES.ADMIN];
    } else if (tipo === window.CONFIG.ROLES.GUEST.toLowerCase()) {
        redirectTo = routes[window.CONFIG.ROLES.GUEST];
    } else if (cargo) {
        const matchingRole = Object.keys(routes).find(role => role.toLowerCase() === cargo);
        if (matchingRole) redirectTo = routes[matchingRole];
    }

    redirectTo ? window.location.href = redirectTo : this.showError('Função de usuário não reconhecida');
}
}

document.addEventListener('DOMContentLoaded', () => {
    
    new LoginComponent().init();
});
