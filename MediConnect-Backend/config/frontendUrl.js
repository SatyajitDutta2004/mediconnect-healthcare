const productionFrontendUrl =
  "https://mediconnect-healthcare-mediconnect-seven.vercel.app";

export const getFrontendUrl = () => {
  const configuredOrigins = (process.env.FRONTEND_URL || "")
    .split(",")
    .map(origin => origin.trim())
    .filter(Boolean);

  if (process.env.NODE_ENV === "production") {
    for (const origin of configuredOrigins) {
      try {
        const url = new URL(origin);
        if (
          url.protocol === "https:" &&
          !["localhost", "127.0.0.1", "::1"].includes(url.hostname)
        ) {
          return url.origin;
        }
      } catch {
        continue;
      }
    }

    return productionFrontendUrl;
  }

  return configuredOrigins[0] || "http://localhost:5173";
};
