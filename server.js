// Simple HTTP server for Railway deployment
// Serves static files from dist directory

import { createServer } from 'http';
import { request as httpRequest } from 'http';
import { readFileSync, existsSync, statSync, readdirSync } from 'fs';
import { join, extname, normalize, resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { URL } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const PORT = process.env.PORT || 8080;
const distDir = resolve(__dirname, 'dist');

// ============================================
// DEVICE API PROXY CONFIGURATION
// ============================================
// Device API base URL (HTTP endpoint that needs to be proxied)
const DEVICE_API_BASE = process.env.DEVICE_API_BASE || 'http://ec2-44-211-26-182.compute-1.amazonaws.com:8080/api';

// Proxy function to forward requests to Device API
function handleProxyRequest(req, res) {
  const clientIP = getClientIP(req);
  let pathname = req.url.split('?')[0];
  
  // Handle CORS preflight (OPTIONS) requests
  if (req.method === 'OPTIONS') {
    res.writeHead(200, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS, PATCH',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
      'Access-Control-Max-Age': '86400', // 24 hours
    });
    res.end();
    return;
  }
  
  // Remove /api/proxy prefix to get the actual API path
  if (pathname.startsWith('/api/proxy')) {
    pathname = pathname.replace('/api/proxy', '');
  }
  
  // Preserve query string
  const queryString = req.url.includes('?') ? req.url.substring(req.url.indexOf('?')) : '';
  const targetUrl = `${DEVICE_API_BASE}${pathname}${queryString}`;
  
  console.log(`🔄 Proxy: ${req.method} ${req.url} → ${targetUrl} (from ${clientIP})`);
  
  try {
    const url = new URL(targetUrl);
    // Prepare headers for forwarding - copy original headers
    const forwardHeaders = { ...req.headers };
    
    // Update host header for target server
    forwardHeaders.host = url.hostname + (url.port ? `:${url.port}` : ':8080');
    
    // Preserve original client IP
    forwardHeaders['x-forwarded-for'] = clientIP;
    
    // Remove headers that shouldn't be forwarded to the device API
    // These headers are browser-specific and cause CORS issues
    const headersToRemove = [
      'connection', 'Connection',
      'host', 'Host',
      'origin', 'Origin',  // Critical: Remove origin to avoid CORS rejection
      'referer', 'Referer', 'referrer', 'Referrer',
      'access-control-request-method', 'Access-Control-Request-Method',
      'access-control-request-headers', 'Access-Control-Request-Headers',
      'sec-fetch-mode', 'Sec-Fetch-Mode',
      'sec-fetch-site', 'Sec-Fetch-Site',
      'sec-fetch-dest', 'Sec-Fetch-Dest',
      'sec-fetch-user', 'Sec-Fetch-User'
    ];
    
    // Remove headers case-insensitively
    headersToRemove.forEach(headerToRemove => {
      Object.keys(forwardHeaders).forEach(key => {
        if (key.toLowerCase() === headerToRemove.toLowerCase()) {
          delete forwardHeaders[key];
        }
      });
    });
    
    // Note: We keep content-length as it's needed for POST/PUT requests
    // Node.js will handle it correctly when piping the request
    
    // Ensure Content-Type is preserved for POST/PUT/PATCH requests if it exists
    // Don't override if it's already set
    if (req.method !== 'GET' && req.method !== 'DELETE' && req.method !== 'OPTIONS') {
      const hasContentType = Object.keys(forwardHeaders).some(key => 
        key.toLowerCase() === 'content-type'
      );
      if (!hasContentType) {
        forwardHeaders['Content-Type'] = 'application/json';
      }
    }
    
    const options = {
      hostname: url.hostname,
      port: url.port || 8080,
      path: url.pathname + url.search,
      method: req.method,
      headers: forwardHeaders
    };
    
    const proxyReq = httpRequest(options, (proxyRes) => {
      // Forward status code and headers
      const responseHeaders = {
        ...proxyRes.headers,
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS, PATCH',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
      };
      
      res.writeHead(proxyRes.statusCode, responseHeaders);
      
      // Pipe the response body
      proxyRes.pipe(res);
    });
    
    proxyReq.on('error', (error) => {
      console.error(`❌ Proxy error to ${targetUrl}:`, error.message);
      if (!res.headersSent) {
        res.writeHead(502, { 
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        });
        res.end(JSON.stringify({ 
          error: 'Proxy Error', 
          message: 'Failed to connect to device API',
          details: error.message 
        }));
      }
    });
    
    // Handle request timeout
    proxyReq.setTimeout(30000, () => {
      console.error(`❌ Proxy timeout to ${targetUrl}`);
      if (!res.headersSent) {
        res.writeHead(504, { 
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        });
        res.end(JSON.stringify({ 
          error: 'Proxy Timeout', 
          message: 'Request to device API timed out'
        }));
      }
      proxyReq.destroy();
    });
    
    // Forward request body if present
    // Pipe the request stream to the proxy request
    req.pipe(proxyReq);
    
  } catch (error) {
    console.error(`❌ Proxy setup error:`, error.message);
    if (!res.headersSent) {
      res.writeHead(500, { 
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      });
      res.end(JSON.stringify({ 
        error: 'Proxy Configuration Error', 
        message: error.message 
      }));
    }
  }
}
// ============================================

