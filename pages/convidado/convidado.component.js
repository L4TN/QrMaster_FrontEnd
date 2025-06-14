let autoRefreshInterval = null;
let guestData = null;
let qrGenerator = null;

document.addEventListener('DOMContentLoaded', () => {
    guestData = window.SessionService.getUser();
    userRole = window.SessionService.getUserRole();

    if (!guestData || userRole?.toLowerCase() !== window.CONFIG.ROLES.GUEST.toLowerCase()) {
        window.location.href = '/pages/login/login.component.html';
        return;
    }

    qrGenerator = new window.QRGenerator('qr-code', 200);
    
    if (guestData.telefone) {
        qrGenerator.generate(guestData.telefone);
    } else {
        console.error('No phone number available for QR Code generation');
        document.getElementById('qr-code').textContent = 'QR Code indisponível';
    }

    const balanceElement = document.getElementById('balance');
    balanceElement.textContent = window.formatCurrency(guestData.saldo || 0);

    const phoneElement = document.getElementById('user-phone');
    if (guestData.telefone) {
        const formattedPhone = guestData.telefone.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
        phoneElement.textContent = `📱 ${formattedPhone}`;
    } else {
        phoneElement.textContent = '📱 Telefone não disponível';
    }

    async function refreshUserData(showLoading = true) {
        const refreshBtn = document.getElementById('refresh-btn');
        const balanceElement = document.getElementById('balance');
        
        try {
            if (showLoading && refreshBtn) {
                refreshBtn.classList.add('refreshing');
            }
            
            // Use GUID as primary key if available, fallback to phone
            const userGuid = window.SessionService.getUserGuid();
            const updatedUserData = await window.ApiService.getUserByPhone(
                userGuid ? null : guestData.telefone, 
                userGuid
            );
            
            if (updatedUserData) {
                const hasChanges = hasDataChanged(guestData, updatedUserData);
                
                if (hasChanges) {
                    window.SessionService.setUser(updatedUserData);
                    
                    if (balanceElement && guestData.saldo !== updatedUserData.saldo) {
                        balanceElement.textContent = window.formatCurrency(updatedUserData.saldo || 0);
                    }
                    
                    if (qrGenerator && guestData.telefone !== updatedUserData.telefone) {
                        qrGenerator.generate(updatedUserData.telefone);
                    }
                    
                    if (hasTransactionHistoryChanged(guestData.historico, updatedUserData.historico)) {
                        loadTransactionHistory(updatedUserData.historico);
                        loadRefundHistory(updatedUserData.historico);
                    }
                    
                    Object.assign(guestData, updatedUserData);
                    
                    console.log('User data refreshed with changes');
                } else {
                    console.log('User data refreshed - no changes detected');
                }
            }
        } catch (error) {
            console.error('Error refreshing data:', error);
            // Only show error message on manual refresh, not auto-refresh
            if (showLoading) {
                showMessage('Erro ao atualizar dados', 'error');
            }
        } finally {
            if (showLoading && refreshBtn) {
                refreshBtn.classList.remove('refreshing');
            }
        }
    }

    function hasDataChanged(oldData, newData) {
        if (!oldData || !newData) return true;
        
        return (
            oldData.saldo !== newData.saldo ||
            oldData.telefone !== newData.telefone ||
            oldData.tipo !== newData.tipo ||
            hasTransactionHistoryChanged(oldData.historico, newData.historico)
        );
    }

    function hasTransactionHistoryChanged(oldHistory, newHistory) {
        if (!oldHistory && !newHistory) return false;
        if (!oldHistory || !newHistory) return true;
        if (oldHistory.length !== newHistory.length) return true;
        
        if (oldHistory.length > 0 && newHistory.length > 0) {
            const oldLatest = oldHistory[0];
            const newLatest = newHistory[0];
            
            // Handle both old and new field names
            const oldDate = oldLatest.dt_transacao || oldLatest.Dt_Transacao;
            const newDate = newLatest.dt_transacao || newLatest.Dt_Transacao;
            const oldValue = oldLatest.valor_transacao || oldLatest.Valor_Transacao;
            const newValue = newLatest.valor_transacao || newLatest.Valor_Transacao;
            const oldType = oldLatest.tipo_operacao || oldLatest.Tipo_Operacao;
            const newType = newLatest.tipo_operacao || newLatest.Tipo_Operacao;
            const oldProduct = oldLatest.produto || oldLatest.Produto;
            const newProduct = newLatest.produto || newLatest.Produto;
            
            return (
                oldDate !== newDate ||
                oldValue !== newValue ||
                oldType !== newType ||
                oldProduct !== newProduct
            );
        }
        
        return false;
    }

    const refreshBtn = document.getElementById('refresh-btn');
    refreshBtn.addEventListener('click', () => refreshUserData(true));

    function startAutoRefresh() {
        if (autoRefreshInterval) {
            clearInterval(autoRefreshInterval);
        }
        
        autoRefreshInterval = setInterval(() => {
            refreshUserData(false); 
        }, 5000);
        
        console.log('Auto-refresh started - updating every 5 seconds');
    }

    function stopAutoRefresh() {
        if (autoRefreshInterval) {
            clearInterval(autoRefreshInterval);
            autoRefreshInterval = null;
            console.log('Auto-refresh stopped');
        }
    }

    startAutoRefresh();
    function createLogoutModal() {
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
            window.SessionService.clear(); 
            localStorage.clear(); 
            
            window.location.href = '/pages/login/login.component.html';
        });

        cancelBtn.addEventListener('click', () => {
            modal.remove();
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });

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

    window.logout = function() {
        createLogoutModal();
    }

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', window.logout);
    }


    function showMessage(text, type = 'info') {
        const messageDiv = document.createElement('div');
        messageDiv.className = `feedback-message ${type}`;
        messageDiv.innerHTML = `
            <span class="message-icon">${getMessageIcon(type)}</span>
            <span class="message-text">${text}</span>
        `;
        
        document.body.appendChild(messageDiv);
        setTimeout(() => messageDiv.remove(), 4000);
    }

    function getMessageIcon(type) {
        const icons = {
            'success': '✅', 
            'error': '❌',
            'info': 'ℹ️', 
            'warning': '⚠️'
        };
        return icons[type] || 'ℹ️';
    }

    function showRefundModal() {
        const existingModal = document.getElementById('refund-modal');
        if (existingModal) {
            existingModal.remove();
        }

        const modalHtml = `
            <div id="refund-modal" class="modal refund-modal">
                <div class="modal-content">
                    <h2>💸 Solicitar Estorno</h2>
                    <p><strong>Seu Telefone:</strong> ${guestData.telefone}</p>
                    <p><strong>Saldo Atual:</strong> R$ ${guestData.saldo.toFixed(2)}</p>
                    
                    <div class="input-group">
                        <label for="refund-amount">Valor do Extorno</label>
                        <input 
                            type="text" 
                            id="refund-amount" 
                            placeholder="R$ 0,00"
                            class="refund-input"
                        >
                    </div>
                    
                    <div class="input-group">
                        <label for="refund-reason">Motivo do Extorno</label>
                        <select id="refund-reason" class="refund-reason-select">
                            <option value="Comida fria ou estragada">Comida fria ou estragada</option>
                            <option value="Quero meu dinheiro de volta</option>
                            <option value="Produto não disponível">Produto não disponível</option>
                            <option value="Erro no pedido">Erro no pedido</option>
                            <option value="Brincadeira não funcionou">Brincadeira não funcionou</option>
                            <option value="Fila muito longa">Fila muito longa</option>
                            <option value="Cobrança duplicada">Cobrança duplicada</option>
                            <option value="Desistência da compra">Desistência da compra</option>
                            <option value="Outros">Outros</option>
                        </select>
                    </div>
                    
                    <div class="modal-buttons">
                        <button id="confirm-refund" class="btn btn-danger">Solicitar Extorno</button>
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
        const refundAmountInput = document.getElementById('refund-amount');

        confirmBtn.addEventListener('click', () => processRefund());
        cancelBtn.addEventListener('click', () => modal.remove());

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });

        // Focus on amount input
        refundAmountInput.focus();
    }

    function loadTransactionHistory(historyData = null) {
        const transactionsList = document.getElementById('transactions-list');
        const history = historyData || guestData.historico;
        
        if (history && history.length > 0) {
            transactionsList.innerHTML = ''; 
            
            // Filter out refund transactions (estorno)
            const regularTransactions = history.filter(transaction => {
                const motivo = transaction.motivo || transaction.Motivo;
                const operationType = transaction.tipo_operacao || transaction.Tipo_Operacao;
                return !motivo && operationType && operationType.toLowerCase() !== 'estorno';
            });
            
            if (regularTransactions.length > 0) {
                regularTransactions.forEach(transaction => {
                    const li = document.createElement('li');
                    li.className = 'transaction-item';
                    
                    // Handle both old and new field names
                    const dateField = transaction.dt_transacao || transaction.Dt_Transacao;
                    const date = new Date(dateField);
                    const formattedDate = date.toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                    });
                    
                    // Handle both old and new field names
                    const operationType = transaction.tipo_operacao || transaction.Tipo_Operacao;
                    const isCredit = operationType && operationType.toLowerCase() === 'credito';
                    const icon = isCredit ? '💰' : '🛒';
                    const typeClass = isCredit ? 'credit' : 'debit';
                    const sign = isCredit ? '+' : '-';
                    
                    // Handle both old and new field names
                    const product = transaction.produto || transaction.Produto;
                    const description = product || (isCredit ? 'Crédito adicionado' : 'Débito realizado');
                    
                    // Handle both old and new field names
                    const transactionValue = transaction.valor_transacao || transaction.Valor_Transacao;
                    const previousBalance = transaction.saldo_anterior || transaction.Saldo_Anterior;
                    const currentBalance = transaction.saldo_atual || transaction.Saldo_Atual;
                    
                    const previousBalanceDisplay = !isNaN(parseFloat(previousBalance)) 
                        ? `<small>Saldo anterior: ${window.formatCurrency(parseFloat(previousBalance))}</small>`
                        : '';
                    
                    li.innerHTML = `
                        <div class="transaction-header">
                            <span class="transaction-icon">${icon}</span>
                            <div class="transaction-info">
                                <span class="transaction-description">${description}</span>
                                <span class="transaction-date">${formattedDate}</span>
                            </div>
                            <span class="transaction-amount ${typeClass}">
                                ${sign} ${window.formatCurrency(parseFloat(transactionValue))}
                            </span>
                        </div>
                        <div class="transaction-details">
                            ${previousBalanceDisplay}
                            <small>Saldo atual: ${window.formatCurrency(parseFloat(currentBalance))}</small>
                        </div>
                    `;
                    
                    transactionsList.appendChild(li);
                });
            } else {
                transactionsList.innerHTML = '<li class="no-transactions">Nenhuma transação encontrada</li>';
            }
        } else {
            transactionsList.innerHTML = '<li class="no-transactions">Nenhuma transação encontrada</li>';
        }
    }

    function loadRefundHistory(historyData = null) {
        const refundsList = document.getElementById('refunds-list');
        const refundsSection = document.getElementById('refunds-section');
        const history = historyData || guestData.historico;
        
        if (history && history.length > 0) {
            // Filter refund transactions (those with motivo or tipo_operacao = 'estorno')
            const refundTransactions = history.filter(transaction => {
                const motivo = transaction.motivo || transaction.Motivo;
                const operationType = transaction.tipo_operacao || transaction.Tipo_Operacao;
                return motivo || (operationType && operationType.toLowerCase() === 'estorno');
            });
            
            if (refundTransactions.length > 0) {
                refundsSection.style.display = 'block';
                refundsList.innerHTML = '';
                
                refundTransactions.forEach(transaction => {
                    const li = document.createElement('li');
                    li.className = 'transaction-item';
                    
                    // Handle both old and new field names
                    const dateField = transaction.dt_transacao || transaction.Dt_Transacao;
                    const date = new Date(dateField);
                    const formattedDate = date.toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                    });
                    
                    // Handle both old and new field names
                    const motivo = transaction.motivo || transaction.Motivo;
                    const transactionValue = transaction.valor_transacao || transaction.Valor_Transacao;
                    const previousBalance = transaction.saldo_anterior || transaction.Saldo_Anterior;
                    const currentBalance = transaction.saldo_atual || transaction.Saldo_Atual;
                    
                    const description = motivo || 'Estorno solicitado';
                    
                    const previousBalanceDisplay = !isNaN(parseFloat(previousBalance)) 
                        ? `<small>Saldo anterior: ${window.formatCurrency(parseFloat(previousBalance))}</small>`
                        : '';
                    
                    li.innerHTML = `
                        <div class="transaction-header">
                            <span class="transaction-icon">💸</span>
                            <div class="transaction-info">
                                <span class="transaction-description">${description}</span>
                                <span class="transaction-date">${formattedDate}</span>
                            </div>
                            <span class="transaction-amount refund">
                                ${window.formatCurrency(parseFloat(transactionValue))}
                            </span>
                        </div>
                        <div class="transaction-details">
                            ${previousBalanceDisplay}
                            <small>Valor Solicitado: ${window.formatCurrency(parseFloat(transactionValue))}</small>
                        </div>
                    `;
                    
                    refundsList.appendChild(li);
                });
            } else {
                refundsSection.style.display = 'none';
            }
        } else {
            refundsSection.style.display = 'none';
        }
    }
    
    loadTransactionHistory();
    loadRefundHistory();
    window.addEventListener('beforeunload', () => {
        stopAutoRefresh();
    });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            stopAutoRefresh();
        } else {
            startAutoRefresh();
            refreshUserData(false);
        }
    });
    window.addEventListener('pagehide', () => {
        stopAutoRefresh();
    });
});
