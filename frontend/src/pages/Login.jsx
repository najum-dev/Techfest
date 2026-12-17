import React, { useContext, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { UserContext } from "../context/UserContext.jsx";
import { handleMyLoginFunction } from "../api.js";
export default function Login() {
  const { login } = useContext(UserContext);
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm();
  async function handleMyLoginFormFunction(data) {
    setLoginError("");
    setSubmitting(true);
    try {
      const response = await handleMyLoginFunction(data);
      login(response.data);
      const role = response.data.user.role;
      navigate(
        role === "admin"
          ? "/admin"
          : role === "organizer"
            ? "/organizer"
            : role === "participant"
              ? "/participant"
              : "/",
      );
    } catch (error) {
      setLoginError(error.response?.data?.message || "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <main className="auth-page">
      <section className="auth-panel">
        <Link to="/" className="brand">
          <span className="brand-mark">
            <i className="bi bi-cpu-fill"></i>
          </span>
          <span>
            TECH<span className="brand-accent">FEST</span>
            <small>UNIVERSITY FESTIVAL</small>
          </span>
        </Link>
        <div className="auth-heading">
          <div className="eyebrow">WELCOME BACK</div>
          <h1>
            Sign in to
            <br />
            your account.
          </h1>
          <p>Access your festival workspace and event information.</p>
        </div>
        <form
          className="auth-form"
          onSubmit={handleSubmit(handleMyLoginFormFunction)}
        >
          <label>Email address</label>
          <input
            type="email"
            placeholder="you@university.edu"
            {...register("email", { required: "Email is required" })}
          />
          {errors.email && (
            <small className="field-error">{errors.email.message}</small>
          )}
          <label>Password</label>
          <div className="password-field">
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              {...register("password", { required: "Password is required" })}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
            >
              <i
                className={`bi ${showPassword ? "bi-eye" : "bi-eye-slash"}`}
              ></i>
            </button>
          </div>
          {errors.password && (
            <small className="field-error">{errors.password.message}</small>
          )}
          {loginError && (
            <div className="alert alert-danger py-2">{loginError}</div>
          )}
          <button
            className="btn btn-primary btn-lg w-100"
            disabled={submitting}
          >
            {submitting ? "Signing in..." : "Sign in"}{" "}
            <i className="bi bi-arrow-right"></i>
          </button>
        </form>
        <p className="auth-switch">
          New to the festival?{" "}
          <Link to="/register">Create participant account</Link>
        </p>
        <Link to="/" className="auth-back">
          <i className="bi bi-arrow-left"></i> Back to festival
        </Link>
      </section>
      <aside className="auth-art">
        <div className="auth-art-copy">
          <span>UNIVERSITY TECHNOLOGY FESTIVAL</span>
          <h2>
            Make room
            <br />
            for what's next.
          </h2>
          <p>Three days of ideas, experiments and possibilities.</p>
        </div>
        <div className="auth-art-grid">
          <div>
            <i className="bi bi-braces"></i>
          </div>
          <div>
            <i className="bi bi-cpu"></i>
          </div>
          <div>
            <i className="bi bi-lightning-charge"></i>
          </div>
          <div>
            <i className="bi bi-robot"></i>
          </div>
        </div>
      </aside>
    </main>
  );
}