// ============================================
// IP ALLOWLIST CONFIGURATION
// ============================================
// Read allowed IPs from environment variable (comma-separated)
// Example: ALLOWED_IPS=203.0.113.45,198.51.100.12,192.0.2.78
const ALLOWED_IPS = process.env.ALLOWED_IPS?.split(',').map(ip => ip.trim()).filter(ip => ip) || [];

// Function to get real client IP (handles Railway proxies)
function getClientIP(req) {
  // Railway uses X-Forwarded-For header for real client IP
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    // X-Forwarded-For can contain multiple IPs (proxy chain), take the first one (original client)
    return forwarded.split(',')[0].trim();
  }
  // Fallback to other headers
  return req.headers['x-real-ip'] || 
         req.socket.remoteAddress || 
         'unknown';
}

// IP Whitelist Middleware
function ipWhitelistMiddleware(req, res, next) {
  // If no IPs configured, allow all (for development/testing)
  if (ALLOWED_IPS.length === 0) {
    const clientIP = getClientIP(req);
    console.log(`⚠️  No IP allowlist configured - allowing all requests from: ${clientIP}`);
    return next();
  }
  
  const clientIP = getClientIP(req);
  
  // Extract pathname for health check exemption
  let pathname = '/';
  try {
    if (req.url) {
      const urlMatch = req.url.match(/^([^?#]*)/);
      pathname = urlMatch ? urlMatch[1] : '/';
    }
  } catch (error) {
    pathname = '/';
  }
  
  // Allow health checks and Railway internal requests
  if (pathname === '/health' || pathname.includes('.well-known') || pathname.includes('favicon.ico')) {
    return next();
  }
  
  // Check if IP is in allowlist
  if (!ALLOWED_IPS.includes(clientIP)) {
    console.warn(`🚫 Blocked access from unauthorized IP: ${clientIP}`);
    console.warn(`   Requested path: ${pathname}`);
    console.warn(`   Allowed IPs: ${ALLOWED_IPS.join(', ')}`);
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ 
      error: 'Access Denied', 
      message: 'Your IP address is not authorized to access this server.',
      your_ip: clientIP,
      allowed_ips_count: ALLOWED_IPS.length
    }));
    return;
  }
  
  console.log(`✅ Allowed access from: ${clientIP} (${pathname})`);
  next();
}
// ============================================

// Check if dist directory exists on startup
if (!existsSync(distDir)) {
  console.error('❌ CRITICAL: dist directory does not exist!');
  console.error(`   Expected location: ${distDir}`);
  console.error('   This usually means the build process failed.');
  console.error('   Please check Railway build logs for errors.');
  console.error('   Server will start but will return 404 for all requests.');
  console.error('');
  console.error('   💡 Solution:');
  console.error('   1. Check Railway build logs for errors');
  console.error('   2. Verify "npm run build" completed successfully');
  console.error('   3. Ensure vite.config.js plugin copied files to dist/');
  console.error('   4. Check that build-config.js ran before vite build');
}

