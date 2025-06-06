class AdminComponent {
    constructor() {
        this.initializeComponent();
    }

    initializeComponent() {
        // Check if user is logged in and is admin
        this.checkAdminAccess();
        
        // Set welcome message with user name
        this.setWelcomeMessage();
        
        // Setup event listeners
        this.setupEventListeners();
    }

    checkAdminAccess() {
        debugger
        const user = window.SessionService.getUser();
        const userRole = window.SessionService.getUserRoleADM();
        
        if (!user || userRole !== window.CONFIG.ROLES.ADMIN) {
            // Redirect to login if not admin
            window.location.href = '/pages/login/login.component.html';
            return;
        }
    }

    setWelcomeMessage() {
        const user = window.SessionService.getUser();
        const welcomeText = document.getElementById('welcome-text');
        
        if (user && user.nome) {
            welcomeText.textContent = `Bem-vindo, ${user.nome}!`;
        }
    }

    setupEventListeners() {
        // Dashboard button
        const dashboardBtn = document.getElementById('dashboard-btn');
        if (dashboardBtn) {
            dashboardBtn.addEventListener('click', () => {
                window.location.href = '/pages/dashboard-adm/dashboard-adm.component.html';
            });
        }

        // QR Batch button
        const qrBatchBtn = document.getElementById('qr-batch-btn');
        if (qrBatchBtn) {
            qrBatchBtn.addEventListener('click', () => {
                window.location.href = '/pages/qr-batch/qr-batch.component.html';
            });
        }

        // Logout button
        const logoutBtn = document.getElementById('logout-btn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => {
                this.handleLogout();
            });
        }
    }

    handleLogout() {
        // Clear session
        window.SessionService.clearSession();
        
        // Redirect to login
        window.location.href = '/pages/login/login.component.html';
    }
}

// Initialize component when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new AdminComponent();
});
