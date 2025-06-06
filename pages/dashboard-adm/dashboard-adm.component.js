class DashboardComponent {
    constructor() {
        this.transactionData = [];
        this.charts = {};
        this.init();
    }

    async init() {
        this.checkAdminAccess();
        this.setupEventListeners();
        await this.loadDashboardData();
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

    setupEventListeners() {
        const backBtn = document.getElementById('back-btn');
        if (backBtn) {
            backBtn.addEventListener('click', () => {
                window.location.href = '/pages/login/login.component.html';
            });
        }
    }

    async loadDashboardData() {
        try {
            this.showLoading();
            const response = await window.ApiService.getDashboard();
            
            if (response.success && response.transacoes) {
                // Filter out incomplete transactions
                this.transactionData = response.transacoes.filter(transaction => {
                    return transaction.Dt_Transacao && 
                           transaction.Valor_Transacao !== undefined && 
                           transaction.Telefone && 
                           transaction.Telefone > 0 &&
                           transaction.Guuid &&
                           transaction.Guuid.length > 10; // Valid GUID should be longer than 10 chars
                });
                
                this.updateSummaryCards();
                this.createCharts();
                this.populateTransactionsTable();
                this.showDashboard();
            } else {
                throw new Error('Dados inválidos recebidos da API');
            }
        } catch (error) {
            console.error('Erro ao carregar dashboard:', error);
            this.showError(error.message || 'Erro ao carregar dados do dashboard');
        }
    }

    showLoading() {
        document.getElementById('loading-indicator').classList.remove('hidden');
        document.getElementById('dashboard-content').classList.add('hidden');
        document.getElementById('error-message').classList.add('hidden');
    }

    showDashboard() {
        document.getElementById('loading-indicator').classList.add('hidden');
        document.getElementById('dashboard-content').classList.remove('hidden');
        document.getElementById('error-message').classList.add('hidden');
    }

    showError(message) {
        document.getElementById('loading-indicator').classList.add('hidden');
        document.getElementById('dashboard-content').classList.add('hidden');
        document.getElementById('error-message').classList.remove('hidden');
        document.getElementById('error-text').textContent = message;
    }

    updateSummaryCards() {
        const totalTransactions = this.transactionData.length;
        
        const credits = this.transactionData.filter(t => t.Tipo_Operacao === 'credito');
        const debits = this.transactionData.filter(t => t.Tipo_Operacao === 'debito');
        const refunds = this.transactionData.filter(t => t.Tipo_Operacao === 'estorno' || (!t.Tipo_Operacao && t.Motivo));
        
        const totalCredits = credits.reduce((sum, t) => sum + (t.Valor_Transacao || 0), 0);
        const totalDebits = debits.reduce((sum, t) => sum + (t.Valor_Transacao || 0), 0);
        const totalRefunds = refunds.reduce((sum, t) => sum + (t.Valor_Transacao || 0), 0);
        
        const totalVolume = totalCredits + totalDebits + totalRefunds;

        document.getElementById('total-transactions').textContent = totalTransactions.toLocaleString();
        document.getElementById('total-volume').textContent = this.formatCurrency(totalVolume);
        document.getElementById('total-credits').textContent = this.formatCurrency(totalCredits);
        document.getElementById('total-debits').textContent = this.formatCurrency(totalDebits);
        document.getElementById('total-refunds').textContent = this.formatCurrency(totalRefunds);
    }

    createCharts() {
        this.createTransactionTypeChart();
        this.createDailyVolumeChart();
        this.createRefundReasonsChart();
        this.createHourlyChart();
    }

    createTransactionTypeChart() {
        const ctx = document.getElementById('transactionTypeChart').getContext('2d');
        
        const typeData = this.transactionData.reduce((acc, transaction) => {
            let type = transaction.Tipo_Operacao;
            // Handle transactions without Tipo_Operacao but with Motivo (these are estornos)
            if (!type && transaction.Motivo) {
                type = 'estorno';
            }
            if (type) {
                acc[type] = (acc[type] || 0) + (transaction.Valor_Transacao || 0);
            }
            return acc;
        }, {});

        this.charts.transactionType = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: Object.keys(typeData).map(key => this.capitalizeFirst(key)),
                datasets: [{
                    data: Object.values(typeData),
                    backgroundColor: [
                        '#10b981', // credito - green
                        '#f59e0b', // debito - yellow
                        '#ef4444'  // estorno - red
                    ],
                    borderWidth: 2,
                    borderColor: '#ffffff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 20,
                            usePointStyle: true
                        }
                    }
                }
            }
        });
    }

    createDailyVolumeChart() {
        const ctx = document.getElementById('dailyVolumeChart').getContext('2d');
        
        const dailyData = this.transactionData.reduce((acc, transaction) => {
            const date = new Date(transaction.Dt_Transacao).toLocaleDateString('pt-BR');
            acc[date] = (acc[date] || 0) + transaction.Valor_Transacao;
            return acc;
        }, {});

        const sortedDates = Object.keys(dailyData).sort((a, b) => {
            return new Date(a.split('/').reverse().join('-')) - new Date(b.split('/').reverse().join('-'));
        });

        this.charts.dailyVolume = new Chart(ctx, {
            type: 'line',
            data: {
                labels: sortedDates,
                datasets: [{
                    label: 'Volume Diário (R$)',
                    data: sortedDates.map(date => dailyData[date]),
                    borderColor: '#6366f1',
                    backgroundColor: 'rgba(99, 102, 241, 0.1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function(value) {
                                return 'R$ ' + value.toFixed(2);
                            }
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: false
                    }
                }
            }
        });
    }

    createRefundReasonsChart() {
        const ctx = document.getElementById('refundReasonsChart').getContext('2d');
        
        // Include both transactions with Tipo_Operacao === 'estorno' and those without Tipo_Operacao but with Motivo
        const refunds = this.transactionData.filter(t => 
            t.Tipo_Operacao === 'estorno' || (!t.Tipo_Operacao && t.Motivo)
        );
        
        const reasonData = refunds.reduce((acc, transaction) => {
            const reason = transaction.Motivo || 'Não informado';
            acc[reason] = (acc[reason] || 0) + 1;
            return acc;
        }, {});

        const sortedReasons = Object.entries(reasonData)
            .sort(([,a], [,b]) => b - a)
            .slice(0, 5); // Top 5 reasons

        this.charts.refundReasons = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: sortedReasons.map(([reason]) => reason),
                datasets: [{
                    label: 'Quantidade',
                    data: sortedReasons.map(([, count]) => count),
                    backgroundColor: '#ef4444',
                    borderColor: '#dc2626',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: false
                    }
                }
            }
        });
    }

    createHourlyChart() {
        const ctx = document.getElementById('hourlyChart').getContext('2d');
        
        const hourlyData = this.transactionData.reduce((acc, transaction) => {
            const hour = new Date(transaction.Dt_Transacao).getHours();
            acc[hour] = (acc[hour] || 0) + 1;
            return acc;
        }, {});

        const hours = Array.from({length: 24}, (_, i) => i);
        const data = hours.map(hour => hourlyData[hour] || 0);

        this.charts.hourly = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: hours.map(h => `${h}:00`),
                datasets: [{
                    label: 'Transações',
                    data: data,
                    backgroundColor: '#8b5cf6',
                    borderColor: '#7c3aed',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: false
                    }
                }
            }
        });
    }

    populateTransactionsTable() {
        const tbody = document.getElementById('transactions-tbody');
        tbody.innerHTML = '';

        // Show last 20 transactions, sorted by date (newest first)
        const recentTransactions = this.transactionData
            .sort((a, b) => new Date(b.Dt_Transacao) - new Date(a.Dt_Transacao))
            .slice(0, 20);

        recentTransactions.forEach(transaction => {
            const row = document.createElement('tr');
            
            const date = new Date(transaction.Dt_Transacao);
            const formattedDate = date.toLocaleDateString('pt-BR') + ' ' + date.toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'});
            
            // Handle transactions without Tipo_Operacao but with Motivo (these are estornos)
            let operationType = transaction.Tipo_Operacao;
            if (!operationType && transaction.Motivo) {
                operationType = 'estorno';
            }
            
            const typeClass = operationType || '';
            const valueClass = operationType === 'credito' ? 'positive' : 'negative';
            const valuePrefix = operationType === 'credito' ? '+' : '-';
            
            row.innerHTML = `
                <td>${formattedDate}</td>
                <td>${this.formatPhone(transaction.Telefone || '')}</td>
                <td><span class="transaction-type ${typeClass}">${this.capitalizeFirst(operationType)}</span></td>
                <td class="transaction-value ${valueClass}">${valuePrefix}${this.formatCurrency(transaction.Valor_Transacao || 0)}</td>
                <td>${transaction.Motivo || '-'}</td>
                <td>${transaction.Atendente_Id || '-'}</td>
            `;
            
            tbody.appendChild(row);
        });
    }

    formatCurrency(value) {
        return new Intl.NumberFormat('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        }).format(value);
    }

    formatPhone(phone) {
        if (!phone) return '';
        const phoneStr = phone.toString();
        if (phoneStr.length === 11) {
            return `(${phoneStr.slice(0, 2)}) ${phoneStr.slice(2, 7)}-${phoneStr.slice(7)}`;
        }
        return phoneStr;
    }

    capitalizeFirst(str) {
        if (!str || typeof str !== 'string') {
            return str || '';
        }
        return str.charAt(0).toUpperCase() + str.slice(1);
    }
}

// Initialize dashboard when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new DashboardComponent();
});
