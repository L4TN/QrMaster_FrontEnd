class ApiService {
    static async getUserByPhone(phone = null, guuid = null) {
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
        
        const result = await this._handleResponse(response);
        debugger
        // Map the new lowercase API response to the expected format
        if (result && (result.encontrado || result.criado)) {
            return {
                telefone: result.telefone,
                tipo: result.tipo,
                guuid: result.guuid,
                nome: result.nome,
                cargo: result.cargo,
                saldo: result.saldo || 0,
                tipo_qrcode: result.tipo_qrcode,
                Tipo_Qrcode: result.tipo_qrcode, // Keep compatibility
                historico: result.historico || [],
                atendente_id: result.atendente_id,
                Id: result.id,
                produtos: result.produtos
            };
        }
        
        return null;
    }
    
    static async creditBalance(telefone, valor, atendente_id, guuid = null) {
        const requestBody = {
            valor,
            atendente_id
        };
        
        // Use GUID as primary identifier, fallback to telefone
        if (guuid) {
            requestBody.guuid = guuid;
        } else {
            requestBody.telefone = telefone;
        }
        
        const response = await fetch(`${window.CONFIG.API.BASE_URL}/creditar`, {
            method: 'POST',
            headers: {
                'x-api-key': window.CONFIG.API.API_KEY,
            },
            body: JSON.stringify(requestBody)
        });
        return this._handleResponse(response);
    }
    
    static async debitBalance(telefone, valor, produto, atendente_id, guuid = null) {
        const requestBody = {
            telefone,
            valor,
            atendente_id
        };
        
        // Add produto if provided
        if (produto) {
            requestBody.produto = produto;
        }
        
        // Add GUID if provided
        if (guuid) {
            requestBody.guuid = guuid;
        }
        
        const response = await fetch(`${window.CONFIG.API.BASE_URL}/debitar`, {
            method: 'POST',
            headers: {
                'x-api-key': window.CONFIG.API.API_KEY,
            },
            body: JSON.stringify(requestBody)
        });
        return this._handleResponse(response);
    }
    
    static async refundBalance(telefone, valor, atendente_id, motivo = 'Extorno solicitado', guuid = null) {
        const requestBody = {
            atendente_id,
            motivo,
            tipo_operacao: 'estorno'
        };
        
        // Add telefone and valor as optional fields
        if (telefone) {
            requestBody.telefone = telefone;
        }
        if (valor) {
            requestBody.valor = valor;
        }
        
        // Add GUID if provided
        if (guuid) {
            requestBody.guuid = guuid;
        }
        
        const response = await fetch(`${window.CONFIG.API.BASE_URL}/estornar`, {
            method: 'POST',
            headers: {
                'x-api-key': window.CONFIG.API.API_KEY,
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

    static async getProductsStock() {
        const response = await fetch(`${window.CONFIG.API.BASE_URL}${window.CONFIG.API.ENDPOINTS.PRODUCTS}`, {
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
            // Handle different status codes based on new API documentation
            if (response.status === 404) {
                return null; // GUID not found
            }
            if (response.status === 400 || response.status === 401) {
                const error = await response.json();
                throw new Error(error.descricao || error.message || `HTTP error! status: ${response.status}`);
            }
            const error = await response.json();
            throw new Error(error.descricao || error.message || `HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();
        
        // Handle AWS Lambda response format with statusCode and body
        if (result.statusCode && result.body) {
            try {
                return JSON.parse(result.body);
            } catch (parseError) {
                console.error('Error parsing response body:', parseError);
                return result;
            }
        }
        
        return result;
    }
}

// Make it available globally
window.ApiService = ApiService;
