function formatPhone(phone) {
  return phone.replace(/\D/g, '');
}

function isValidPhone(phone) {
  const cleaned = formatPhone(phone);
  return cleaned.length === 11 && cleaned[2] === '9';
}

function formatCurrency(value) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(value);
}

function formatDate(timestamp) {
  const date = new Date(timestamp);
  return date.toLocaleDateString('pt-BR') + ' ' + date.toLocaleTimeString('pt-BR');
}

// Make functions available globally
window.formatPhone = formatPhone;
window.isValidPhone = isValidPhone;
window.formatCurrency = formatCurrency;
window.formatDate = formatDate;
