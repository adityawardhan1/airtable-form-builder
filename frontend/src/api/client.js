import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL, // e.g. http://localhost:4000/api
  withCredentials: true, // send/receive session cookie
});
