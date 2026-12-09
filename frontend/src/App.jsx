import { Navigate, Routes, Route } from "react-router-dom";

import { AuthProvider, useAuth } from "./context/AuthContext";
import Courses from "./pages/Courses";
import Sidebar from "./components/Sidebar";
import Navbar from "./components/Navbar";
import Enrollments from "./pages/Enrollments";
import Dashboard from "./pages/Dashboard";
import Students from "./pages/Students";
import Results from "./pages/Results";
import Reports from "./pages/Reports";
import CourseLearning from "./pages/CourseLearning";
import FacultyContent from "./pages/FacultyContent";
import FacultyAssignments from "./pages/FacultyAssignments";
import StudentAssignments from "./pages/StudentAssignments";
import Login from "./pages/Login";

function RoleRoute({ roles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/" replace />;
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="panel">
        <h2>Access Restricted</h2>
        <p className="muted-note" style={{ marginTop: 8 }}>
          Your role ({user.role}) does not have permission to view this page.
        </p>
      </div>
    );
  }
  return children;
}

function AuthenticatedApp() {
  const { user, checking } = useAuth();

  if (checking) {
    return (
      <div className="auth-screen">
        <p className="muted-note">Verifying session...</p>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return (
    <div className="app-layout">
      <Sidebar />

      <main className="main-content">
        <Navbar />

        <div className="page-content">
          <Routes>
            <Route
              path="/"
              element={
                user.role === "STUDENT" ? (
                  <Navigate to="/learning" replace />
                ) : (
                  <Dashboard />
                )
              }
            />
            <Route
              path="/reports"
              element={
                <RoleRoute roles={["ADMIN", "FACULTY"]}>
                  <Reports />
                </RoleRoute>
              }
            />
            <Route
              path="/students"
              element={
                <RoleRoute roles={["ADMIN"]}>
                  <Students />
                </RoleRoute>
              }
            />
            <Route
              path="/courses"
              element={
                <RoleRoute roles={["ADMIN", "FACULTY"]}>
                  <Courses />
                </RoleRoute>
              }
            />
            <Route
              path="/enrollments"
              element={
                <RoleRoute roles={["ADMIN"]}>
                  <Enrollments />
                </RoleRoute>
              }
            />
            <Route path="/results" element={<Results />} />
            <Route path="/learning" element={<CourseLearning />} />
            <Route path="/my-assignments" element={<StudentAssignments />} />
            <Route
              path="/faculty-content"
              element={
                <RoleRoute roles={["FACULTY", "ADMIN"]}>
                  <FacultyContent />
                </RoleRoute>
              }
            />
            <Route
              path="/faculty-assignments"
              element={
                <RoleRoute roles={["FACULTY", "ADMIN"]}>
                  <FacultyAssignments />
                </RoleRoute>
              }
            />
            <Route path="*" element={<h2>Page coming soon</h2>} />
          </Routes>
        </div>
      </main>
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <AuthenticatedApp />
    </AuthProvider>
  );
}

export default App;
