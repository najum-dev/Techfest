import React from "react";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { UserProvider } from "./context/UserContext.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import Home from "./pages/Home.jsx";
import Events from "./pages/Events.jsx";
import EventDetails from "./pages/EventDetails.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import ParticipantDashboard from "./pages/ParticipantDashboard.jsx";
import Profile from "./pages/Profile.jsx";
import OrganizerDashboard from "./pages/OrganizerDashboard.jsx";
import ManageEvents from "./pages/ManageEvents.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import Users from "./pages/Users.jsx";
const router = createBrowserRouter([
  { path: "/", element: <Home /> },
  { path: "/events", element: <Events /> },
  { path: "/events/:id", element: <EventDetails /> },
  { path: "/login", element: <Login /> },
  { path: "/register", element: <Register /> },
  {
    path: "/participant",
    element: (
      <ProtectedRoute allow={["participant"]}>
        <ParticipantDashboard />
      </ProtectedRoute>
    ),
  },
  {
    path: "/profile",
    element: (
      <ProtectedRoute allow={["participant", "judge"]}>
        <Profile />
      </ProtectedRoute>
    ),
  },
  {
    path: "/organizer",
    element: (
      <ProtectedRoute allow={["organizer"]}>
        <OrganizerDashboard />
      </ProtectedRoute>
    ),
  },
  {
    path: "/organizer/events",
    element: (
      <ProtectedRoute allow={["organizer"]}>
        <ManageEvents />
      </ProtectedRoute>
    ),
  },
  {
    path: "/admin",
    element: (
      <ProtectedRoute allow={["admin"]}>
        <AdminDashboard />
      </ProtectedRoute>
    ),
  },
  {
    path: "/admin/users",
    element: (
      <ProtectedRoute allow={["admin"]}>
        <Users />
      </ProtectedRoute>
    ),
  },
]);
export default function App() {
  return (
    <UserProvider>
      <RouterProvider router={router} />
    </UserProvider>
  );
}
