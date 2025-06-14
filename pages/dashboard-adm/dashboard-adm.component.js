class DashboardComponent {
    constructor() {
        this.transactionData = [];
        this.stockData = [];
        this.charts = {};
        this.refreshInterval = null;
        this.refreshRate = 5000; // 5 seconds
        this.isRefreshing = false;
        
        // Pagination properties
        this.currentPage = 1;
        this.itemsPerPage = 15;
        this.totalPages = 1;
        this.filteredTransactions = [];
        
        this.init();
    }

    async init() {
        this.checkAdminAccess();
        this.setupEventListeners();
        await this.loadDashboardData();
        this.startAutoRefresh();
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
        if (backBtn) {
            backBtn.addEventListener('click', () => {
                this.stopAutoRefresh();
                window.location.href = '/pages/admin/admin.component.html';
            });
        }

        const downloadProductsBtn = document.getElementById('download-products-pdf');
        if (downloadProductsBtn) {
            downloadProductsBtn.addEventListener('click', () => {
                this.downloadProductsReport();
            });
        }

        // Pagination event listeners
        const itemsPerPageSelect = document.getElementById('items-per-page');
        if (itemsPerPageSelect) {
            itemsPerPageSelect.addEventListener('change', (e) => {
                this.itemsPerPage = parseInt(e.target.value);
                this.currentPage = 1;
                this.updateTransactionsPagination();
            });
        }

        const firstPageBtn = document.getElementById('first-page-btn');
        if (firstPageBtn) {
            firstPageBtn.addEventListener('click', () => {
                this.currentPage = 1;
                this.updateTransactionsPagination();
            });
        }

        const prevPageBtn = document.getElementById('prev-page-btn');
        if (prevPageBtn) {
            prevPageBtn.addEventListener('click', () => {
                if (this.currentPage > 1) {
                    this.currentPage--;
                    this.updateTransactionsPagination();
                }
            });
        }

        const nextPageBtn = document.getElementById('next-page-btn');
        if (nextPageBtn) {
            nextPageBtn.addEventListener('click', () => {
                if (this.currentPage < this.totalPages) {
                    this.currentPage++;
                    this.updateTransactionsPagination();
                }
            });
        }

        const lastPageBtn = document.getElementById('last-page-btn');
        if (lastPageBtn) {
            lastPageBtn.addEventListener('click', () => {
                this.currentPage = this.totalPages;
                this.updateTransactionsPagination();
            });
        }

        // Stop auto-refresh when page becomes hidden
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.stopAutoRefresh();
            } else {
                this.startAutoRefresh();
            }
        });

        // Stop auto-refresh before page unload
        window.addEventListener('beforeunload', () => {
            this.stopAutoRefresh();
        });
    }

    async loadDashboardData(isRefresh = false) {
        try {
            // Don't show loading indicator for refresh operations
            if (!isRefresh) {
                this.showLoading();
            } else {
                this.isRefreshing = true;
                this.showRefreshIndicator();
            }
            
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
                           ((transaction.Telefone && transaction.Telefone !== "N/A" && transaction.Telefone > 0) || 
                            (transaction.Guuid && transaction.Guuid.length > 10) || 
                            (transaction.Guuid_Convidado && transaction.Guuid_Convidado.length > 10)); // Valid transaction should have phone or GUID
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
                
                // Only recreate charts if not refreshing, otherwise just update data
                if (!isRefresh) {
                    this.createCharts();
                } else {
                    this.updateCharts();
                }
                
                this.populateProductsTable();
                this.setupTransactionsPagination();
                
                if (!isRefresh) {
                    this.showDashboard();
                } else {
                    this.hideRefreshIndicator();
                    this.isRefreshing = false;
                }
            } else {
                throw new Error('Dados inválidos recebidos da API');
            }
        } catch (error) {
            console.error('Erro ao carregar dashboard:', error);
            if (!isRefresh) {
                this.showError(error.message || 'Erro ao carregar dados do dashboard');
            } else {
                this.hideRefreshIndicator();
                this.isRefreshing = false;
                // Show a subtle error notification for refresh failures
                this.showRefreshError();
            }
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

    startAutoRefresh() {
        this.stopAutoRefresh(); // Clear any existing interval
        this.refreshInterval = setInterval(async () => {
            if (!this.isRefreshing && !document.hidden) {
                await this.loadDashboardData(true);
            }
        }, this.refreshRate);
    }

    stopAutoRefresh() {
        if (this.refreshInterval) {
            clearInterval(this.refreshInterval);
            this.refreshInterval = null;
        }
    }

    showRefreshIndicator() {
        // Create or show refresh indicator
        let refreshIndicator = document.getElementById('refresh-indicator');
        if (!refreshIndicator) {
            refreshIndicator = document.createElement('div');
            refreshIndicator.id = 'refresh-indicator';
            refreshIndicator.className = 'refresh-indicator';
            refreshIndicator.innerHTML = `
                <div class="refresh-spinner"></div>
                <span>Atualizando dados...</span>
            `;
            document.body.appendChild(refreshIndicator);
        }
        refreshIndicator.style.display = 'flex';
    }

    hideRefreshIndicator() {
        const refreshIndicator = document.getElementById('refresh-indicator');
        if (refreshIndicator) {
            refreshIndicator.style.display = 'none';
        }
    }

    showRefreshError() {
        // Show a temporary error notification
        const errorNotification = document.createElement('div');
        errorNotification.className = 'refresh-error-notification';
        errorNotification.innerHTML = `
            <span class="error-icon">⚠️</span>
            <span>Erro ao atualizar dados</span>
        `;
        document.body.appendChild(errorNotification);
        
        setTimeout(() => {
            errorNotification.remove();
        }, 3000);
    }

    updateCharts() {
        // Update existing charts with new data instead of recreating them
        if (this.charts.transactionType) {
            this.updateTransactionTypeChart();
        }
        if (this.charts.dailyVolume) {
            this.updateDailyVolumeChart();
        }
        if (this.charts.stock) {
            this.updateStockChart();
        }
        if (this.charts.refundReasons) {
            this.updateRefundReasonsChart();
        }
        if (this.charts.hourly) {
            this.updateHourlyChart();
        }
    }

    updateTransactionTypeChart() {
        const typeData = this.transactionData.reduce((acc, transaction) => {
            let type = transaction.Tipo_Operacao;
            if (!type && transaction.Motivo) {
                type = 'estorno';
            }
            if (type) {
                acc[type] = (acc[type] || 0) + (transaction.Valor_Transacao || 0);
            }
            return acc;
        }, {});

        this.charts.transactionType.data.labels = Object.keys(typeData).map(key => this.capitalizeFirst(key));
        this.charts.transactionType.data.datasets[0].data = Object.values(typeData);
        this.charts.transactionType.update('none');
    }

    updateDailyVolumeChart() {
        const dailyData = this.transactionData.reduce((acc, transaction) => {
            const date = new Date(transaction.Dt_Transacao).toLocaleDateString('pt-BR');
            acc[date] = (acc[date] || 0) + transaction.Valor_Transacao;
            return acc;
        }, {});

        const sortedDates = Object.keys(dailyData).sort((a, b) => {
            return new Date(a.split('/').reverse().join('-')) - new Date(b.split('/').reverse().join('-'));
        });

        this.charts.dailyVolume.data.labels = sortedDates;
        this.charts.dailyVolume.data.datasets[0].data = sortedDates.map(date => dailyData[date]);
        this.charts.dailyVolume.update('none');
    }

    updateStockChart() {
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

        const labels = [];
        const stockQuantities = [];
        const consumedQuantities = [];
        const remainingQuantities = [];

        if (this.stockData && this.stockData.length > 0) {
            this.stockData.forEach(stockItem => {
                const productIndex = parseInt(stockItem.Index);
                const stockQty = parseInt(stockItem.Qnt) || 0;
                const consumedQty = consumedProducts[productIndex] || 0;
                const remainingQty = Math.max(0, stockQty - consumedQty);

                const product = window.CONFIG.CARDAPIO.find(p => p.index === productIndex);
                if (product) {
                    labels.push(product.item.length > 15 ? product.item.substring(0, 15) + '...' : product.item);
                } else {
                    labels.push(`Produto ${productIndex}`);
                }
                stockQuantities.push(stockQty);
                consumedQuantities.push(consumedQty);
                remainingQuantities.push(remainingQty);
            });

            this.charts.stock.data.labels = labels;
            this.charts.stock.data.datasets[0].data = stockQuantities;
            this.charts.stock.data.datasets[1].data = consumedQuantities;
            this.charts.stock.data.datasets[2].data = remainingQuantities;
            this.charts.stock.update('none');
        }
    }

    updateRefundReasonsChart() {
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
            .slice(0, 5);

        this.charts.refundReasons.data.labels = sortedReasons.map(([reason]) => reason);
        this.charts.refundReasons.data.datasets[0].data = sortedReasons.map(([, count]) => count);
        this.charts.refundReasons.update('none');
    }

    updateHourlyChart() {
        const hourlyData = this.transactionData.reduce((acc, transaction) => {
            const hour = new Date(transaction.Dt_Transacao).getHours();
            acc[hour] = (acc[hour] || 0) + 1;
            return acc;
        }, {});

        const hours = Array.from({length: 24}, (_, i) => i);
        const data = hours.map(hour => hourlyData[hour] || 0);

        this.charts.hourly.data.datasets[0].data = data;
        this.charts.hourly.update('none');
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
            
            // Determine stock status based on percentage of remaining stock
            let stockStatus, stockClass;
            const remainingPercentage = product.initialStock > 0 ? (product.remaining / product.initialStock * 100) : 0;
            
            if (remainingPercentage === 0) {
                stockStatus = 'Esgotado (0%)';
                stockClass = 'stock-out';
            } else if (remainingPercentage <= 10) {
                stockStatus = `Crítico (${remainingPercentage.toFixed(1)}%)`;
                stockClass = 'stock-critical';
            } else if (remainingPercentage <= 25) {
                stockStatus = `Baixo (${remainingPercentage.toFixed(1)}%)`;
                stockClass = 'stock-low';
            } else if (remainingPercentage <= 50) {
                stockStatus = `Médio (${remainingPercentage.toFixed(1)}%)`;
                stockClass = 'stock-medium';
            } else {
                stockStatus = `Alto (${remainingPercentage.toFixed(1)}%)`;
                stockClass = 'stock-high';
            }

            // Determine sales performance status
            let salesStatusClass, salesStatusText;
            if (product.soldPercentage >= 80) {
                salesStatusClass = 'status-excellent';
                salesStatusText = 'Excelente';
            } else if (product.soldPercentage >= 50) {
                salesStatusClass = 'status-good';
                salesStatusText = 'Bom';
            } else if (product.soldPercentage >= 20) {
                salesStatusClass = 'status-warning';
                salesStatusText = 'Regular';
            } else {
                salesStatusClass = 'status-poor';
                salesStatusText = 'Baixo';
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
                    <div class="status-indicator ${stockClass}">
                        <div class="status-icon"></div>
                        ${stockStatus}
                    </div>
                </td>
                <td>
                    <strong style="color: #dc2626;">${product.sold}</strong>
                </td>
                <td>
                    <div class="percentage-bar">
                        <div class="percentage-fill" style="width: ${product.soldPercentage}%; background: ${barColor};"></div>
                    </div>
                    <div class="percentage-text">${product.soldPercentage.toFixed(1)}%</div>
                </td>
                <td>
                    <div class="status-indicator ${salesStatusClass}">
                        <div class="status-icon"></div>
                        ${salesStatusText}
                    </div>
                </td>
                <td>
                    <span class="stock-badge ${stockClass}">${product.remaining}</span>
                </td>
                <td>
                    <div class="revenue-value">${this.formatCurrency(product.revenue)}</div>
                </td>
            `;
            
            tbody.appendChild(row);
        });
    }

    setupTransactionsPagination() {
        // Sort transactions by date (newest first)
        this.filteredTransactions = this.transactionData
            .sort((a, b) => new Date(b.Dt_Transacao) - new Date(a.Dt_Transacao));
        
        // Calculate total pages
        this.totalPages = Math.ceil(this.filteredTransactions.length / this.itemsPerPage);
        
        // Reset to first page if current page is out of bounds
        if (this.currentPage > this.totalPages) {
            this.currentPage = 1;
        }
        
        this.updateTransactionsPagination();
    }

    updateTransactionsPagination() {
        this.populateTransactionsTable();
        this.updatePaginationControls();
        this.updatePaginationInfo();
    }

    populateTransactionsTable() {
        const tbody = document.getElementById('transactions-tbody');
        tbody.innerHTML = '';

        // Calculate start and end indices for current page
        const startIndex = (this.currentPage - 1) * this.itemsPerPage;
        const endIndex = Math.min(startIndex + this.itemsPerPage, this.filteredTransactions.length);
        
        // Get transactions for current page
        const pageTransactions = this.filteredTransactions.slice(startIndex, endIndex);

        pageTransactions.forEach(transaction => {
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
            
            // Format phone display
            const phoneDisplay = transaction.Telefone && transaction.Telefone !== "N/A" 
                ? this.formatPhone(transaction.Telefone) 
                : '-';
            
            // Format GUID display
            const guidDisplay = transaction.Guuid_Convidado || '-'; // transaction.Guuid ||
            
            row.innerHTML = `
                <td>${formattedDate}</td>
                <td>${phoneDisplay}</td>
                <td><span class="guid-text">${guidDisplay}</span></td>
                <td><span class="transaction-type ${typeClass}">${this.capitalizeFirst(operationType)}</span></td>
                <td class="transaction-value ${valueClass}">${valuePrefix}${this.formatCurrency(transaction.Valor_Transacao || 0)}</td>
                <td>${transaction.Motivo || '-'}</td>
                <td>${transaction.Atendente_Id || '-'}</td>
            `;
            
            tbody.appendChild(row);
        });
    }

    updatePaginationControls() {
        const firstPageBtn = document.getElementById('first-page-btn');
        const prevPageBtn = document.getElementById('prev-page-btn');
        const nextPageBtn = document.getElementById('next-page-btn');
        const lastPageBtn = document.getElementById('last-page-btn');
        const pageNumbers = document.getElementById('page-numbers');

        // Update button states
        if (firstPageBtn) firstPageBtn.disabled = this.currentPage <= 1;
        if (prevPageBtn) prevPageBtn.disabled = this.currentPage <= 1;
        if (nextPageBtn) nextPageBtn.disabled = this.currentPage >= this.totalPages;
        if (lastPageBtn) lastPageBtn.disabled = this.currentPage >= this.totalPages;

        // Update page numbers
        if (pageNumbers) {
            pageNumbers.innerHTML = this.generatePageNumbers();
        }
    }

    generatePageNumbers() {
        if (this.totalPages <= 1) return '';

        let html = '';
        const maxVisiblePages = 5;
        let startPage = Math.max(1, this.currentPage - Math.floor(maxVisiblePages / 2));
        let endPage = Math.min(this.totalPages, startPage + maxVisiblePages - 1);

        // Adjust start page if we're near the end
        if (endPage - startPage < maxVisiblePages - 1) {
            startPage = Math.max(1, endPage - maxVisiblePages + 1);
        }

        // Add first page and ellipsis if needed
        if (startPage > 1) {
            html += `<button class="page-number-btn" data-page="1">1</button>`;
            if (startPage > 2) {
                html += `<span class="page-ellipsis">...</span>`;
            }
        }

        // Add page numbers
        for (let i = startPage; i <= endPage; i++) {
            const isActive = i === this.currentPage ? 'active' : '';
            html += `<button class="page-number-btn ${isActive}" data-page="${i}">${i}</button>`;
        }

        // Add last page and ellipsis if needed
        if (endPage < this.totalPages) {
            if (endPage < this.totalPages - 1) {
                html += `<span class="page-ellipsis">...</span>`;
            }
            html += `<button class="page-number-btn" data-page="${this.totalPages}">${this.totalPages}</button>`;
        }

        // Add event listeners to page number buttons
        setTimeout(() => {
            document.querySelectorAll('.page-number-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const page = parseInt(e.target.dataset.page);
                    if (page !== this.currentPage) {
                        this.currentPage = page;
                        this.updateTransactionsPagination();
                    }
                });
            });
        }, 0);

        return html;
    }

    updatePaginationInfo() {
        const paginationInfoText = document.getElementById('pagination-info-text');
        if (paginationInfoText) {
            const startIndex = (this.currentPage - 1) * this.itemsPerPage + 1;
            const endIndex = Math.min(this.currentPage * this.itemsPerPage, this.filteredTransactions.length);
            const total = this.filteredTransactions.length;
            
            if (total === 0) {
                paginationInfoText.textContent = 'Nenhuma transação encontrada';
            } else {
                paginationInfoText.textContent = `Mostrando ${startIndex}-${endIndex} de ${total} transações`;
            }
        }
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

    async downloadProductsReport() {
        const downloadBtn = document.getElementById('download-products-pdf');
        
        try {
            downloadBtn.disabled = true;
            downloadBtn.textContent = '📄 Gerando PDF...';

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

            // Create product data array
            const productData = [];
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

            // Create PDF
            const { jsPDF } = window.jspdf;
            const pdf = new jsPDF('p', 'mm', 'a4');
            
            // Page dimensions
            const pageWidth = 210;
            const pageHeight = 297;
            const margin = 20;
            const contentWidth = pageWidth - (margin * 2);

            // Header
            pdf.setFontSize(20);
            pdf.setFont(undefined, 'bold');
            pdf.text('Relatorio de Produtos - Festa Junina', pageWidth / 2, 30, { align: 'center' });

            // Date and summary
            pdf.setFontSize(12);
            pdf.setFont(undefined, 'normal');
            const currentDate = new Date().toLocaleDateString('pt-BR', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
            pdf.text(`Gerado em: ${currentDate}`, pageWidth / 2, 40, { align: 'center' });

            // Summary statistics
            const totalProducts = productData.length;
            const totalRevenue = productData.reduce((sum, p) => sum + p.revenue, 0);
            const totalSold = productData.reduce((sum, p) => sum + p.sold, 0);
            const totalRemaining = productData.reduce((sum, p) => sum + p.remaining, 0);

            pdf.setFontSize(10);
            const summaryText = `Total de Produtos: ${totalProducts} | Total Vendidos: ${totalSold}`;
            pdf.text(summaryText, pageWidth / 2, 50, { align: 'center' });

            // Table headers - simplified to essential columns only
            let yPosition = 70;
            const rowHeight = 12;
            const colWidths = [70, 30, 30, 30]; // Column widths
            const headers = ['Produto', 'Preco', 'Estoque', 'Vendidos'];

            // Draw table header
            pdf.setFillColor(102, 102, 241);
            pdf.rect(margin, yPosition - 6, contentWidth, rowHeight, 'F');
            
            pdf.setTextColor(255, 255, 255);
            pdf.setFontSize(9);
            pdf.setFont(undefined, 'bold');

            let xPosition = margin + 2;
            headers.forEach((header, index) => {
                pdf.text(header, xPosition, yPosition, { align: 'left' });
                xPosition += colWidths[index];
            });

            yPosition += rowHeight;
            pdf.setTextColor(0, 0, 0);
            pdf.setFont(undefined, 'normal');

            // Table rows
            productData.forEach((product, index) => {
                // Check if we need a new page
                if (yPosition > pageHeight - 40) {
                    pdf.addPage();
                    yPosition = 40;
                    
                    // Redraw header on new page
                    pdf.setFillColor(102, 102, 241);
                    pdf.rect(margin, yPosition - 8, contentWidth, rowHeight, 'F');
                    
                    pdf.setTextColor(255, 255, 255);
                    pdf.setFont(undefined, 'bold');
                    pdf.setFontSize(9);
                    
                    xPosition = margin + 2;
                    headers.forEach((header, index) => {
                        pdf.text(header, xPosition, yPosition, { align: 'left' });
                        xPosition += colWidths[index];
                    });
                    
                    yPosition += rowHeight;
                    pdf.setTextColor(0, 0, 0);
                    pdf.setFont(undefined, 'normal');
                }

                // Alternate row colors
                if (index % 2 === 0) {
                    pdf.setFillColor(248, 250, 252);
                    pdf.rect(margin, yPosition - 6, contentWidth, rowHeight, 'F');
                }

                // Determine status
                let status;
                if (product.soldPercentage >= 80) status = 'Excelente';
                else if (product.soldPercentage >= 50) status = 'Bom';
                else if (product.soldPercentage >= 20) status = 'Regular';
                else status = 'Baixo';

                // Row data - only essential columns
                const cleanProductName = product.name.replace(/[^\w\s-]/g, '').substring(0, 25);
                const cleanPrice = 'R$ ' + product.price.toFixed(2);
                
                const rowData = [
                    cleanProductName,
                    cleanPrice,
                    product.initialStock.toString(),
                    product.sold.toString()
                ];

                xPosition = margin + 2;
                pdf.setFontSize(8);
                
                rowData.forEach((data, colIndex) => {
                    // Color coding for price column
                    if (colIndex === 1) { // Price column
                        pdf.setTextColor(5, 150, 105); // Green
                        pdf.setFont(undefined, 'bold');
                    } else if (colIndex === 3) { // Sold column
                        pdf.setTextColor(220, 38, 38); // Red
                        pdf.setFont(undefined, 'bold');
                    } else {
                        pdf.setTextColor(0, 0, 0);
                        pdf.setFont(undefined, 'normal');
                    }
                    
                    // Ensure text fits in column
                    const maxWidth = colWidths[colIndex] - 2;
                    const textWidth = pdf.getTextWidth(data);
                    if (textWidth > maxWidth && colIndex === 0) {
                        // Truncate product name if too long
                        const truncated = data.substring(0, Math.floor(data.length * maxWidth / textWidth) - 3) + '...';
                        pdf.text(truncated, xPosition, yPosition, { align: 'left' });
                    } else {
                        pdf.text(data, xPosition, yPosition, { align: 'left' });
                    }
                    xPosition += colWidths[colIndex];
                });

                yPosition += rowHeight;
            });

            // Footer with totals
            yPosition += 15;
            if (yPosition > pageHeight - 50) {
                pdf.addPage();
                yPosition = 40;
            }

            pdf.setFillColor(241, 245, 249);
            pdf.rect(margin, yPosition - 8, contentWidth, rowHeight * 2.5, 'F');
            
            pdf.setTextColor(0, 0, 0);
            pdf.setFontSize(10);
            pdf.setFont(undefined, 'bold');
            pdf.text('TOTAIS:', margin + 2, yPosition + 2);
            pdf.text(`Total de Produtos: ${totalProducts}`, margin + 2, yPosition + 12);
            pdf.text(`Total Vendidos: ${totalSold}`, margin + 80, yPosition + 7);

            // Save PDF
            const filename = `relatorio-produtos-festa-junina-${new Date().toISOString().split('T')[0]}.pdf`;
            pdf.save(filename);

            // Show success message
            this.showSuccessMessage('Relatorio de produtos gerado com sucesso!');

        } catch (error) {
            console.error('Error generating products report:', error);
            this.showErrorMessage('Erro ao gerar relatório. Tente novamente.');
        } finally {
            downloadBtn.disabled = false;
            downloadBtn.textContent = '📄 Download PDF';
        }
    }

    showSuccessMessage(message) {
        const notification = document.createElement('div');
        notification.className = 'success-notification';
        notification.innerHTML = `
            <span class="success-icon">✅</span>
            <span>${message}</span>
        `;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 3000);
    }

    showErrorMessage(message) {
        const notification = document.createElement('div');
        notification.className = 'error-notification';
        notification.innerHTML = `
            <span class="error-icon">❌</span>
            <span>${message}</span>
        `;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 3000);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new DashboardComponent();
});
