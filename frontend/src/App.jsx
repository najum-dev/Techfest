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
import Registrations from "./pages/Registrations.jsx";
import Teams from "./pages/Teams.jsx";
import Notices from "./pages/Notices.jsx";
import OrganizerRegistrations from "./pages/OrganizerRegistrations.jsx";
import Program from "./pages/Program.jsx";
import Results from "./pages/Results.jsx";
import MySchedule from "./pages/MySchedule.jsx";
import Statements from "./pages/Statements.jsx";
import AdminVenues from "./pages/AdminVenues.jsx";
import FinancialReports from "./pages/FinancialReports.jsx";
import Appeals from "./pages/Appeals.jsx";
import AdminOps from "./pages/AdminOps.jsx";
import OrganizerProgram from "./pages/OrganizerProgram.jsx";
import JudgeDashboard from "./pages/JudgeDashboard.jsx";
const page = (role, element) => <ProtectedRoute allow={[role]}>{element}</ProtectedRoute>;
const router = createBrowserRouter([
  { path: "/", element: <Home /> },
  { path: "/events", element: <Events /> },
  { path: "/events/:id", element: <EventDetails /> },
  { path: "/participant/registrations", element: page("participant", <Registrations />) },
  { path: "/participant/teams", element: page("participant", <Teams />) },
  { path: "/participant/notices", element: page("participant", <Notices />) },
  { path: "/organizer/registrations", element: page("organizer", <OrganizerRegistrations />) },
  { path: "/program", element: <Program /> },
  { path: "/results", element: <Results /> },
  { path: "/participant/schedule", element: page("participant", <MySchedule />) },
  { path: "/participant/statements", element: page("participant", <Statements />) },
  { path: "/organizer/program", element: page("organizer", <OrganizerProgram />) },
  { path: "/judge", element: page("judge", <JudgeDashboard />) },
  { path: "/admin/venues", element: page("admin", <AdminVenues />) },
  { path: "/admin/finance", element: page("admin", <FinancialReports />) },
  { path: "/admin/appeals", element: page("admin", <Appeals />) },
  { path: "/admin/operations", element: page("admin", <AdminOps />) },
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
