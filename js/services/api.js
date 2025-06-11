class ApiService {
    static async getUserByPhone(phone, guuid = null) {
        debugger
        let url = `${window.CONFIG.API.BASE_URL}${window.CONFIG.API.ENDPOINTS.USER}`;
        const params = [];

        // Adiciona parâmetros ao array apenas se existirem
        if (guuid) {
            params.push(`guuid=${encodeURIComponent(guuid)}`);
        }
        
        if (phone) {
            params.push(`telefone=${encodeURIComponent(phone)}`);
        }

        // Junta os parâmetros com '&' se houver algum
        if (params.length > 0) {
            url += '?' + params.join('&');
        }
        
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'x-api-key': window.CONFIG.API.API_KEY
            }
        });
        
        return this._handleResponse(response);
    }
    
    static async creditBalance(telefone, valor, atendente_id, guuid = null) {
        const requestBody = {
            telefone,
            valor,
            atendente_id
        };
        
        // Add GUID if provided
        if (guuid) {
            requestBody.guuid = guuid;
        }
        
        const response = await fetch(`${window.CONFIG.API.BASE_URL}${window.CONFIG.API.ENDPOINTS.CREDIT}`, {
            method: 'POST',
            headers: {
                'x-api-key': window.CONFIG.API.API_KEY
            },
            body: JSON.stringify(requestBody)
        });
        return this._handleResponse(response);
    }
    
    static async debitBalance(telefone, valor, produto, atendente_id, guuid = null) {
        const requestBody = {
            telefone,
            valor,
            produto,
            atendente_id
        };
        
        // Add GUID if provided
        if (guuid) {
            requestBody.guuid = guuid;
        }
        
        const response = await fetch(`${window.CONFIG.API.BASE_URL}${window.CONFIG.API.ENDPOINTS.DEBIT}`, {
            method: 'POST',
            headers: {
                'x-api-key': window.CONFIG.API.API_KEY
            },
            body: JSON.stringify(requestBody)
        });
        return this._handleResponse(response);
    }
    
    static async refundBalance(telefone, valor, atendente_id, motivo = 'Extorno solicitado', guuid = null) {
        const requestBody = {
            telefone: parseInt(telefone, 10),  // <- conversão aqui
            valor,
            atendente_id,
            motivo,
            tipo_operacao: 'estorno'
        };
        
        // Add GUID if provided
        if (guuid) {
            requestBody.guuid = guuid;
        }
        
        const response = await fetch(`${window.CONFIG.API.BASE_URL}${window.CONFIG.API.ENDPOINTS.REFUND}`, {
            method: 'POST',
            headers: {
                'x-api-key': window.CONFIG.API.API_KEY
            },
            body: JSON.stringify(requestBody)
        });
        return this._handleResponse(response);
    }
    
    static async getDashboard() {
        const response = await fetch(`${window.CONFIG.API.BASE_URL}/dashboard`, {
            method: 'GET',
            headers: {
                'x-api-key': window.CONFIG.API.API_KEY
            }
        });
        return this._handleResponse(response);
    }
    
    static async createBatchQrCodes(guuids) {
        const response = await fetch(`${window.CONFIG.API.BASE_URL}/qrbatch`, {
            method: 'POST',
            headers: {
                'x-api-key': window.CONFIG.API.API_KEY,
            },
            body: JSON.stringify({
                guuids: guuids
            })
        });
        return this._handleResponse(response);
    }
    
    static async _handleResponse(response) {
        debugger
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.message || `HTTP error! status: ${response.status}`);
        }
        return response.json();
    }
}

// Make it available globally
window.ApiService = ApiService;
