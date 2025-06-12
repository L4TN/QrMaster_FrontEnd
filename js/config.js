const CONFIG = {
  // 1. API Configuration
  API: {
    BASE_URL: 'https://zzd8t3bzai.execute-api.us-east-1.amazonaws.com',
    TIMEOUT: 15000, // 15 seconds
    API_KEY: '123456',
    ENDPOINTS: {
      USER: '/usuario',         // GET ?telefone=
      CREDIT: '/creditar',        // POST
      DEBIT: '/debitar',          // POST
      REFUND: '/estornar',        // POST
      PRODUCTS: '/produtos'       // GET - stock data
    }
  },

  // 2. Security Configuration
  SECURITY: {
    TOKEN_EXPIRATION: 3600 // 1 hour in seconds
  },

  // 3. Role Definitions
  ROLES: {
    ADMIN: 'ADM',
    GUEST: 'CONVIDADO',
    ENTRY_ATTENDANT: 'ATENDENTE_BILHETERIA',
    BOOTH_ATTENDANT: 'ATENDENTE_VENDA',
    BOOTH_NO_EXIST: 'NAO-IDENTIFICADO'
  },

  // 4. QR Code Types
  QR_TYPES: {
    DYNAMIC: 'dinamico',
    PRE_PRINTED: 'pre_impresso'
  },

  // 5. Environment Configuration
  ENVIRONMENT: 'development', // 'development' or 'production'
  
  // 6. Development Settings
  DEV: {
    BYPASS_PHONE: '11999999999', // Now with area code
    GUEST_DATA: {
      CREDIT: 100.00,
      PRODUCTS: [
        { nome: 'Refrigerante', preco: 5.00 },
        { nome: 'Pastel', preco: 7.00 },
        { nome: 'Bolo', preco: 4.50 }
      ]
    }
  },

  // 7. Product Menu
  CARDAPIO: [
    { index: 1, item: "Espetinho carne", preco: 9 },
    { index: 2, item: "Espetinho linguiça", preco: 9 },
    { index: 3, item: "Pastel carne", preco: 13 },
    { index: 4, item: "Pastel frango", preco: 13 },
    { index: 5, item: "Pastel queijo", preco: 13 },
    { index: 6, item: "Lanche de pernil", preco: 14 },
    { index: 7, item: "Lanche de calabresa", preco: 14 },
    { index: 8, item: "Caldo verde", preco: 10 },
    { index: 9, item: "Caldo de mandioquinha com carne seca", preco: 10 },
    { index: 10, item: "Batata frita", preco: 12 },
    { index: 11, item: "Hot dog", preco: 10 },
    { index: 12, item: "Arroz doce", preco: 5 },
    { index: 13, item: "Bolo", preco: 5 },
    { index: 14, item: "Espetinho de morango com chocolate", preco: 12 },
    { index: 15, item: "Maçã do amor", preco: 8 },
    { index: 16, item: "Pescaria", preco: 7 },
    { index: 17, item: "Água", preco: 4 },
    { index: 18, item: "Coca Cola (copo)", preco: 5 },
    { index: 19, item: "Guaraná (copo)", preco: 5 },
    { index: 20, item: "Suco", preco: 6 },
    { index: 21, item: "Vinho quente", preco: 7 },
    { index: 22, item: "Quentão", preco: 7 },
    { index: 23, item: "Chá de amendoim", preco: 7 },
    { index: 24, item: "Bolo de milho", preco: 6 },
    { index: 25, item: "Canjica", preco: 6 },
    { index: 26, item: "Milho cozido", preco: 6 },
    { index: 27, item: "Pamonha", preco: 8 },
    { index: 28, item: "Curau", preco: 8 },
    { index: 29, item: "Correio Elegante", preco: 2 },
    { index: 30, item: "Rifa", preco: 10 },
    { index: 31, item: "Cocada", preco: 7 },
  ],

  // 8. UI Configuration
  UI: {
    QR_CODE_SIZE: 200, // px
    AUTO_REFRESH_INTERVAL: 30000 // 30 seconds
  }
};

// Make it available globally
window.CONFIG = CONFIG;
