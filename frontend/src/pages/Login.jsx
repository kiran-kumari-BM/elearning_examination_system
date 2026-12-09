import { useState } from "react";
import { GraduationCap, LogIn, UserPlus } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState("login");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "STUDENT",
    dept: "Computer Science",
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(form.email, form.password);
      } else {
        await register({
          name: form.name,
          email: form.email,
          password: form.password,
          role: form.role,
          dept: form.dept,
        });
      }
    } catch (err) {
      setError(err.response?.data?.error || "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-screen">
      <div className="panel auth-card">
        <div className="auth-brand">
          <GraduationCap size={34} color="#38bdf8" />
          <div>
            <h1>EduManage</h1>
            <p>E-Learning &amp; Online Examination System</p>
          </div>
        </div>

        <div className="source-tabs">
          <button
            type="button"
            className={mode === "login" ? "source-tab active" : "source-tab"}
            onClick={() => {
              setMode("login");
              setError("");
            }}
          >
            <LogIn size={15} /> Sign In
          </button>
          <button
            type="button"
            className={mode === "register" ? "source-tab active" : "source-tab"}
            onClick={() => {
              setMode("register");
              setError("");
            }}
          >
            <UserPlus size={15} /> Register
          </button>
        </div>

        {error && <p className="error-message">{error}</p>}

        <form onSubmit={handleSubmit} className="auth-form">
          {mode === "register" && (
            <>
              <label>Full Name</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Enter your full name"
                required
              />

              <label>Role</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="STUDENT">Student</option>
                <option value="FACULTY">Faculty</option>
                <option value="ADMIN">Administrator</option>
              </select>

              {form.role === "STUDENT" && (
                <>
                  <label>Department</label>
                  <input
                    value={form.dept}
                    onChange={(e) => setForm({ ...form, dept: e.target.value })}
                    placeholder="e.g., AI & DS"
                    required
                  />
                </>
              )}
            </>
          )}

          <label>Email Address</label>
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="you@college.edu"
            required
          />

          <label>Password</label>
          <input
            type="password"
            minLength={6}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="Minimum 6 characters"
            required
          />

          <button
            type="submit"
            className="primary-button"
            style={{ width: "100%", justifyContent: "center", marginTop: 8 }}
            disabled={submitting}
          >
            {submitting
              ? "Please wait..."
              : mode === "login"
                ? "Sign In"
                : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
