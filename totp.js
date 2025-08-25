// TOTP implementation without external dependencies
class TOTPGenerator {
  constructor() {
    this.base32Chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  }

  // Base32 decode
  base32Decode(base32) {
    const cleanBase32 = base32.replace(/\s/g, '').toUpperCase();
    let bits = '';
    
    for (let i = 0; i < cleanBase32.length; i++) {
      const val = this.base32Chars.indexOf(cleanBase32.charAt(i));
      if (val === -1) continue;
      bits += val.toString(2).padStart(5, '0');
    }
    
    const bytes = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) {
      bytes.push(parseInt(bits.substr(i, 8), 2));
    }
    
    return new Uint8Array(bytes);
  }

  // HMAC-SHA1 implementation
  async hmacSha1(key, message) {
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      key,
      { name: 'HMAC', hash: 'SHA-1' },
      false,
      ['sign']
    );
    
    const signature = await crypto.subtle.sign('HMAC', cryptoKey, message);
    return new Uint8Array(signature);
  }

  // Generate TOTP code
  async generateTOTP(secret, timeStep = 30, digits = 6) {
    try {
      const key = this.base32Decode(secret);
      const time = Math.floor(Date.now() / 1000 / timeStep);
      
      // Convert time to 8-byte array
      const timeBytes = new ArrayBuffer(8);
      const timeView = new DataView(timeBytes);
      timeView.setUint32(4, time, false); // Big-endian
      
      const hmac = await this.hmacSha1(key, timeBytes);
      
      // Dynamic truncation
      const offset = hmac[hmac.length - 1] & 0xf;
      const code = ((hmac[offset] & 0x7f) << 24) |
                   ((hmac[offset + 1] & 0xff) << 16) |
                   ((hmac[offset + 2] & 0xff) << 8) |
                   (hmac[offset + 3] & 0xff);
      
      const otp = (code % Math.pow(10, digits)).toString().padStart(digits, '0');
      return otp;
    } catch (error) {
      console.error('TOTP generation error:', error);
      return null;
    }
  }
}

// Make it available globally
window.TOTPGenerator = TOTPGenerator; 