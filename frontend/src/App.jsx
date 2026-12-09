
import { Routes, Route } from "react-router-dom";
import Courses from "./pages/Courses";
import Sidebar from "./components/Sidebar";
import Navbar from "./components/Navbar";
import Enrollments from "./pages/Enrollments";
import Dashboard from "./pages/Dashboard";
import Students from "./pages/Students";
import Results from "./pages/Results";
import Reports from "./pages/Reports";
function App() {
  return (
    <div className="app-layout">

      <Sidebar />

      <main className="main-content">

        <Navbar />

        <div className="page-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/students" element={<Students />} />
            <Route path="/courses" element={<Courses />} />
            <Route path="/enrollments" element={<Enrollments />} />
            <Route path="/results" element={<Results />} />
            <Route
              path="*"
              element={<h2>Page coming soon</h2>}
            />
          </Routes>
        </div>

      </main>
    </div>
  );
}

export default App;
