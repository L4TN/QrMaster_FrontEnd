class DashboardComponent {
    constructor() {
        this.transactionData = [];
        this.stockData = [];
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
            
            // Load both dashboard and stock data
            const [dashboardResponse, stockResponse] = await Promise.all([
                window.ApiService.getDashboard(),
                window.ApiService.getProductsStock()
            ]);
            
            if (dashboardResponse.success && dashboardResponse.transacoes) {
                // Filter out incomplete transactions
                this.transactionData = dashboardResponse.transacoes.filter(transaction => {
                    return transaction.Dt_Transacao && 
                           transaction.Valor_Transacao !== undefined && 
                           transaction.Telefone && 
                           transaction.Telefone > 0 &&
                           transaction.Guuid &&
                           transaction.Guuid.length > 10; // Valid GUID should be longer than 10 chars
                });
                
                // Process stock data - handle both direct array and wrapped response
                if (stockResponse) {
                    if (stockResponse.success && stockResponse.data) {
                        this.stockData = stockResponse.data;
                    } else if (Array.isArray(stockResponse)) {
                        this.stockData = stockResponse;
                    } else {
                        this.stockData = [];
                    }
                }
                
                this.updateSummaryCards();
                this.createCharts();
                this.populateProductsTable();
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
        this.createStockChart();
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

    createStockChart() {
        const ctx = document.getElementById('stockChart').getContext('2d');
        
        // Debug: Log stock data to console
        console.log('Stock data received:', this.stockData);
        
        // Calculate consumed products from transaction history
        const consumedProducts = this.transactionData
            .filter(transaction => transaction.Tipo_Operacao === 'debito' && transaction.Produto)
            .reduce((acc, transaction) => {
                // Find product in CARDAPIO by name
                const product = window.CONFIG.CARDAPIO.find(p => p.item === transaction.Produto);
                if (product) {
                    acc[product.index] = (acc[product.index] || 0) + 1;
                }
                return acc;
            }, {});

        // Prepare chart data by correlating stock data with CARDAPIO
        const labels = [];
        const stockQuantities = [];
        const consumedQuantities = [];
        const remainingQuantities = [];

        // Check if we have stock data
        if (!this.stockData || this.stockData.length === 0) {
            // Show message if no stock data
            ctx.font = '16px Arial';
            ctx.fillStyle = '#6b7280';
            ctx.textAlign = 'center';
            ctx.fillText('Nenhum dado de estoque disponível', ctx.canvas.width / 2, ctx.canvas.height / 2);
            return;
        }

        // Process stock data
        this.stockData.forEach(stockItem => {
            const productIndex = parseInt(stockItem.Index);
            const stockQty = parseInt(stockItem.Qnt) || 0;
            const consumedQty = consumedProducts[productIndex] || 0;
            const remainingQty = Math.max(0, stockQty - consumedQty);

            // Find product name from CARDAPIO
            const product = window.CONFIG.CARDAPIO.find(p => p.index === productIndex);
            if (product) {
                labels.push(product.item.length > 15 ? product.item.substring(0, 15) + '...' : product.item);
                stockQuantities.push(stockQty);
                consumedQuantities.push(consumedQty);
                remainingQuantities.push(remainingQty);
            } else {
                // Show products even if not in CARDAPIO
                labels.push(`Produto ${productIndex}`);
                stockQuantities.push(stockQty);
                consumedQuantities.push(consumedQty);
                remainingQuantities.push(remainingQty);
            }
        });

        // Debug: Log processed data
        console.log('Chart data:', { labels, stockQuantities, consumedQuantities, remainingQuantities });

        this.charts.stock = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Estoque Inicial',
                        data: stockQuantities,
                        backgroundColor: 'rgba(34, 197, 94, 0.7)',
                        borderColor: '#22c55e',
                        borderWidth: 1
                    },
                    {
                        label: 'Consumido',
                        data: consumedQuantities,
                        backgroundColor: 'rgba(239, 68, 68, 0.7)',
                        borderColor: '#ef4444',
                        borderWidth: 1
                    },
                    {
                        label: 'Restante',
                        data: remainingQuantities,
                        backgroundColor: 'rgba(59, 130, 246, 0.7)',
                        borderColor: '#3b82f6',
                        borderWidth: 1
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    x: {
                        ticks: {
                            maxRotation: 45,
                            minRotation: 45,
                            font: {
                                size: 10
                            }
                        }
                    },
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: Math.max(1, Math.max(...stockQuantities) / 20) // Dynamic step size
                        }
                    }
                },
                plugins: {
                    legend: {
                        position: 'top',
                        labels: {
                            padding: 15,
                            usePointStyle: true,
                            font: {
                                size: 11
                            }
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const datasetLabel = context.dataset.label;
                                const value = context.parsed.y;
                                return `${datasetLabel}: ${value}`;
                            },
                            afterLabel: function(context) {
                                if (context.datasetIndex === 2) { // Remaining stock
                                    const stockQty = stockQuantities[context.dataIndex];
                                    const consumedQty = consumedQuantities[context.dataIndex];
                                    const percentage = stockQty > 0 ? ((stockQty - consumedQty) / stockQty * 100).toFixed(1) : 0;
                                    return `${percentage}% do estoque inicial`;
                                }
                                return '';
                            }
                        }
                    }
                }
            }
        });
    }

    createRefundReasonsChart() {
        const ctx = document.getElementById('refundReasonsChart').getContext('2d');
        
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

    populateProductsTable() {
        const tbody = document.getElementById('products-tbody');
        tbody.innerHTML = '';

        // Calculate consumed products from transaction history
        const consumedProducts = this.transactionData
            .filter(transaction => transaction.Tipo_Operacao === 'debito' && transaction.Produto)
            .reduce((acc, transaction) => {
                const product = window.CONFIG.CARDAPIO.find(p => p.item === transaction.Produto);
                if (product) {
                    acc[product.index] = (acc[product.index] || 0) + 1;
                }
                return acc;
            }, {});

        // Create product data array combining CARDAPIO with stock and sales data
        const productData = [];
        
        // Process each product in CARDAPIO
        window.CONFIG.CARDAPIO.forEach(product => {
            const stockItem = this.stockData.find(s => parseInt(s.Index) === product.index);
            const initialStock = stockItem ? parseInt(stockItem.Qnt) || 0 : 0;
            const sold = consumedProducts[product.index] || 0;
            const remaining = Math.max(0, initialStock - sold);
            const soldPercentage = initialStock > 0 ? (sold / initialStock * 100) : 0;
            const revenue = sold * product.preco;

            productData.push({
                name: product.item,
                price: product.preco,
                initialStock,
                sold,
                remaining,
                soldPercentage,
                revenue
            });
        });

        // Sort by revenue (highest first)
        productData.sort((a, b) => b.revenue - a.revenue);

        productData.forEach(product => {
            const row = document.createElement('tr');
            
            // Determine stock status
            let stockStatus, stockClass;
            if (product.remaining === 0) {
                stockStatus = 'Esgotado';
                stockClass = 'stock-out';
            } else if (product.soldPercentage >= 80) {
                stockStatus = 'Crítico';
                stockClass = 'stock-low';
            } else if (product.soldPercentage >= 50) {
                stockStatus = 'Médio';
                stockClass = 'stock-medium';
            } else {
                stockStatus = 'Alto';
                stockClass = 'stock-high';
            }

            // Determine overall status
            let statusClass, statusText;
            if (product.soldPercentage >= 80) {
                statusClass = 'status-excellent';
                statusText = 'Excelente';
            } else if (product.soldPercentage >= 50) {
                statusClass = 'status-good';
                statusText = 'Bom';
            } else if (product.soldPercentage >= 20) {
                statusClass = 'status-warning';
                statusText = 'Regular';
            } else {
                statusClass = 'status-critical';
                statusText = 'Baixo';
            }

            // Color for percentage bar
            let barColor;
            if (product.soldPercentage >= 80) barColor = '#059669';
            else if (product.soldPercentage >= 50) barColor = '#0891b2';
            else if (product.soldPercentage >= 20) barColor = '#d97706';
            else barColor = '#dc2626';

            row.innerHTML = `
                <td>
                    <div class="product-name">${product.name}</div>
                </td>
                <td>
                    <div class="product-price">${this.formatCurrency(product.price)}</div>
                </td>
                <td>
                    <strong>${product.initialStock}</strong>
                </td>
                <td>
                    <strong style="color: #dc2626;">${product.sold}</strong>
                </td>
                <td>
                    <span class="stock-badge ${stockClass}">${product.remaining}</span>
                </td>
                <td>
                    <div class="percentage-bar">
                        <div class="percentage-fill" style="width: ${product.soldPercentage}%; background: ${barColor};"></div>
                    </div>
                    <div class="percentage-text">${product.soldPercentage.toFixed(1)}%</div>
                </td>
                <td>
                    <div class="revenue-value">${this.formatCurrency(product.revenue)}</div>
                </td>
                <td>
                    <div class="status-indicator ${statusClass}">
                        <div class="status-icon"></div>
                        ${statusText}
                    </div>
                </td>
            `;
            
            tbody.appendChild(row);
        });
    }

    populateTransactionsTable() {
        const tbody = document.getElementById('transactions-tbody');
        tbody.innerHTML = '';

        const recentTransactions = this.transactionData
            .sort((a, b) => new Date(b.Dt_Transacao) - new Date(a.Dt_Transacao))
            .slice(0, 20);

        recentTransactions.forEach(transaction => {
            const row = document.createElement('tr');
            
            const date = new Date(transaction.Dt_Transacao);
            const formattedDate = date.toLocaleDateString('pt-BR') + ' ' + date.toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'});
            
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

document.addEventListener('DOMContentLoaded', () => {
    new DashboardComponent();
});
