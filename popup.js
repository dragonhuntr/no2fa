// Import TOTP generator
const script = document.createElement('script');
script.src = 'totp.js';
document.head.appendChild(script);

let totpGenerator;

script.onload = () => {
  totpGenerator = new TOTPGenerator();
  initializePopup();
};

function showStatus(message, type = 'success') {
  const statusEl = document.getElementById('status');
  statusEl.textContent = message;
  statusEl.className = `status ${type}`;
  statusEl.style.display = 'block';
  
  setTimeout(() => {
    statusEl.style.display = 'none';
  }, 3000);
}

async function saveSecretKey() {
  const secretKey = document.getElementById('secretKey').value.trim();
  
  if (!secretKey) {
    showStatus('Please enter a secret key', 'error');
    return;
  }
  
  try {
    // Test if the secret key is valid by generating a code
    const testCode = await totpGenerator.generateTOTP(secretKey);
    if (!testCode) {
      throw new Error('Invalid secret key format');
    }
    
    // Save to Chrome storage
    await chrome.storage.sync.set({ totpSecret: secretKey });
    
    showStatus('Secret key saved successfully!', 'success');
    updateUI(true);
    await updateCurrentCode();
  } catch (error) {
    showStatus('Invalid secret key format', 'error');
    console.error('Error saving secret key:', error);
  }
}

async function clearSecretKey() {
  await chrome.storage.sync.remove('totpSecret');
  document.getElementById('secretKey').value = '';
  showStatus('Secret key cleared', 'success');
  updateUI(false);
}

async function updateCurrentCode() {
  try {
    const data = await chrome.storage.sync.get('totpSecret');
    if (data.totpSecret) {
      const code = await totpGenerator.generateTOTP(data.totpSecret);
      document.getElementById('currentCode').textContent = code || '------';
    }
  } catch (error) {
    document.getElementById('currentCode').textContent = '------';
    console.error('Error generating TOTP:', error);
  }
}

function updateUI(hasSecret) {
  const currentCodeSection = document.getElementById('currentCodeSection');
  const testButton = document.getElementById('testButton');
  const clearButton = document.getElementById('clearButton');
  
  if (hasSecret) {
    currentCodeSection.style.display = 'block';
    testButton.style.display = 'block';
    clearButton.style.display = 'block';
  } else {
    currentCodeSection.style.display = 'none';
    testButton.style.display = 'none';
    clearButton.style.display = 'none';
  }
}

async function testOnCurrentPage() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab.url.includes('login.microsoftonline.com')) {
      showStatus('Please navigate to Microsoft login page first', 'error');
      return;
    }
    
    await chrome.tabs.sendMessage(tab.id, { action: 'triggerTOTP' });
    showStatus('Triggering TOTP on current page...', 'success');
    window.close();
  } catch (error) {
    showStatus('Error communicating with page', 'error');
    console.error('Error:', error);
  }
}

async function initializePopup() {
  // Check if secret key already exists
  const data = await chrome.storage.sync.get('totpSecret');
  if (data.totpSecret) {
    document.getElementById('secretKey').value = data.totpSecret;
    updateUI(true);
    await updateCurrentCode();
    
    // Auto-refresh code every 30 seconds
    setInterval(updateCurrentCode, 30000);
  }
  
  // Event listeners
  document.getElementById('saveButton').addEventListener('click', saveSecretKey);
  document.getElementById('clearButton').addEventListener('click', clearSecretKey);
  document.getElementById('refreshCode').addEventListener('click', updateCurrentCode);
  document.getElementById('testButton').addEventListener('click', testOnCurrentPage);
  
  // Save on Enter key
  document.getElementById('secretKey').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      saveSecretKey();
    }
  });
} 