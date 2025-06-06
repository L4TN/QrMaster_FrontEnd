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
      REFUND: '/estornar'         // POST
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
    { index: 2, item: "Espetinho linguica", preco: 9 },
    { index: 3, item: "Espetinho misto", preco: 9 },
    { index: 4, item: "Espetinho frango", preco: 9 },
    { index: 5, item: "Pastel de carne", preco: 12 },
    { index: 6, item: "Pastel de queijo", preco: 12 },
    { index: 7, item: "Pastel frango c/ cat", preco: 12 },
    { index: 8, item: "Lanche pernil", preco: 12 },
    { index: 9, item: "Lanche calabresa", preco: 12 },
    { index: 10, item: "Caldo verde", preco: 8 },
    { index: 11, item: "Caldo mand c. seca", preco: 8 },
    { index: 12, item: "Batata frita", preco: 10 },
    { index: 13, item: "Hot dog", preco: 12 },
    { index: 14, item: "Vinho quente", preco: 6 },
    { index: 15, item: "Quentao", preco: 6 },
    { index: 16, item: "Chá amendoim", preco: 6 },
    { index: 17, item: "Agua (garrafa)", preco: 4 },
    { index: 18, item: "Coca Cola (copo)", preco: 5 },
    { index: 19, item: "Guarana (copo)", preco: 5 },
    { index: 20, item: "Suco (copo)", preco: 6 },
    { index: 21, item: "Bolo de milho", preco: 5 },
    { index: 22, item: "Canjica", preco: 6 },
    { index: 23, item: "Curau", preco: 8 },
    { index: 24, item: "Pamonha", preco: 8 },
    { index: 25, item: "Milho cozido", preco: 6 },
    { index: 26, item: "Arroz doce", preco: 5 },
    { index: 27, item: "Bolo pedaço", preco: 5 },
    { index: 28, item: "Cocada", preco: 6 },
    { index: 29, item: "Espetinho morango c/ chocolate", preco: 10 },
    { index: 30, item: "Maça do amor", preco: 7 },
    { index: 31, item: "Paçoca", preco: 3 },
    { index: 32, item: "Pé de moleque", preco: 3 },
    { index: 33, item: "Pescaria", preco: 6 },
    { index: 34, item: "Piscina de bolinha", preco: 4 }
  ],

  // 8. UI Configuration
  UI: {
    QR_CODE_SIZE: 200, // px
    AUTO_REFRESH_INTERVAL: 30000 // 30 seconds
  }
};

// Make it available globally
window.CONFIG = CONFIG;
