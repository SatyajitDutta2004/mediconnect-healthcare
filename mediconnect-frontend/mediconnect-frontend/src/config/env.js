const productionApiUrl = "https://mediconnect-healthcare-3m9o.onrender.com/api/v1";
const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();

export const API_URL = import.meta.env.PROD
  ? configuredApiUrl && configuredApiUrl !== "/api/v1"
    ? configuredApiUrl
    : productionApiUrl
  : configuredApiUrl || "/api/v1";
