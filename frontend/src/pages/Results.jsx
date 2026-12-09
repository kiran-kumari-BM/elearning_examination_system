
import { useEffect, useState } from "react";
import api from "../services/api";

function Results() {
  const [results, setResults] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingResult, setEditingResult] = useState(null);
  const [search, setSearch] = useState("");

  const [form, setForm] = useState({
    enrollment: "",
    marks: "",
  });

  const loadData = async () => {
    try {
      setLoading(true);

      const [resultsResponse, enrollmentsResponse] =
        await Promise.all([
          api.get("/results"),
          api.get("/enrollments"),
        ]);

      setResults(resultsResponse.data);
      setEnrollments(enrollmentsResponse.data);
    } catch (error) {
      alert("Unable to load exam results.");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openAddModal = () => {
    setEditingResult(null);
    setForm({ enrollment: "", marks: "" });
    setShowModal(true);
  };

  const openEditModal = (result) => {
    setEditingResult(result);
    setForm({
      enrollment: "",
      marks: result.marks,
    });
    setShowModal(true);
  };

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const marks = Number(form.marks);

    if (form.marks === "" || marks < 0 || marks > 100) {
      alert("Enter marks between 0 and 100.");
      return;
    }

    try {
      if (editingResult) {
        await api.put(`/results/${editingResult.result_id}`, {
          marks,
        });

        alert("Result updated successfully.");
      } else {
        if (!form.enrollment) {
          alert("Please select an enrolled student and course.");
          return;
        }

        const [studentId, courseId] = form.enrollment.split("-");

        await api.post("/results", {
          student_id: Number(studentId),
          course_id: Number(courseId),
          marks,
        });

        alert("Result added successfully.");
      }

      setShowModal(false);
      loadData();
    } catch (error) {
      alert(
        error.response?.data?.message ||
        "Unable to save result."
      );
      console.error(error);
    }
  };

  const handleDelete = async (resultId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this result?"
    );

    if (!confirmed) return;

    try {
      await api.delete(`/results/${resultId}`);
      alert("Result deleted successfully.");
      loadData();
    } catch (error) {
      alert("Unable to delete result.");
      console.error(error);
    }
  };

  const getGrade = (marks) => {
    if (marks >= 90) return "A+";
    if (marks >= 80) return "A";
    if (marks >= 70) return "B";
    if (marks >= 60) return "C";
    if (marks >= 50) return "D";
    return "F";
  };

  const filteredResults = results.filter((result) => {
    const searchText = search.toLowerCase();

    return (
      result.student_name?.toLowerCase().includes(searchText) ||
      result.course_title?.toLowerCase().includes(searchText)
    );
  });

  const averageMarks =
    results.length > 0
      ? (
          results.reduce(
            (total, result) => total + Number(result.marks),
            0
          ) / results.length
        ).toFixed(2)
      : "0.00";

  return (
    <div>
      <div className="student-heading">
        <div>
          <h1>Exam Results</h1>
          <p>Manage and track student examination performance.</p>
        </div>

        <button className="primary-button" onClick={openAddModal}>
          + Add Result
        </button>
      </div>

      <div className="student-summary">
        <div>
          <span>Total Results</span>
          <h2>{results.length}</h2>
        </div>

        <div>
          <span>Average Marks</span>
          <h2>{averageMarks}%</h2>
        </div>
      </div>

      <div className="student-table-panel">
        <div className="table-toolbar">
          <input
            type="text"
            placeholder="Search student or course..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <p>Loading results...</p>
        ) : (
          <div className="table-wrapper">
            <table className="student-table">
              <thead>
                <tr>
                  <th>Result ID</th>
                  <th>Student</th>
                  <th>Course</th>
                  <th>Marks</th>
                  <th>Grade</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredResults.map((result) => (
                  <tr key={result.result_id}>
                    <td>#{result.result_id}</td>
                    <td>{result.student_name}</td>
                    <td>{result.course_title}</td>
                    <td>{Number(result.marks).toFixed(2)}%</td>
                    <td>
                      <span className="department-tag">
                        {getGrade(Number(result.marks))}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions">
                        <button
                          className="edit-button"
                          onClick={() => openEditModal(result)}
                        >
                          Edit
                        </button>

                        <button
                          className="delete-button"
                          onClick={() =>
                            handleDelete(result.result_id)
                          }
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {filteredResults.length === 0 && (
                  <tr>
                    <td colSpan="6">No results found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="student-modal">
            <div className="modal-header">
              <h2>
                {editingResult ? "Update Result" : "Add Exam Result"}
              </h2>

              <button
                className="close-button"
                onClick={() => setShowModal(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              {!editingResult && (
                <div>
                  <label>Student and Course</label>

                  <select
                    name="enrollment"
                    value={form.enrollment}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Select enrollment</option>

                    {enrollments.map((item) => (
                      <option
                        key={`${item.student_id}-${item.course_id}`}
                        value={`${item.student_id}-${item.course_id}`}
                      >
                        {item.student_name} — {item.course_title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {editingResult && (
                <p>
                  **Student:** {editingResult.student_name}
                  <br />
                  **Course:** {editingResult.course_title}
                </p>
              )}

              <div>
                <label>Marks (0–100)</label>

                <input
                  type="number"
                  name="marks"
                  min="0"
                  max="100"
                  step="0.01"
                  value={form.marks}
                  onChange={handleChange}
                  placeholder="Enter marks"
                  required
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>

                <button type="submit" className="primary-button">
                  {editingResult ? "Update Result" : "Save Result"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Results;
