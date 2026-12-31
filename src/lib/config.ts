/**
 * API_BASE_URL is driven by EXPO_PUBLIC_API_URL at build time.
 * Local dev  → .env.local → http://192.168.1.8:5000/
 * Staging    → .env.staging (passed via EAS profile env)
 * Production → .env.production (passed via EAS profile env)
 */
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'http://192.168.1.8:5000/';

export const REQUEST_TIMEOUT_MS = 15000;

export const APP_NAME = 'R2K Warehouse';
