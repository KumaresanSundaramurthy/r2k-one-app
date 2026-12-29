/** Web storage fallback: SecureStore has no web implementation. */
export const getItem = async (key: string): Promise<string | null> => {
  try { return localStorage.getItem(key); } catch { return null; }
};
export const setItem = async (key: string, value: string): Promise<void> => {
  try { localStorage.setItem(key, value); } catch { /* private mode etc. */ }
};
export const removeItem = async (key: string): Promise<void> => {
  try { localStorage.removeItem(key); } catch { /* ignore */ }
};
