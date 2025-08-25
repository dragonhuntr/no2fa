// Content script for Microsoft login automation
(function() {
  'use strict';

  let totpGenerator;
  let isProcessing = false;

  // Embedded TOTP implementation as fallback
  class EmbeddedTOTPGenerator {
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

  // Load TOTP generator
  function loadTOTPGenerator() {
    return new Promise((resolve, reject) => {
      console.log('Loading TOTP generator...');
      
      // First check if it's already available
      if (totpGenerator) {
        console.log('TOTP generator already initialized');
        resolve();
        return;
      }
      
      // Try using embedded version first
      try {
        console.log('Using embedded TOTP generator');
        totpGenerator = new EmbeddedTOTPGenerator();
        resolve();
        return;
      } catch (error) {
        console.log('Embedded TOTP generator failed, trying external script:', error);
      }
      
      // Fallback to external script
      if (window.TOTPGenerator) {
        console.log('External TOTPGenerator already available');
        totpGenerator = new window.TOTPGenerator();
        resolve();
        return;
      }
      
      const script = document.createElement('script');
      script.src = chrome.runtime.getURL('totp.js');
      script.onload = () => {
        console.log('TOTP script loaded');
        // Wait a bit for the class to be available
        setTimeout(() => {
          if (window.TOTPGenerator) {
            console.log('External TOTPGenerator constructor found');
            totpGenerator = new window.TOTPGenerator();
            resolve();
          } else {
            console.log('External script failed, using embedded version as final fallback');
            try {
              totpGenerator = new EmbeddedTOTPGenerator();
              resolve();
            } catch (embeddedError) {
              console.error('Both external and embedded TOTP generators failed');
              reject(embeddedError);
            }
          }
        }, 100);
      };
      script.onerror = (error) => {
        console.log('Failed to load external TOTP script, using embedded version:', error);
        try {
          totpGenerator = new EmbeddedTOTPGenerator();
          resolve();
        } catch (embeddedError) {
          console.error('Embedded TOTP generator also failed:', embeddedError);
          reject(embeddedError);
        }
      };
      document.head.appendChild(script);
    });
  }

  // Wait for element to appear
  function waitForElement(selector, timeout = 10000) {
    return new Promise((resolve, reject) => {
      const startTime = Date.now();
      
      function check() {
        const element = document.querySelector(selector);
        if (element) {
          resolve(element);
        } else if (Date.now() - startTime > timeout) {
          reject(new Error(`Element ${selector} not found within ${timeout}ms`));
        } else {
          setTimeout(check, 100);
        }
      }
      
      check();
    });
  }

  // Click the "Use a verification code" option
  async function clickVerificationCodeOption() {
    console.log('Looking for verification code option...');
    
    // Log all elements on the page for debugging
    console.log('All elements with data-value attribute:', document.querySelectorAll('[data-value]'));
    console.log('All elements with role="button":', document.querySelectorAll('[role="button"]'));
    console.log('All elements with tabindex="0":', document.querySelectorAll('[tabindex="0"]'));
    
    try {
      // Look for the verification code option with data-value="PhoneAppOTP"
      const selectors = [
        'div[data-value="PhoneAppOTP"]',
        '[data-value="PhoneAppOTP"]', 
        'div[role="button"][data-value="PhoneAppOTP"]'
      ];
      
      for (const selector of selectors) {
        try {
          console.log(`Trying selector: ${selector}`);
          const verificationOption = await waitForElement(selector, 3000);
          
          if (verificationOption && verificationOption.offsetParent !== null) {
            console.log('Found verification code option with selector:', selector);
            console.log('Element:', verificationOption);
            verificationOption.click();
            return true;
          }
        } catch (error) {
          console.log(`Selector ${selector} failed:`, error.message);
        }
      }
    } catch (error) {
      console.log('Primary verification code search failed:', error);
    }
    
    // Fallback: look for text content
    try {
      console.log('Trying text-based fallback...');
      const elements = document.querySelectorAll('div[role="button"], div[tabindex="0"], .table[role="button"]');
      console.log(`Found ${elements.length} clickable elements to check`);
      
      for (const element of elements) {
        const text = element.textContent.trim().toLowerCase();
        console.log('Checking element text:', text);
        
        if (text.includes('use a verification code') || 
            text.includes('verification code') ||
            text.includes('authenticator app')) {
          console.log('Found verification code option by text, clicking...');
          console.log('Element:', element);
          element.click();
          return true;
        }
      }
    } catch (error) {
      console.log('Fallback verification code search failed:', error);
    }
    
    // Additional fallback: look for any element containing "verification"
    try {
      console.log('Trying broader text search...');
      const allElements = document.querySelectorAll('*');
      for (const element of allElements) {
        if (element.textContent && 
            element.textContent.includes('verification code') &&
            (element.role === 'button' || element.tabIndex === 0 || element.onclick)) {
          console.log('Found verification element in broader search:', element);
          element.click();
          return true;
        }
      }
    } catch (error) {
      console.log('Broader search failed:', error);
    }
    
    console.log('Could not find verification code option');
    return false;
  }

  // Fill TOTP code in input field
  async function fillTOTPCode() {
    try {
      // Get stored secret key
      const data = await chrome.storage.sync.get('totpSecret');
      if (!data.totpSecret) {
        console.log('No TOTP secret key found in storage');
        return false;
      }

      // Generate TOTP code
      const totpCode = await totpGenerator.generateTOTP(data.totpSecret);
      if (!totpCode) {
        console.log('Failed to generate TOTP code');
        return false;
      }

      console.log('Generated TOTP code:', totpCode);

      // Wait for and fill the input field
      const inputSelectors = [
        'input[type="tel"]',
        'input[type="text"]',
        'input[name*="code"]',
        'input[id*="code"]',
        'input[placeholder*="code"]',
        'input[aria-label*="code"]'
      ];

      for (const selector of inputSelectors) {
        try {
          const input = await waitForElement(selector, 3000);
          if (input && input.offsetParent !== null) { // Check if visible
            console.log('Found input field:', selector);
            
            // Clear and fill the input
            input.focus();
            input.value = '';
            input.value = totpCode;
            
            // Trigger input events
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
            
            // Look for submit button and click it
            setTimeout(() => {
              const submitSelectors = [
                'input[type="submit"]',
                'button[type="submit"]',
                'button[data-report-event*="submit"]',
                'input[value*="Verify"]',
                'button:contains("Verify")',
                'input[value*="Submit"]',
                'button:contains("Submit")'
              ];
              
              for (const submitSelector of submitSelectors) {
                const submitButton = document.querySelector(submitSelector);
                if (submitButton && submitButton.offsetParent !== null) {
                  console.log('Found and clicking submit button:', submitSelector);
                  submitButton.click();
                  break;
                }
              }
            }, 500);
            
            return true;
          }
        } catch (error) {
          console.log(`Input field ${selector} not found:`, error.message);
        }
      }

      console.log('No suitable input field found for TOTP code');
      return false;
    } catch (error) {
      console.error('Error filling TOTP code:', error);
      return false;
    }
  }

  // Main automation function
  async function runTOTPAutomation() {
    if (isProcessing) {
      console.log('TOTP automation already in progress');
      return;
    }

    isProcessing = true;
    console.log('Starting TOTP automation...');

    try {
      // Check if we're on the correct page
      if (!window.location.href.includes('login.microsoftonline.com')) {
        console.log('Not on Microsoft login page');
        return;
      }

      // Load TOTP generator if not already loaded
      if (!totpGenerator) {
        await loadTOTPGenerator();
      }

      // Check if we're on the DeviceAuthTls/reprocess page
      if (window.location.href.includes('DeviceAuthTls/reprocess')) {
        console.log('On DeviceAuthTls page, looking for verification code option...');
        
        // Try to click verification code option
        const clicked = await clickVerificationCodeOption();
        if (clicked) {
          console.log('Clicked verification code option, waiting for input field...');
          // Wait a bit for page to load then fill code
          setTimeout(() => fillTOTPCode(), 2000);
        } else {
          console.log('Could not find or click verification code option');
        }
      } else {
        // If we're on a different page, try to fill TOTP directly
        console.log('Attempting to fill TOTP code on current page...');
        await fillTOTPCode();
      }
    } catch (error) {
      console.error('Error in TOTP automation:', error);
    } finally {
      isProcessing = false;
    }
  }

  // Listen for messages from popup
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'triggerTOTP') {
      runTOTPAutomation();
      sendResponse({ success: true });
    }
  });

  // Auto-run on page load if on the correct page
  function init() {
    console.log('Microsoft 2FA Auto: Initializing...');
    console.log('Current URL:', window.location.href);
    console.log('Document ready state:', document.readyState);
    
    // Run after page is fully loaded
    if (document.readyState === 'loading') {
      console.log('Document still loading, waiting for DOMContentLoaded...');
      document.addEventListener('DOMContentLoaded', () => {
        console.log('DOMContentLoaded fired, starting automation in 1 second...');
        setTimeout(runTOTPAutomation, 1000);
      });
    } else {
      console.log('Document already loaded, starting automation in 1 second...');
      setTimeout(runTOTPAutomation, 1000);
    }
    
    // Also try again after a longer delay in case the page loads slowly
    setTimeout(() => {
      console.log('Running backup automation check...');
      runTOTPAutomation();
    }, 5000);
    
    // Monitor for URL changes (SPA navigation)
    let currentUrl = window.location.href;
    setInterval(() => {
      if (window.location.href !== currentUrl) {
        currentUrl = window.location.href;
        console.log('URL changed to:', currentUrl);
        if (currentUrl.includes('DeviceAuthTls/reprocess')) {
          console.log('Detected navigation to target page, running automation...');
          setTimeout(runTOTPAutomation, 2000);
        }
      }
    }, 1000);
  }

  // Initialize
  init();

  console.log('Microsoft 2FA Auto content script loaded successfully');
})(); 