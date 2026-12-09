import axios from "axios";

export const API_BASE_URL = "http://127.0.0.1:5000/api";
export const BACKEND_ORIGIN = "http://127.0.0.1:5000";
export const TOKEN_STORAGE_KEY = "edumanage_token";
export const USER_STORAGE_KEY = "edumanage_user";

export function resolveFileUrl(url) {
  if (!url) return "";
  if (url.startsWith("/api/")) {
    return `${BACKEND_ORIGIN}${url}`;
  }
  return url;
}

export async function downloadProtectedFile(apiPath, fallbackFilename = "download") {
  const response = await api.get(apiPath, { responseType: "blob" });
  const disposition = response.headers["content-disposition"] || "";
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match ? match[1] : fallbackFilename;

  const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement("a");
  link.href = blobUrl;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const url = error.config?.url || "";
      if (!url.includes("/auth/login") && !url.includes("/auth/register")) {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        localStorage.removeItem(USER_STORAGE_KEY);
        window.dispatchEvent(new Event("edumanage:unauthorized"));
      }
    }
    return Promise.reject(error);
  }
);

export default api;
