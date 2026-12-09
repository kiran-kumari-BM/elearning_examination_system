import { useEffect, useState } from "react";
import {
  Award,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  FileText,
  Pencil,
  Plus,
  Trash2,
  Users,
  X,
} from "lucide-react";

import api, { downloadProtectedFile } from "../services/api";

function toDatetimeLocalValue(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function toMysqlDatetime(localVal) {
  if (!localVal) return "";
  return `${localVal.replace("T", " ")}:00`;
}

function formatDate(dateStr) {
  if (!dateStr) return "No due date";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString();
}

export default function FacultyAssignments() {
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [assignmentModal, setAssignmentModal] = useState({
    open: false,
    mode: "create",
    assignmentId: null,
  });
  const [assignmentForm, setAssignmentForm] = useState({
    title: "",
    description: "",
    due_date: "",
    max_marks: "100",
    allow_resubmission: false,
    allow_late_submission: false,
  });
  const [questionFile, setQuestionFile] = useState(null);

  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [loadingSubs, setLoadingSubs] = useState(false);

  const [evalModal, setEvalModal] = useState({
    open: false,
    submission: null,
  });
  const [evalForm, setEvalForm] = useState({
    marks: "",
    feedback: "",
  });

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const res = await api.get("/courses");
        setCourses(res.data);
        if (res.data.length > 0) {
          setSelectedCourse(String(res.data[0].course_id));
        }
      } catch (err) {
        setError(err.response?.data?.error || "Unable to load courses.");
      }
    };
    fetchCourses();
  }, []);

  const fetchAssignments = async (courseId = selectedCourse) => {
    if (!courseId) return;
    setLoading(true);
    setError("");
    try {
      const res = await api.get(`/courses/${courseId}/assignments`);
      setAssignments(res.data.assignments || []);
    } catch (err) {
      setError(err.response?.data?.error || "Unable to load assignments.");
      setAssignments([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setSelectedAssignment(null);
    setSubmissions([]);
    fetchAssignments(selectedCourse);
  }, [selectedCourse]);

  const showNotice = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(""), 3500);
  };

  const openCreateModal = () => {
    setAssignmentForm({
      title: "",
      description: "",
      due_date: "",
      max_marks: "100",
      allow_resubmission: false,
      allow_late_submission: false,
    });
    setQuestionFile(null);
    setAssignmentModal({ open: true, mode: "create", assignmentId: null });
  };

  const openEditModal = (a) => {
    setAssignmentForm({
      title: a.title || "",
      description: a.description || "",
      due_date: toDatetimeLocalValue(a.due_date),
      max_marks: String(a.max_marks ?? 100),
      allow_resubmission: Boolean(a.allow_resubmission),
      allow_late_submission: Boolean(a.allow_late_submission),
    });
    setQuestionFile(null);
    setAssignmentModal({
      open: true,
      mode: "edit",
      assignmentId: a.assignment_id,
    });
  };

  const handleSaveAssignment = async (e) => {
    e.preventDefault();
    const maxMarks = Number(assignmentForm.max_marks);
    if (!assignmentForm.title.trim() || !assignmentForm.due_date) {
      alert("Title and due date are required.");
      return;
    }
    if (Number.isNaN(maxMarks) || maxMarks <= 0 || maxMarks > 100) {
      alert("Maximum marks must be between 1 and 100.");
      return;
    }

    const formData = new FormData();
    formData.append("course_id", String(selectedCourse));
    formData.append("title", assignmentForm.title.trim());
    formData.append("description", assignmentForm.description.trim());
    formData.append("due_date", toMysqlDatetime(assignmentForm.due_date));
    formData.append("max_marks", String(maxMarks));
    formData.append(
      "allow_resubmission",
      assignmentForm.allow_resubmission ? "1" : "0"
    );
    formData.append(
      "allow_late_submission",
      assignmentForm.allow_late_submission ? "1" : "0"
    );
    if (questionFile) {
      formData.append("attachment", questionFile);
    }

    setSaving(true);
    try {
      if (assignmentModal.mode === "edit") {
        await api.put(
          `/assignments/${assignmentModal.assignmentId}`,
          formData,
          { headers: { "Content-Type": "multipart/form-data" } }
        );
        showNotice("Assignment updated successfully.");
      } else {
        await api.post("/assignments", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        showNotice("Assignment created successfully.");
      }
      setAssignmentModal({ open: false, mode: "create", assignmentId: null });
      await fetchAssignments();
    } catch (err) {
      alert(err.response?.data?.error || "Unable to save assignment.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAssignment = async (a) => {
    if (Number(a.submission_count) > 0) {
      alert(
        "Cannot delete this assignment because student submissions already exist."
      );
      return;
    }
    if (!window.confirm(`Delete assignment "${a.title}"?`)) return;

    try {
      await api.delete(`/assignments/${a.assignment_id}`);
      showNotice("Assignment deleted successfully.");
      if (selectedAssignment?.assignment_id === a.assignment_id) {
        setSelectedAssignment(null);
        setSubmissions([]);
      }
      await fetchAssignments();
    } catch (err) {
      alert(err.response?.data?.error || "Unable to delete assignment.");
    }
  };

  const loadSubmissions = async (a) => {
    setSelectedAssignment(a);
    setLoadingSubs(true);
    try {
      const res = await api.get(
        `/assignments/${a.assignment_id}/submissions`
      );
      setSubmissions(res.data.submissions || []);
    } catch (err) {
      alert(err.response?.data?.error || "Unable to load submissions.");
    } finally {
      setLoadingSubs(false);
    }
  };

  const handleDownloadQuestion = async (a) => {
    try {
      await downloadProtectedFile(
        `/assignments/${a.assignment_id}/attachment`,
        `assignment_${a.assignment_id}_question`
      );
    } catch (err) {
      alert(err.response?.data?.error || "Unable to download question file.");
    }
  };

  const handleDownloadSubmission = async (sub) => {
    try {
      await downloadProtectedFile(
        `/submissions/${sub.submission_id}/download`,
        sub.original_filename || `submission_${sub.submission_id}`
      );
    } catch (err) {
      alert(err.response?.data?.error || "Unable to download submission.");
    }
  };

  const openEvaluateModal = (sub) => {
    setEvalForm({
      marks:
        sub.marks !== null && sub.marks !== undefined ? String(sub.marks) : "",
      feedback: sub.feedback || "",
    });
    setEvalModal({ open: true, submission: sub });
  };

  const handleEvaluate = async (e) => {
    e.preventDefault();
    const marks = Number(evalForm.marks);
    const maxMarks = Number(selectedAssignment?.max_marks || 100);

    if (evalForm.marks === "" || Number.isNaN(marks) || marks < 0) {
      alert("Marks must be a non-negative number.");
      return;
    }
    if (marks > maxMarks) {
      alert(`Marks cannot exceed maximum marks (${maxMarks}).`);
      return;
    }

    setSaving(true);
    try {
      await api.put(
        `/submissions/${evalModal.submission.submission_id}/evaluate`,
        {
          marks,
          feedback: evalForm.feedback.trim(),
        }
      );
      setEvalModal({ open: false, submission: null });
      showNotice("Submission evaluated successfully.");
      await loadSubmissions(selectedAssignment);
    } catch (err) {
      alert(err.response?.data?.error || "Unable to evaluate submission.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="faculty-page">
      <div className="page-heading student-heading">
        <div>
          <h1>Assignment Management</h1>
          <p>
            Create course assignments, upload question papers, review student
            submissions, and publish marks and feedback.
          </p>
        </div>

        <button
          className="primary-button"
          onClick={openCreateModal}
          disabled={!selectedCourse}
        >
          <Plus size={18} /> Create Assignment
        </button>
      </div>

      <div className="panel learning-course-selector">
        <div>
          <label htmlFor="assign-course-select">Select Course</label>
          <select
            id="assign-course-select"
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
          >
            {courses.map((c) => (
              <option key={c.course_id} value={c.course_id}>
                {c.title} ({c.instructor_name})
              </option>
            ))}
          </select>
        </div>

        <div className="faculty-course-badges">
          <span className="department-tag">
            <ClipboardCheck size={14} /> {assignments.length} Assignments
          </span>
        </div>
      </div>

      {feedback && <div className="success-banner">{feedback}</div>}
      {error && <p className="error-message">{error}</p>}
      {loading && <p className="muted-note">Loading assignments...</p>}

      {!loading && assignments.length === 0 && (
        <div className="panel empty-state-panel">
          <ClipboardCheck size={34} color="#38bdf8" />
          <h3>No assignments for this course</h3>
          <p>Create an assignment to collect and grade student work.</p>
          <button className="primary-button" onClick={openCreateModal}>
            <Plus size={18} /> Create First Assignment
          </button>
        </div>
      )}

      {assignments.length > 0 && (
        <div className="panel student-table-panel">
          <div className="table-toolbar">
            <h3>Course Assignments</h3>
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Due Date</th>
                  <th>Max Marks</th>
                  <th>Question File</th>
                  <th>Submissions</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((a) => {
                  const hasSubs = Number(a.submission_count) > 0;
                  return (
                    <tr key={a.assignment_id}>
                      <td>
                        <strong>{a.title}</strong>
                        {a.description && (
                          <div className="muted-note">{a.description}</div>
                        )}
                        <div className="policy-pills">
                          {Boolean(a.allow_resubmission) && (
                            <span className="sequence-pill subtle">
                              Resubmission Allowed
                            </span>
                          )}
                          {Boolean(a.allow_late_submission) && (
                            <span className="sequence-pill subtle">
                              Late Allowed
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className="duration-pill">
                          <Calendar size={14} /> {formatDate(a.due_date)}
                        </span>
                      </td>
                      <td>{a.max_marks}</td>
                      <td>
                        {a.attachment_url ? (
                          <button
                            type="button"
                            className="secondary-button compact-btn"
                            onClick={() => handleDownloadQuestion(a)}
                          >
                            <Download size={14} /> Question
                          </button>
                        ) : (
                          <span className="muted-note">None</span>
                        )}
                      </td>
                      <td>
                        <button
                          className="secondary-button compact-btn"
                          onClick={() => loadSubmissions(a)}
                        >
                          <Users size={14} /> {a.submission_count || 0} View
                        </button>
                      </td>
                      <td>
                        <div className="table-actions">
                          <button
                            className="edit-button"
                            title="Edit Assignment"
                            onClick={() => openEditModal(a)}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            className="delete-button"
                            title={
                              hasSubs
                                ? "Cannot delete: submissions exist"
                                : "Delete Assignment"
                            }
                            disabled={hasSubs}
                            style={
                              hasSubs
                                ? { opacity: 0.4, cursor: "not-allowed" }
                                : undefined
                            }
                            onClick={() => handleDeleteAssignment(a)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBMISSIONS PANEL */}
      {selectedAssignment && (
        <div className="panel student-table-panel">
          <div className="table-toolbar">
            <div>
              <h3>Submissions: {selectedAssignment.title}</h3>
              <p className="muted-note">
                Max Marks: {selectedAssignment.max_marks} • Total Submissions:{" "}
                {submissions.length}
              </p>
            </div>
            <button
              className="secondary-button compact-btn"
              onClick={() => setSelectedAssignment(null)}
            >
              Close
            </button>
          </div>

          {loadingSubs ? (
            <p className="muted-note">Loading submissions...</p>
          ) : submissions.length === 0 ? (
            <p className="muted-note">
              No students have submitted this assignment yet.
            </p>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Submitted Answer / File</th>
                    <th>Submitted At</th>
                    <th>Status</th>
                    <th>Marks</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {submissions.map((sub) => (
                    <tr key={sub.submission_id}>
                      <td>
                        <strong>{sub.student_name}</strong>
                      </td>
                      <td>
                        {sub.submission_text && (
                          <div style={{ marginBottom: 6 }}>
                            {sub.submission_text}
                          </div>
                        )}
                        {sub.file_url && (
                          <button
                            type="button"
                            className="secondary-button compact-btn"
                            onClick={() => handleDownloadSubmission(sub)}
                          >
                            <FileText size={14} />{" "}
                            {sub.original_filename || "Download Submission"}
                          </button>
                        )}
                      </td>
                      <td>
                        <span className="duration-pill">
                          <Clock size={13} /> {formatDate(sub.submitted_at)}
                        </span>
                      </td>
                      <td>
                        <span
                          className={
                            sub.evaluation_status === "Evaluated"
                              ? "lesson-status completed"
                              : "lesson-status not-started"
                          }
                        >
                          {sub.evaluation_status}
                        </span>
                      </td>
                      <td>
                        {sub.marks !== null && sub.marks !== undefined ? (
                          <div>
                            <strong>
                              {sub.marks} / {selectedAssignment.max_marks}
                            </strong>
                            {sub.feedback && (
                              <div className="muted-note">{sub.feedback}</div>
                            )}
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        <button
                          className="primary-button compact-btn"
                          onClick={() => openEvaluateModal(sub)}
                        >
                          <Award size={14} />{" "}
                          {sub.evaluation_status === "Evaluated"
                            ? "Update Grade"
                            : "Evaluate"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* CREATE / EDIT ASSIGNMENT MODAL */}
      {assignmentModal.open && (
        <div className="modal-overlay">
          <div className="student-modal">
            <div className="modal-header">
              <h2>
                {assignmentModal.mode === "edit"
                  ? "Edit Assignment"
                  : "Create Assignment"}
              </h2>
              <button
                className="close-button"
                onClick={() =>
                  setAssignmentModal({
                    open: false,
                    mode: "create",
                    assignmentId: null,
                  })
                }
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveAssignment}>
              <label>Assignment Title</label>
              <input
                value={assignmentForm.title}
                onChange={(e) =>
                  setAssignmentForm({
                    ...assignmentForm,
                    title: e.target.value,
                  })
                }
                placeholder="e.g., Python Functions & Recursion"
                required
              />

              <label>Detailed Instructions</label>
              <textarea
                rows={3}
                value={assignmentForm.description}
                onChange={(e) =>
                  setAssignmentForm({
                    ...assignmentForm,
                    description: e.target.value,
                  })
                }
                placeholder="Describe deliverables and grading criteria"
              />

              <label>
                Question File (optional — .pdf, .doc, .docx, .ppt, .zip)
              </label>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.zip"
                onChange={(e) =>
                  setQuestionFile(e.target.files?.[0] || null)
                }
              />

              <div className="modal-two-col">
                <div>
                  <label>Due Date & Time</label>
                  <input
                    type="datetime-local"
                    value={assignmentForm.due_date}
                    onChange={(e) =>
                      setAssignmentForm({
                        ...assignmentForm,
                        due_date: e.target.value,
                      })
                    }
                    required
                  />
                </div>
                <div>
                  <label>Maximum Marks (1–100)</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    step="0.5"
                    value={assignmentForm.max_marks}
                    onChange={(e) =>
                      setAssignmentForm({
                        ...assignmentForm,
                        max_marks: e.target.value,
                      })
                    }
                    required
                  />
                </div>
              </div>

              <div className="checkbox-row">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={assignmentForm.allow_resubmission}
                    onChange={(e) =>
                      setAssignmentForm({
                        ...assignmentForm,
                        allow_resubmission: e.target.checked,
                      })
                    }
                  />
                  Allow resubmission before deadline
                </label>

                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={assignmentForm.allow_late_submission}
                    onChange={(e) =>
                      setAssignmentForm({
                        ...assignmentForm,
                        allow_late_submission: e.target.checked,
                      })
                    }
                  />
                  Allow late submissions
                </label>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() =>
                    setAssignmentModal({
                      open: false,
                      mode: "create",
                      assignmentId: null,
                    })
                  }
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save Assignment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EVALUATE SUBMISSION MODAL */}
      {evalModal.open && evalModal.submission && (
        <div className="modal-overlay">
          <div className="student-modal">
            <div className="modal-header">
              <h2>Evaluate: {evalModal.submission.student_name}</h2>
              <button
                className="close-button"
                onClick={() => setEvalModal({ open: false, submission: null })}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleEvaluate}>
              <label>
                Marks (Max: {selectedAssignment?.max_marks || 100})
              </label>
              <input
                type="number"
                min="0"
                max={selectedAssignment?.max_marks || 100}
                step="0.5"
                value={evalForm.marks}
                onChange={(e) =>
                  setEvalForm({ ...evalForm, marks: e.target.value })
                }
                required
              />

              <label>Faculty Feedback</label>
              <textarea
                rows={4}
                value={evalForm.feedback}
                onChange={(e) =>
                  setEvalForm({ ...evalForm, feedback: e.target.value })
                }
                placeholder="Provide constructive feedback for the student"
              />

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() =>
                    setEvalModal({ open: false, submission: null })
                  }
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={saving}
                >
                  <CheckCircle2 size={16} />{" "}
                  {saving ? "Saving..." : "Save Evaluation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
