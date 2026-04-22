import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import Constants from "expo-constants";
import { Platform } from "react-native";

const getExpoHost = () => {
  const hostUri = Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.debuggerHost ?? null;
  return hostUri?.split(":")[0]?.trim() || null;
};

const getDefaultApiUrl = () => {
  if (Platform.OS === "web") {
    return "http://localhost:8080";
  }

  if (Platform.OS === "android") {
    const expoHost = getExpoHost();
    return expoHost ? `http://${expoHost}:8080` : "http://10.0.2.2:8080";
  }

  const expoHost = getExpoHost();
  return expoHost ? `http://${expoHost}:8080` : "http://localhost:8080";
};

export const apiBaseUrl = process.env.EXPO_PUBLIC_API_URL?.trim() || getDefaultApiUrl();

const api = axios.create({
  baseURL: apiBaseUrl,
});

// Add Authorization header if you implement JWT later
api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;

