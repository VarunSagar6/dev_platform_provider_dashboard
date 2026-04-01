import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { copyFileSync, mkdirSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const DEVICE_API_TARGET = 'http://ec2-44-211-26-182.compute-1.amazonaws.com:8080';

const copyStaticPlugin = () => ({
  name: 'copy-static-assets',
  writeBundle() {
    const distDir = resolve(__dirname, 'dist');
    if (!existsSync(distDir)) mkdirSync(distDir, { recursive: true });
    const files = ['admin.html', 'login.html', 'styles.css'];
    for (const f of files) {
      const src = resolve(__dirname, f);
      const dest = resolve(distDir, f);
      if (existsSync(src)) {
        copyFileSync(src, dest);
        console.log(`   Copied ${f} -> dist/`);
      }
    }
    const configSrc = resolve(__dirname, 'config', 'config.js');
    if (existsSync(configSrc)) {
      const configDestDir = resolve(distDir, 'config');
      if (!existsSync(configDestDir)) mkdirSync(configDestDir, { recursive: true });
      copyFileSync(configSrc, resolve(configDestDir, 'config.js'));
      console.log('   Copied config/config.js -> dist/');
    }
  },
});

export default defineConfig({
  plugins: [react(), copyStaticPlugin()],
  server: {
    port: 3000,
    open: false,
    proxy: {
      '/api/proxy': {
        target: DEVICE_API_TARGET,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/proxy/, '/api'),
      },
    },
  },
  preview: {
    port: process.env.PORT || 8080,
    host: '0.0.0.0',
    open: false,
    allowedHosts: ['.railway.app', 'localhost', '127.0.0.1'],
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    minify: 'terser',
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
        },
      },
    },
  },
});
