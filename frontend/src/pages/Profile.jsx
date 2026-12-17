import React, { useContext, useState } from "react";
import { useForm } from "react-hook-form";
import DashboardLayout from "../components/DashboardLayout.jsx";
import { UserContext } from "../context/UserContext.jsx";
import { handleUpdateProfileFunction } from "../api.js";
export default function Profile() {
  const { user, setUser } = useContext(UserContext);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm({
    defaultValues: {
      name: user?.name || "",
      university: user?.university || "",
    },
  });
  async function submit(data) {
    setMessage("");
    setError("");
    try {
      const res = await handleUpdateProfileFunction(data);
      setUser(res.data.user);
      localStorage.setItem("user", JSON.stringify(res.data.user));
      setMessage("Profile updated successfully.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update profile.");
    }
  }
  return (
    <DashboardLayout
      role="participant"
      user={user}
      title="My Profile"
      subtitle="Update the personal details allowed by the festival portal."
    >
      <div className="settings-card">
        <div className="profile-summary">
          <div className="profile-avatar">{user?.name?.slice(0, 1)}</div>
          <div>
            <h3>{user?.name}</h3>
            <p>{user?.email}</p>
            <span className="role-chip">{user?.role}</span>
          </div>
        </div>
        {user?.role === "participant" && <form className="profile-form" onSubmit={handleSubmit(submit)}>
          <div>
            <label>Full name</label>
            <input {...register("name", { required: true })} />
          </div>
          <div>
            <label>University / institution</label>
            <input {...register("university", { required: true })} />
          </div>
          <div>
            <label>Email address</label>
            <input value={user?.email || ""} disabled />
            <small>Email address cannot be changed.</small>
          </div>
          <div>
            <label>Division</label>
            <input value={user?.division || ""} disabled />
            <small>Division cannot be changed.</small>
          </div>
          {message && <div className="alert alert-success">{message}</div>}
          {error && <div className="alert alert-danger">{error}</div>}
          <button className="btn btn-primary" disabled={isSubmitting}>
            Save
          </button>
        </form>}
      </div>
    </DashboardLayout>
  );
}
