import axios from "axios";
import * as SecureStore from "expo-secure-store";

import { BASE_URL, TOKEN_KEY, USER_KEY } from "./config";

const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 15_000,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

// Attach stored JWT on every request
apiClient.interceptors.request.use(
  async (config) => {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Handle global response errors
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (__DEV__) {
      console.warn(
        "[API]",
        error.response?.status,
        error.config?.url,
        error.response?.data,
      );
    }

    // If the server says the user is deactivated or deleted, clear stored
    // credentials so AuthContext's session restore redirects to the login screen.
    const forcedLogoutErrors = ["User is deactivated", "User is deleted"];
    if (
      error.response?.status === 401 &&
      forcedLogoutErrors.includes(error.response?.data?.error)
    ) {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      await SecureStore.deleteItemAsync(USER_KEY);
    }

    return Promise.reject(error);
  },
);

export default apiClient;
