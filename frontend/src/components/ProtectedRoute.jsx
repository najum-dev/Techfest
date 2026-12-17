import React, { useContext } from "react";
import { Navigate } from "react-router-dom";
import { UserContext } from "../context/UserContext.jsx";
export default function ProtectedRoute({ allow, children }) {
  const { user, loading } = useContext(UserContext);
  if (loading)
    return <div className="page-loader">Loading your account...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (allow && !allow.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}
