/** Every setting the app reads. Vite only exposes variables that start with VITE_. */
export const env = {
  /** Where the API is. In development Vite proxies /api to the backend on port 8000. */
  apiUrl: import.meta.env.VITE_API_URL ?? "/api/v1",
};
