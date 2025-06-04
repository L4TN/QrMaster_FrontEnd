class QRGenerator {
  constructor(elementId, size = 100) {  // Reduced default size from 200 to 100
    this.element = document.getElementById(elementId);
    this.size = size;
  }

  generate(text) {
    this.element.innerHTML = '';
    // Add QRCode library script dynamically if not already loaded
    if (typeof QRCode === 'undefined') {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';
      script.onload = () => {
        this._createQRCode(text);
      };
      document.head.appendChild(script);
    } else {
      this._createQRCode(text);
    }
  }

  _createQRCode(text) {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    this.element.innerHTML = qr.createImgTag(this.size / 10);
    
    // Select the img tag and set specific size
    const qrImage = this.element.querySelector('img');
    if (qrImage) {
      qrImage.style.width = '100%';
      qrImage.style.height = 'auto';
      qrImage.style.maxWidth = '300px';
    }
  }

  static validate(phone) {
    // Validates if it's a valid phone (with area code)
    return phone && phone.length >= 10 && phone.length <= 11;
  }
}

// Make it available globally
window.QRGenerator = QRGenerator;
