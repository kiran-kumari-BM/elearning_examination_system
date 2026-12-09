
import { useEffect, useState } from "react";
import { Plus, Search, Pencil, Trash2, X, BookOpen } from "lucide-react";
import api from "../services/api";

export default function Courses() {
  const [courses, setCourses] = useState([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");

  const emptyForm = {
    title: "",
    instructor_name: "",
    duration_weeks: ""
  };

  const [form, setForm] = useState(emptyForm);

  const fetchCourses = async () => {
    try {
      const response = await api.get("/courses");
      setCourses(response.data);
      setError("");
    } catch {
      setError("Unable to load courses.");
    }
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const payload = {
      ...form,
      duration_weeks: Number(form.duration_weeks)
    };

    try {
      if (editingId) {
        await api.put(`/courses/${editingId}`, payload);
      } else {
        await api.post("/courses", payload);
      }

      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);

      await fetchCourses();
    } catch (err) {
      alert(err.response?.data?.error || "Unable to save course.");
    }
  };

  const handleEdit = (course) => {
    setEditingId(course.course_id);

    setForm({
      title: course.title,
      instructor_name: course.instructor_name || "",
      duration_weeks: String(course.duration_weeks)
    });

    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this course?")) return;

    try {
      await api.delete(`/courses/${id}`);
      await fetchCourses();
    } catch (err) {
      alert(err.response?.data?.error || "Unable to delete course.");
    }
  };

  const filteredCourses = courses.filter((course) =>
    `${course.title} ${course.instructor_name}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="page-heading student-heading">
        <div>
          <h1>Course Management</h1>
          <p>Create and manage available courses.</p>
        </div>

        <button
          className="primary-button"
          onClick={() => {
            setEditingId(null);
            setForm(emptyForm);
            setShowForm(true);
          }}
        >
          <Plus size={18} /> Add Course
        </button>
      </div>

      <div className="student-summary">
        <div className="stat-card">
          <BookOpen size={24} color="#38bdf8" />
          <p>Total Courses</p>
          <h2>{courses.length}</h2>
        </div>
      </div>

      <div className="panel student-table-panel">
        <div className="table-toolbar">
          <h3>All Courses</h3>

          <div className="search-box">
            <Search size={18} />
            <input
              placeholder="Search courses..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {error && <p className="error-message">{error}</p>}

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Course Name</th>
                <th>Instructor</th>
                <th>Duration</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredCourses.map((course) => (
                <tr key={course.course_id}>
                  <td>#{course.course_id}</td>
                  <td><strong>{course.title}</strong></td>
                  <td>{course.instructor_name}</td>
                  <td>{course.duration_weeks} weeks</td>
                  <td>
                    <div className="table-actions">
                      <button
                        className="edit-button"
                        onClick={() => handleEdit(course)}
                      >
                        <Pencil size={16} />
                      </button>

                      <button
                        className="delete-button"
                        onClick={() => handleDelete(course.course_id)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredCourses.length === 0 && (
                <tr>
                  <td colSpan="5">No courses found.</td>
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
              <h2>{editingId ? "Edit Course" : "Add New Course"}</h2>

              <button
                className="close-button"
                onClick={() => setShowForm(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <label>Course Name</label>
              <input
                name="title"
                value={form.title}
                onChange={handleChange}
                placeholder="Enter course name"
                required
              />

              <label>Instructor Name</label>
              <input
                name="instructor_name"
                value={form.instructor_name}
                onChange={handleChange}
                placeholder="Enter instructor name"
                required
              />

              <label>Duration (Weeks)</label>
              <input
                type="number"
                name="duration_weeks"
                min="1"
                value={form.duration_weeks}
                onChange={handleChange}
                required
              />

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button type="submit" className="primary-button">
                  {editingId ? "Update Course" : "Save Course"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
