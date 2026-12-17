import React from "react";
import Navbar from "./Navbar.jsx";
export default function DashboardLayout({ title, subtitle, children }) {
  return (
    <>
      <Navbar />
      <main className="page">
        <h1>{title}</h1>
        <p className="lede">{subtitle}</p>
        {children}
      </main>
    </>
  );
}
