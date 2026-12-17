import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import Navbar from "../components/Navbar.jsx";
import { handleMySignupFunction } from "../api.js";
export default function Register() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { division: "A" } });
  async function submit(data) {
    setError("");
    setSuccess("");
    try {
      await handleMySignupFunction(data);
      setSuccess(
        "Your participant account has been created. You can now sign in.",
      );
      setTimeout(() => navigate("/login"), 900);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to create account.");
    }
  }
  return (
    <>
      <Navbar />
      <main className="register-page">
        <div className="register-card">
          <div className="eyebrow">JOIN THE FESTIVAL</div>
          <h1>
            Create your account<span>.</span>
          </h1>
          <p>
            Participant registration is open to university community members.
          </p>
          <form className="form-grid" onSubmit={handleSubmit(submit)}>
            <div className="field-full">
              <label>Full name</label>
              <input
                placeholder="Your full name"
                {...register("name", { required: "Name is required" })}
              />
              {errors.name && (
                <small className="field-error">{errors.name.message}</small>
              )}
            </div>
            <div className="field-full">
              <label>Email address</label>
              <input
                type="email"
                placeholder="you@university.edu"
                {...register("email", { required: "Email is required" })}
              />
              {errors.email && (
                <small className="field-error">{errors.email.message}</small>
              )}
            </div>
            <div>
              <label>University / institution</label>
              <input
                placeholder="Institution name"
                {...register("university", {
                  required: "University is required",
                })}
              />
              {errors.university && (
                <small className="field-error">
                  {errors.university.message}
                </small>
              )}
            </div>
            <div>
              <label>Division</label>
              <select {...register("division", { required: true })}>
                <option value="A">Division A</option>
                <option value="B">Division B</option>
                <option value="C">Division C</option>
              </select>
            </div>
            <div className="field-full">
              <label>Password</label>
              <input
                type="password"
                placeholder="At least 8 characters"
                {...register("password", {
                  required: "Password is required",
                  minLength: { value: 8, message: "Use at least 8 characters" },
                })}
              />
              {errors.password && (
                <small className="field-error">{errors.password.message}</small>
              )}
            </div>
            {error && (
              <div className="field-full alert alert-danger">{error}</div>
            )}
            {success && (
              <div className="field-full alert alert-success">{success}</div>
            )}
            <div className="field-full">
              <button
                className="btn btn-primary btn-lg w-100"
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? "Creating account..."
                  : "Create participant account"}{" "}
                <i className="bi bi-arrow-right"></i>
              </button>
            </div>
          </form>
          <p className="auth-switch">
            Already registered? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </main>
    </>
  );
}
