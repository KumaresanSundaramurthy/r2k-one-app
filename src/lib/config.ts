/**
 * App-wide configuration.
 *
 * API_BASE_URL points at the NestJS ERP API. During development the phone and this
 * PC must be on the same Wi-Fi; use the PC's LAN address (not localhost).
 * For a production build, switch to the deployed API URL.
 */
export const API_BASE_URL = 'http://192.168.1.8:5000/';
// export const API_BASE_URL = 'https://api.r2kenterprises.com/'; // production

export const REQUEST_TIMEOUT_MS = 15000;

export const APP_NAME = 'R2K Warehouse';
