/**
 * Device API base URL for the React app.
 * Production: same-origin `/api/proxy` (forwarded by server.js to DEVICE_API_BASE).
 * Local `npm run dev`: Vite proxies `/api/proxy` to the device API.
 */
export const API_BASE =
  import.meta.env.VITE_DEVICE_API_BASE || '/api/proxy';
