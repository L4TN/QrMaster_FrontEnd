class ApiService {
    static async getUserByPhone(phone, guid = null) {
        debugger
        let url = `${window.CONFIG.API.BASE_URL}${window.CONFIG.API.ENDPOINTS.USER}?telefone=${phone}`;
        if (guid) {
            url += `&guid=${guid}`;
        }
        
        const response = await fetch(url, {
            method: 'GET', // Explicitly set method
            headers: {
                'x-api-key': window.CONFIG.API.API_KEY
            }
        });
        return this._handleResponse(response);
    }
    
    static async creditBalance(telefone, valor, atendente_id) {
        const response = await fetch(`${window.CONFIG.API.BASE_URL}${window.CONFIG.API.ENDPOINTS.CREDIT}`, {
            method: 'POST',
            headers: {
                'x-api-key': window.CONFIG.API.API_KEY
            },
            body: JSON.stringify({
                telefone,
                valor,
                atendente_id
            })
        });
        return this._handleResponse(response);
    }
    
    static async debitBalance(telefone, valor, produto, atendente_id) {
        const response = await fetch(`${window.CONFIG.API.BASE_URL}${window.CONFIG.API.ENDPOINTS.DEBIT}`, {
            method: 'POST',
            headers: {
                'x-api-key': window.CONFIG.API.API_KEY
            },
            body: JSON.stringify({
                telefone,
                valor,
                produto,
                atendente_id
            })
        });
        return this._handleResponse(response);
    }
    
    static async refundBalance(telefone, valor, atendente_id, motivo = 'Extorno solicitado') {
        const response = await fetch(`${window.CONFIG.API.BASE_URL}${window.CONFIG.API.ENDPOINTS.REFUND}`, {
            method: 'POST',
            headers: {
                'x-api-key': window.CONFIG.API.API_KEY
            },
            body: JSON.stringify({
                telefone: parseInt(telefone, 10),  // <- conversão aqui
                valor,
                atendente_id,
                motivo,
                tipo_operacao: 'estorno'
            })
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
    
    static async getQrCodeByGuid(guid) {
        const response = await fetch(`${window.CONFIG.API.BASE_URL}/qrcode?guid=${guid}`, {
            method: 'GET',
            headers: {
                'x-api-key': window.CONFIG.API.API_KEY
            }
        });
        return this._handleResponse(response);
    }

    
    static async _handleResponse(response) {
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.message || `HTTP error! status: ${response.status}`);
        }
        return response.json();
    }
}

// Make it available globally
window.ApiService = ApiService;
