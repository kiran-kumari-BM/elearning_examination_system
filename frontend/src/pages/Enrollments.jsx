
import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import api from "../services/api";

export default function Enrollments() {
  const [enrollments, setEnrollments] = useState([]);
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    student_id: "",
    course_id: "",
    enroll_date: "",
    status: "Active"
  });

  const fetchData = async () => {
    try {
      const [enrollmentRes, studentRes, courseRes] =
        await Promise.all([
          api.get("/enrollments"),
          api.get("/students"),
          api.get("/courses")
        ]);

      setEnrollments(enrollmentRes.data);
      setStudents(studentRes.data);
      setCourses(courseRes.data);
      setError("");
    } catch {
      setError("Unable to load enrollment data.");
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      await api.post("/enrollments", {
        ...form,
        student_id: Number(form.student_id),
        course_id: Number(form.course_id)
      });

      setShowForm(false);

      setForm({
        student_id: "",
        course_id: "",
        enroll_date: "",
        status: "Active"
      });

      await fetchData();

    } catch (err) {
      alert(err.response?.data?.error || "Enrollment failed.");
    }
  };

  const handleDelete = async (studentId, courseId) => {
    if (!window.confirm("Delete this enrollment?")) return;

    try {
      await api.delete(
        `/enrollments/${studentId}/${courseId}`
      );

      await fetchData();

    } catch (err) {
      alert(err.response?.data?.error || "Unable to delete enrollment.");
    }
  };

  return (
    <div>
      <div className="page-heading student-heading">
        <div>
          <h1>Enrollment Management</h1>
          <p>Manage student course registrations.</p>
        </div>

        <button
          className="primary-button"
          onClick={() => setShowForm(true)}
        >
          <Plus size={18} /> New Enrollment
        </button>
      </div>

      <div className="student-summary">
        <div className="stat-card">
          <p>Total Enrollments</p>
          <h2>{enrollments.length}</h2>
        </div>
      </div>

      <div className="panel student-table-panel">
        <h3>All Enrollments</h3>

        {error && <p className="error-message">{error}</p>}

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Course</th>
                <th>Enrollment Date</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {enrollments.map((item) => (
                <tr
                  key={`${item.student_id}-${item.course_id}`}
                >
                  <td>{item.student_name}</td>
                  <td>{item.course_title}</td>
                  <td>
                    {item.enroll_date
                      ? String(item.enroll_date).slice(0, 10)
                      : ""}
                  </td>
                  <td>
                    <span className="department-tag">
                      {item.status}
                    </span>
                  </td>
                  <td>
                    <button
                      className="delete-button"
                      onClick={() => handleDelete(
                        item.student_id,
                        item.course_id
                      )}
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}

              {enrollments.length === 0 && (
                <tr>
                  <td colSpan="5">No enrollments found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="modal-overlay">
          <div className="student-modal">
            <div className="modal-header">
              <h2>New Enrollment</h2>

              <button
                className="close-button"
                onClick={() => setShowForm(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <label>Select Student</label>
              <select
                value={form.student_id}
                onChange={(e) => setForm({
                  ...form,
                  student_id: e.target.value
                })}
                required
              >
                <option value="">Choose student</option>

                {students.map((student) => (
                  <option
                    key={student.student_id}
                    value={student.student_id}
                  >
                    {student.name}
                  </option>
                ))}
              </select>

              <label>Select Course</label>
              <select
                value={form.course_id}
                onChange={(e) => setForm({
                  ...form,
                  course_id: e.target.value
                })}
                required
              >
                <option value="">Choose course</option>

                {courses.map((course) => (
                  <option
                    key={course.course_id}
                    value={course.course_id}
                  >
                    {course.title}
                  </option>
                ))}
              </select>

              <label>Enrollment Date</label>
              <input
                type="date"
                value={form.enroll_date}
                onChange={(e) => setForm({
                  ...form,
                  enroll_date: e.target.value
                })}
                required
              />

              <label>Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({
                  ...form,
                  status: e.target.value
                })}
              >
                <option value="Active">Active</option>
                <option value="Completed">Completed</option>
              </select>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button className="primary-button" type="submit">
                  Enroll Student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
