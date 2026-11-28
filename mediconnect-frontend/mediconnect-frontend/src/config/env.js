const productionApiUrl = "https://mediconnect-healthcare-1.onrender.com/api/v1";
const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();

const isRenderApiUrl = (url) => {
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    return hostname === "onrender.com" || hostname.endsWith(".onrender.com");
  } catch {
    return false;
  }
};

const productionOverride =
  configuredApiUrl &&
  configuredApiUrl !== "/api/v1" &&
  !isRenderApiUrl(configuredApiUrl)
    ? configuredApiUrl
    : productionApiUrl;

export const API_URL = import.meta.env.PROD
  ? productionOverride
  : configuredApiUrl || "/api/v1";
