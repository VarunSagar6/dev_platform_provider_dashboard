// Build-time script to inject environment variables into config.js
// This runs during the build process to create a runtime config file

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const API_BASE = process.env.VITE_API_BASE || 'https://prod-home-services-production.up.railway.app';
const TEST_API_BASE = process.env.VITE_TEST_API_BASE || 'https://home-services-production-2af1.up.railway.app';
// Device API now uses Railway proxy endpoint to avoid mixed content errors
// Default: '/api/proxy' (relative path uses same HTTPS domain)
// Override with VITE_DEVICE_API_BASE environment variable if needed
// The proxy forwards requests to: http://ec2-44-211-26-182.compute-1.amazonaws.com:8080/api
const DEVICE_API_BASE = process.env.VITE_DEVICE_API_BASE || '/api/proxy';
// Stripe publishable key - optional; Stripe features are disabled when not set
const STRIPE_PUBLISHABLE_KEY = process.env.VITE_STRIPE_PUBLISHABLE_KEY || '';

const configContent = `// Runtime Configuration - Auto-generated at build time
// Environment variables injected from Railway/build process
window.VITE_API_BASE = ${JSON.stringify(API_BASE)};
window.VITE_TEST_API_BASE = ${JSON.stringify(TEST_API_BASE)};
window.VITE_DEVICE_API_BASE = ${JSON.stringify(DEVICE_API_BASE)};
window.VITE_STRIPE_PUBLISHABLE_KEY = ${JSON.stringify(STRIPE_PUBLISHABLE_KEY)};

// Make it available via APP_CONFIG
window.APP_CONFIG = {
    API_BASE: window.VITE_API_BASE,
    TEST_API_BASE: window.VITE_TEST_API_BASE,
    DEVICE_API_BASE: window.VITE_DEVICE_API_BASE,
    STRIPE_PUBLISHABLE_KEY: window.VITE_STRIPE_PUBLISHABLE_KEY || ''
};

// Global constants for backward compatibility
const API_BASE = window.APP_CONFIG.API_BASE;
const TEST_API_BASE = window.APP_CONFIG.TEST_API_BASE;
const DEVICE_API_BASE = window.APP_CONFIG.DEVICE_API_BASE;
const STRIPE_PUBLISHABLE_KEY = window.APP_CONFIG.STRIPE_PUBLISHABLE_KEY || '';
`;

const configPath = path.join(__dirname, 'config', 'config.js');
const dir = path.dirname(configPath);
if (!fs.existsSync(dir)) {
  fs.mkdirSync(dir, { recursive: true });
}
fs.writeFileSync(configPath, configContent, 'utf8');

console.log('✅ Config file generated with environment variables');
console.log(`   API_BASE: ${API_BASE}`);
console.log(`   DEVICE_API_BASE: ${DEVICE_API_BASE}`);
console.log(`   STRIPE_PUBLISHABLE_KEY: ${STRIPE_PUBLISHABLE_KEY ? '[set]' : '[not set - Stripe features disabled]'}`);