const mimeTypes = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const server = createServer((req, res) => {
  // Apply IP whitelist middleware FIRST, before any other processing
  ipWhitelistMiddleware(req, res, () => {
    // Parse URL to handle query strings
    let pathname = '/';
    try {
      if (req.url) {
        // Extract pathname from URL (handle both absolute and relative paths)
        const urlMatch = req.url.match(/^([^?#]*)/);
        pathname = urlMatch ? urlMatch[1] : '/';
      }
    } catch (error) {
      console.error('Error parsing URL:', error);
      pathname = '/';
    }
    
    // Handle proxy requests BEFORE static file serving
    if (pathname.startsWith('/api/proxy')) {
      return handleProxyRequest(req, res);
    }

    if (pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify({ status: 'ok' }));
      return;
    }
    
    // Log all requests for debugging
    console.log(`📥 Request: ${req.method} ${pathname}`);
  
  // Ignore favicon and devtools requests (but still log them)
  if (pathname.includes('.well-known') || pathname.includes('favicon.ico')) {
    console.log(`   ⏭️  Ignoring: ${pathname}`);
    res.writeHead(404);
    res.end();
    return;
  }
  
  // React SPA (Vite build) at /
  if (pathname === '/') {
    pathname = '/index.html';
  }
  
  // Remove leading slash and normalize path
  const relativePath = pathname.startsWith('/') ? pathname.slice(1) : pathname;
  const filePath = resolve(distDir, relativePath);
  
  // Security: prevent directory traversal - normalize and check
  const normalizedPath = normalize(filePath);
  if (!normalizedPath.startsWith(normalize(distDir))) {
    console.error(`❌ Security: Blocked path traversal attempt: ${pathname}`);
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Forbidden');
    return;
  }
  
  // If file doesn't exist, try with .html extension
  let finalPath = filePath;
  if (!existsSync(finalPath)) {
    const htmlPath = finalPath + '.html';
    if (existsSync(htmlPath)) {
      finalPath = htmlPath;
      console.log(`   🔄 Found with .html extension`);
    }
  }
  
  if (!existsSync(finalPath)) {
    console.error(`❌ File not found: ${pathname}`);
    console.error(`   Requested path: ${pathname}`);
    console.error(`   Resolved to: ${finalPath}`);
    console.error(`   Dist directory: ${distDir}`);
    console.error(`   Dist exists: ${existsSync(distDir)}`);
    
    // List what files actually exist in dist (only if dist exists to avoid crashes)
    if (existsSync(distDir)) {
      try {
        const files = readdirSync(distDir, { withFileTypes: true });
        console.error(`   Files in dist: ${files.map(f => f.name).join(', ')}`);
        // Check for config directory
        const configDir = join(distDir, 'config');
        if (existsSync(configDir)) {
          try {
            const configFiles = readdirSync(configDir);
            console.error(`   Files in dist/config: ${configFiles.join(', ')}`);
          } catch (e) {
            console.error(`   Could not read config directory: ${e.message}`);
          }
        } else {
          console.error(`   Config directory does not exist: ${configDir}`);
        }
      } catch (e) {
        console.error(`   Could not list dist directory: ${e.message}`);
      }
    } else {
      console.error(`   ⚠️  Dist directory does not exist! Build may have failed.`);
    }
    
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end(`Not Found: ${pathname}`);
    return;
  }
  
  try {
    // Double-check file exists before trying to read
    if (!existsSync(finalPath)) {
      console.error(`❌ File disappeared: ${finalPath}`);
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }
    
    const stat = statSync(finalPath);
    if (stat.isDirectory()) {
      const indexPath = join(finalPath, 'index.html');
      if (existsSync(indexPath)) {
        finalPath = indexPath;
      } else {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not Found');
        return;
      }
    }
    
    const ext = extname(finalPath);
    const contentType = mimeTypes[ext] || 'application/octet-stream';
    
    // Read file with error handling
    let content;
    try {
      content = readFileSync(finalPath);
    } catch (readError) {
      console.error(`❌ Error reading file ${finalPath}:`, readError);
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Error reading file');
      return;
    }
    
    console.log(`✅ Serving: ${pathname} (${content.length} bytes) [${contentType}]`);
    res.writeHead(200, { 
      'Content-Type': contentType,
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
      'Access-Control-Allow-Origin': '*'
    });
    res.end(content);
  } catch (error) {
    console.error(`❌ Error serving ${pathname}:`, error);
    console.error(`   Error stack:`, error.stack);
    // Make sure response is sent even on error
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Internal Server Error');
    }
  }
  }); // End of ipWhitelistMiddleware callback
});

// Add error handlers to prevent crashes
server.on('error', (error) => {
  console.error('❌ Server error:', error);
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use`);
    process.exit(1);
  } else {
    console.error('Unexpected server error:', error);
  }
});

process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error);
  // Don't exit - let the server try to continue
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
  // Don't exit - let the server try to continue
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server running on http://0.0.0.0:${PORT}`);
  console.log(`📁 Serving files from: ${distDir}`);
  
  // Display IP allowlist status
  if (ALLOWED_IPS.length > 0) {
    console.log(`\n🔒 IP Allowlist: ENABLED`);
    console.log(`   Allowed IPs (${ALLOWED_IPS.length}): ${ALLOWED_IPS.join(', ')}`);
  } else {
    console.log(`\n⚠️  IP Allowlist: DISABLED (allowing all IPs)`);
    console.log(`   To enable: Set ALLOWED_IPS environment variable in Railway`);
    console.log(`   Example: ALLOWED_IPS=203.0.113.45,198.51.100.12`);
  }
  
  // Display Device API Proxy status
  console.log(`\n🔄 Device API Proxy: ENABLED`);
  console.log(`   Proxy endpoint: /api/proxy/*`);
  console.log(`   Target API: ${DEVICE_API_BASE}`);
  console.log(`   Example: /api/proxy/devices → ${DEVICE_API_BASE}/devices`);
  
  console.log(`\n📄 Available files:`);
  
  // List available files for debugging
  try {
    console.log(`\n📂 Checking dist directory: ${distDir}`);
    console.log(`   Dist exists: ${existsSync(distDir)}`);
    
    if (!existsSync(distDir)) {
      console.error(`   ❌ Dist directory does not exist!`);
      console.error(`   ⚠️  Server will start but will return 404 for all requests`);
      console.error(`   💡 Make sure 'npm run build' completed successfully`);
      return;
    }
    
    const allFiles = readdirSync(distDir, { withFileTypes: true });
    console.log(`\n📋 All files in dist:`);
    allFiles.forEach(file => {
      const fullPath = join(distDir, file.name);
      const relativePath = file.name;
      if (file.isDirectory()) {
        console.log(`   📁 ${relativePath}/`);
        try {
          const dirFiles = readdirSync(fullPath);
          dirFiles.forEach(f => {
            const filePath = join(fullPath, f);
            if (existsSync(filePath)) {
              const stats = statSync(filePath);
              console.log(`      📄 ${relativePath}/${f} (${stats.size} bytes)`);
            }
          });
        } catch (e) {
          console.log(`      ❌ Error reading directory: ${e.message}`);
        }
      } else {
        const stats = statSync(fullPath);
        console.log(`   📄 ${relativePath} (${stats.size} bytes)`);
      }
    });
    
    console.log(`\n🔍 Checking critical files:`);
    const criticalFiles = ['index.html', 'login.html', 'admin.html', 'styles.css', 'config/config.js'];
    criticalFiles.forEach(file => {
      const fullPath = resolve(distDir, file);
      if (existsSync(fullPath)) {
        const stats = statSync(fullPath);
        console.log(`   ✅ ${file} (${stats.size} bytes)`);
        if (stats.size === 0) {
          console.error(`   ⚠️  WARNING: ${file} is EMPTY!`);
        }
      } else {
        console.error(`   ❌ ${file} (MISSING)`);
      }
    });
    console.log('');
  } catch (err) {
    console.error('❌ Error checking files:', err);
    console.error('   Stack:', err.stack);
  }
});
