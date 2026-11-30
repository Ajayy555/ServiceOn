const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001";

export const API_BASE_URL = configuredApiUrl.replace(/\/+$/, "");
