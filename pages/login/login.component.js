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
        
        const dashboardBtn = document.getElementById('dashboard-btn');
        if (dashboardBtn) {
            dashboardBtn.addEventListener('click', () => this.handleDashboard());
        }
    }

    handleQrScanner() {
        const userData = {
            Tipo_Qrcode: "",
            exista: "nao",
            historico: [],
            saldo: 0,
            telefone: "",
            tipo: "NAO-IDENTIFICADO"
        };
        
        window.SessionService.setUser(userData);
        window.location.href = '../scanner/scanner.component.html';
    }

    handleKeyPress(e) {
        if (e.key === 'Enter' && !this.elements.loginBtn.disabled) {
            this.elements.loginBtn.click();
        }
    }

    handleDashboard() {
        window.location.href = '/pages/dashboard-adm/dashboard-adm.component.html';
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
            [window.CONFIG.ROLES.GUEST]: '/pages/convidado/convidado.component.html',
            [window.CONFIG.ROLES.ENTRY_ATTENDANT]: '/pages/scanner/scanner.component.html',
            [window.CONFIG.ROLES.BOOTH_ATTENDANT]: '/pages/scanner/scanner.component.html'
        };

        // Verificação específica para convidado
        if (userData.Tipo_Qrcode === 'dinamico' && userData.tipo === window.CONFIG.ROLES.GUEST) {
            window.location.href = routes[window.CONFIG.ROLES.GUEST];
        } else if (routes[userData.cargo]) {
            window.location.href = routes[userData.cargo];
        } else {
            this.showError('Função de usuário não reconhecida');
        }
    }
}

// Inicialização
document.addEventListener('DOMContentLoaded', () => {
    const loginComponent = new LoginComponent();
    loginComponent.init();
});
