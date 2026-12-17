import React, { useContext, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import DashboardLayout from "../components/DashboardLayout.jsx";
import { UserContext } from "../context/UserContext.jsx";
import { handleGetUsersFunction, handleAddUserFunction } from "../api.js";
export default function Users() {
  const { user } = useContext(UserContext);
  const [users, setUsers] = useState([]);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm({ defaultValues: { role: "organizer" } });
  async function load() {
    try {
      const res = await handleGetUsersFunction({ q: query, role });
      setUsers(res.data.users || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load users.");
    }
  }
  useEffect(() => {
    load();
  }, [query, role]);
  async function create(data) {
    setError("");
    setMessage("");
    try {
      await handleAddUserFunction(data);
      setMessage(`${data.role} account created successfully.`);
      reset({ name: "", email: "", password: "", role: data.role });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to create account.");
    }
  }
  return (
    <DashboardLayout
      role="admin"
      user={user}
      title="Users"
      subtitle="Create organizer and judge accounts and review registered users."
    >
      <div className="users-layout">
        <section className="settings-card">
          <div className="panel-heading">
            <div>
              <h2>Create staff account</h2>
              <p>Only administrators can create these roles.</p>
            </div>
          </div>
          <form className="profile-form" onSubmit={handleSubmit(create)}>
            <label>Full name</label>
            <input
              placeholder="Full name"
              {...register("name", { required: true })}
            />
            <label>Email address</label>
            <input
              type="email"
              placeholder="name@university.edu"
              {...register("email", { required: true })}
            />
            <label>Temporary password</label>
            <input
              type="password"
              placeholder="At least 8 characters"
              {...register("password", { required: true, minLength: 8 })}
            />
            <label>Account role</label>
            <select {...register("role")}>
              <option value="organizer">Organizer</option>
              <option value="judge">Judge</option>
            </select>
            <button className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Create User"}
            </button>
            {error && <div className="alert alert-danger">{error}</div>}
            {message && <div className="alert alert-success">{message}</div>}
          </form>
        </section>
        <section className="settings-card">
          <div className="panel-heading">
            <div>
              <h2>All users</h2>
              <p>Search by name or email and filter by role.</p>
            </div>
            <span className="count-chip">{users.length} users</span>
          </div>
          <div className="users-filter">
            <input
              aria-label="Name or email" placeholder="Search by name or email"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="">All roles</option>
              <option value="participant">Participant</option>
              <option value="organizer">Organizer</option>
              <option value="judge">Judge</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Joined</th>
                </tr>
              </thead>
              <tbody>
                {users.map((item) => (
                  <tr key={item._id}>
                    <td>
                      <strong>{item.name}</strong>
                    </td>
                    <td>{item.email}</td>
                    <td>
                      <span className="role-chip">{item.role}</span>
                    </td>
                    <td>{new Date(item.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
