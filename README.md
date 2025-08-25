# Microsoft 2FA Auto - Chrome Extension

A Chrome extension that automatically handles TOTP (Time-based One-Time Password) authentication for Microsoft login pages, specifically designed for the DeviceAuthTls flow.

## Features

- 🔐 Automatically detects Microsoft login pages
- 🔢 Generates TOTP codes from your secret key
- 🖱️ Auto-clicks "Use a verification code" option
- ⌨️ Auto-fills TOTP codes in input fields
- 🔒 Securely stores your TOTP secret key using Chrome's sync storage
- 🎛️ Easy-to-use popup interface for configuration

## Installation

### Method 1: Load as Unpacked Extension (Recommended for Development)

1. **Download or clone this repository** to your local machine
2. **Open Chrome** and navigate to `chrome://extensions/`
3. **Enable Developer mode** by toggling the switch in the top right corner
4. **Click "Load unpacked"** and select the folder containing the extension files
5. The extension should now appear in your extensions list

### Method 2: Manual Installation

1. Download all files and place them in a folder
2. Follow the same steps as Method 1

## Setup

### 1. Get Your TOTP Secret Key

You'll need the secret key from your authenticator app setup. This is typically:
- A base32-encoded string (like `JBSWY3DPEHPK3PXP`)
- Found in your authenticator app settings
- Usually displayed as a QR code that can be converted to text

### 2. Configure the Extension

1. **Click the extension icon** in your Chrome toolbar
2. **Enter your TOTP secret key** in the password field
3. **Click "Save Secret Key"**
4. The extension will test the key and show the current TOTP code if successful

## Usage

### Automatic Mode

The extension automatically activates when you visit:
- `https://login.microsoftonline.com/common/DeviceAuthTls/reprocess`

It will:
1. Detect the page
2. Look for and click the "Use a verification code" option
3. Wait for the input field to appear
4. Generate and fill the current TOTP code
5. Attempt to submit the form

### Manual Mode

You can also trigger the extension manually:
1. Navigate to any Microsoft login page
2. Click the extension icon
3. Click "Test on Current Page"

## File Structure

```
no2fa/
├── manifest.json          # Extension configuration
├── popup.html            # Extension popup interface
├── popup.js              # Popup functionality
├── content.js            # Main automation script
├── totp.js              # TOTP generation utility
└── README.md            # This file
```

## How It Works

### TOTP Generation
- Uses standard TOTP algorithm (RFC 6238)
- Implements HMAC-SHA1 with 30-second time steps
- Generates 6-digit codes
- No external dependencies

### Page Detection
- Monitors for Microsoft login URLs
- Specifically targets DeviceAuthTls/reprocess pages
- Falls back to general Microsoft login pages

### Element Detection
- Looks for verification code buttons by `data-value="PhoneAppOTP"`
- Falls back to text-based detection
- Searches for input fields using multiple selectors

## Security Notes

- ⚠️ **Your TOTP secret key is stored locally** in Chrome's sync storage
- 🔒 The key is only accessible to this extension
- 🌐 No data is sent to external servers
- 💻 All TOTP generation happens locally in your browser

## Troubleshooting

### Extension Not Working
1. Check that you're on a supported Microsoft login page
2. Verify your secret key is correct (test in popup)
3. Look at browser console for error messages
4. Try manually triggering via the popup

### Secret Key Issues
- Ensure the key is in base32 format
- Remove any spaces or special characters
- Test the key generates valid codes in the popup

### Page Detection Issues
- Make sure you're on `login.microsoftonline.com`
- Try refreshing the page
- Check if the page structure has changed

## Development

### Adding Debug Logging
The extension logs debug information to the browser console. To view:
1. Right-click on the page → "Inspect"
2. Go to the "Console" tab
3. Look for messages prefixed with extension details

### Modifying Selectors
If Microsoft changes their page structure, you may need to update:
- Element selectors in `content.js`
- Button detection logic
- Input field identification

## Supported Pages

- `https://login.microsoftonline.com/common/DeviceAuthTls/reprocess`
- Other Microsoft login pages (with manual triggering)

## Browser Compatibility

- ✅ Chrome (Manifest V3)
- ✅ Chromium-based browsers (Edge, Brave, etc.)
- ❌ Firefox (would need Manifest V2 adaptation)

## License

This extension is provided as-is for educational and personal use.

## Disclaimer

This extension is not affiliated with Microsoft. Use at your own risk and ensure compliance with your organization's security policies. 