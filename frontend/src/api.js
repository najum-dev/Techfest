import axios from "axios";
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const API = axios.create({ baseURL: API_URL });
API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
API.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem("token")) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      if (window.location.pathname !== "/login")
        window.location.href = "/login";
    }
    return Promise.reject(error);
  },
);
export async function handleMyLoginFunction(data) {
  return await API.post("/auth/login", data);
}
export async function handleMySignupFunction(data) {
  return await API.post("/auth/register", data);
}
export async function handleGetMeFunction() {
  return await API.get("/auth/me");
}
export async function handleUpdateProfileFunction(data) {
  return await API.put("/auth/profile", data);
}
export async function handleGetFestivalFunction() {
  return await API.get("/festival");
}
export async function handleUpdateFestivalFunction(data) {
  return await API.put("/festival", data);
}
export async function handleGetEventsFunction(params = {}) {
  return await API.get("/events", { params });
}
export async function handleGetMyEventsFunction() {
  return await API.get("/events/mine");
}
export async function handleGetEventFunction(id) {
  return await API.get(`/events/${id}`);
}
export async function handleAddEventFunction(data) {
  return await API.post("/events", data);
}
export async function handleUpdateEventFunction(id, data) {
  return await API.put(`/events/${id}`, data);
}
export async function handlePublishEventFunction(id) {
  return await API.post(`/events/${id}/publish`);
}
export async function handleUnpublishEventFunction(id) {
  return await API.post(`/events/${id}/unpublish`);
}
export async function handleGetAdminStatsFunction() {
  return await API.get("/festival/stats");
}
export async function handleGetUsersFunction(params = {}) {
  return await API.get("/users", { params });
}
export async function handleAddUserFunction(data) {
  return await API.post("/users", data);
}
export default API;
export async function registrationApi(method, path, data) {
  return await API.request({ method, url: "/registration" + path, data });
}
export async function progApi(method, path, data) {
  return await API.request({ method, url: "/program" + path, data });
}
