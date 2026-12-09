import { useEffect, useState } from "react";
import {
  Award,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  FileText,
  Upload,
  X,
} from "lucide-react";

import api, { downloadProtectedFile } from "../services/api";
import { useAuth } from "../context/AuthContext";

function formatDate(dateStr) {
  if (!dateStr) return "No due date";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString();
}

function isPastDeadline(dueStr) {
  if (!dueStr) return false;
  const d = new Date(dueStr);
  if (Number.isNaN(d.getTime())) return false;
  return new Date() > d;
}

export default function StudentAssignments() {
  const { user } = useAuth();
  const studentId = user?.student_id;

  const [assignments, setAssignments] = useState([]);
  const [courseFilter, setCourseFilter] = useState("ALL");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [feedbackMsg, setFeedbackMsg] = useState("");

  const [submitModal, setSubmitModal] = useState({
    open: false,
    assignment: null,
  });
  const [submitText, setSubmitText] = useState("");
  const [submitFile, setSubmitFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchMyAssignments = async () => {
    if (!studentId) return;
    setLoading(true);
    setError("");
    try {
      const res = await api.get(`/students/${studentId}/assignments`);
      setAssignments(res.data.assignments || []);
    } catch (err) {
      setError(err.response?.data?.error || "Unable to load your assignments.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyAssignments();
  }, [studentId]);

  const showNotice = (msg) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(""), 3500);
  };

  const openSubmitModal = (a) => {
    setSubmitText(a.submission_text || "");
    setSubmitFile(null);
    setSubmitModal({ open: true, assignment: a });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const a = submitModal.assignment;
    if (!a) return;

    if (!submitText.trim() && !submitFile && !a.file_url) {
      alert("Please attach a file or enter submission comments.");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("student_id", String(studentId));
      formData.append("submission_text", submitText.trim());
      if (submitFile) {
        formData.append("file", submitFile);
      }

      const res = await api.post(
        `/assignments/${a.assignment_id}/submit`,
        formData,
        { headers: { "Content-Type": "multipart/form-data" } }
      );

      setSubmitModal({ open: false, assignment: null });
      showNotice(res.data.message || "Assignment submitted successfully.");
      await fetchMyAssignments();
    } catch (err) {
      alert(err.response?.data?.error || "Unable to submit assignment.");
    } finally {
      setSubmitting(false);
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

  const handleDownloadSubmission = async (a) => {
    try {
      await downloadProtectedFile(
        `/submissions/${a.submission_id}/download`,
        a.original_filename || `submission_${a.submission_id}`
      );
    } catch (err) {
      alert(
        err.response?.data?.error || "Unable to download your submission file."
      );
    }
  };

  if (!studentId) {
    return (
      <div className="panel">
        <h2>My Assignments</h2>
        <p className="muted-note" style={{ marginTop: 8 }}>
          This view is for student accounts. Use <strong>Assignments</strong>{" "}
          in the sidebar to manage course assignments as faculty.
        </p>
      </div>
    );
  }

  const courseOptions = Array.from(
    new Map(
      assignments.map((a) => [a.course_id, a.course_title])
    ).entries()
  );

  const visibleAssignments =
    courseFilter === "ALL"
      ? assignments
      : assignments.filter((a) => String(a.course_id) === courseFilter);

  const evaluatedCount = assignments.filter(
    (a) => a.evaluation_status === "Evaluated"
  ).length;
  const submittedCount = assignments.filter(
    (a) => a.submission_id !== null
  ).length;

  return (
    <div className="faculty-page">
      <div className="page-heading student-heading">
        <div>
          <h1>My Assignments</h1>
          <p>
            View deadlines, download question papers, upload solutions, and
            track your grades and faculty feedback.
          </p>
        </div>
      </div>

      <div className="learning-stats">
        <div className="stat-card">
          <ClipboardCheck size={23} color="#38bdf8" />
          <p>Total Assignments</p>
          <h2>{assignments.length}</h2>
        </div>
        <div className="stat-card">
          <CheckCircle2 size={23} color="#34d399" />
          <p>Submitted</p>
          <h2>{submittedCount}</h2>
        </div>
        <div className="stat-card">
          <Award size={23} color="#fbbf24" />
          <p>Evaluated</p>
          <h2>{evaluatedCount}</h2>
        </div>
      </div>

      <div className="panel learning-course-selector">
        <div>
          <label htmlFor="my-assign-filter">Filter by Enrolled Course</label>
          <select
            id="my-assign-filter"
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
          >
            <option value="ALL">All Enrolled Courses</option>
            {courseOptions.map(([cid, title]) => (
              <option key={cid} value={String(cid)}>
                {title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {feedbackMsg && <div className="success-banner">{feedbackMsg}</div>}
      {error && <p className="error-message">{error}</p>}
      {loading && <p className="muted-note">Loading assignments...</p>}

      {!loading && visibleAssignments.length === 0 && (
        <div className="panel empty-state-panel">
          <ClipboardCheck size={34} color="#38bdf8" />
          <h3>No assignments found</h3>
          <p className="muted-note">
            Enroll in a course under Course Learning or check back once faculty
            posts assignments.
          </p>
        </div>
      )}

      <div className="faculty-modules-list">
        {visibleAssignments.map((a) => {
          const pastDue = isPastDeadline(a.due_date);
          const isSubmitted = a.submission_id !== null;
          const isEvaluated = a.evaluation_status === "Evaluated";
          const canSubmit =
            (!isSubmitted && (!pastDue || Boolean(a.allow_late_submission))) ||
            (isSubmitted &&
              Boolean(a.allow_resubmission) &&
              !isEvaluated &&
              (!pastDue || Boolean(a.allow_late_submission)));

          return (
            <div className="panel faculty-module-card" key={a.assignment_id}>
              <div className="faculty-lesson-top">
                <div className="faculty-lesson-info">
                  <div className="faculty-lesson-title-row">
                    <span className="sequence-pill">{a.course_title}</span>
                    <h4>{a.assignment_title}</h4>
                    <span
                      className={`lesson-status ${
                        isEvaluated
                          ? "completed"
                          : isSubmitted
                            ? "in-progress"
                            : "not-started"
                      }`}
                    >
                      {a.evaluation_status}
                    </span>
                  </div>

                  {a.description && (
                    <p className="faculty-lesson-desc">{a.description}</p>
                  )}

                  <div className="faculty-video-row">
                    <span className="duration-pill">
                      <Calendar size={14} /> Due: {formatDate(a.due_date)}
                    </span>
                    <span className="duration-pill">
                      <Award size={14} /> Max Marks: {a.max_marks}
                    </span>
                    {pastDue && !isSubmitted && !a.allow_late_submission && (
                      <span className="placeholder-badge">Deadline Passed</span>
                    )}
                  </div>

                  {a.attachment_url && (
                    <div style={{ marginTop: 4 }}>
                      <button
                        type="button"
                        className="secondary-button compact-btn"
                        onClick={() => handleDownloadQuestion(a)}
                      >
                        <Download size={14} /> Download Question File
                      </button>
                    </div>
                  )}

                  {isSubmitted && (
                    <div className="student-submission-box">
                      <div className="faculty-video-row">
                        <span className="duration-pill">
                          <Clock size={13} /> Submitted:{" "}
                          {formatDate(a.submitted_at)}
                        </span>
                      </div>
                      {a.submission_text && (
                        <p>
                          <strong>Comments:</strong> {a.submission_text}
                        </p>
                      )}
                      {a.file_url && (
                        <div>
                          <button
                            type="button"
                            className="secondary-button compact-btn"
                            onClick={() => handleDownloadSubmission(a)}
                          >
                            <FileText size={14} />{" "}
                            {a.original_filename || "Download Submitted File"}
                          </button>
                        </div>
                      )}
                      {isEvaluated && (
                        <p style={{ color: "#6ee7b7", marginTop: 4 }}>
                          <strong>Awarded Marks:</strong> {a.marks} /{" "}
                          {a.max_marks}
                          {a.feedback ? ` — Feedback: ${a.feedback}` : ""}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {canSubmit && (
                  <button
                    className="primary-button compact-btn"
                    onClick={() => openSubmitModal(a)}
                  >
                    <Upload size={14} />{" "}
                    {isSubmitted ? "Resubmit" : "Submit Assignment"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {submitModal.open && submitModal.assignment && (
        <div className="modal-overlay">
          <div className="student-modal">
            <div className="modal-header">
              <h2>
                {submitModal.assignment.submission_id
                  ? "Resubmit Assignment"
                  : "Submit Assignment"}
              </h2>
              <button
                className="close-button"
                onClick={() =>
                  setSubmitModal({ open: false, assignment: null })
                }
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <label>
                Upload Completed File (.pdf, .doc, .docx, .txt, .zip, .py — max
                16 MB)
              </label>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.txt,.zip,.py"
                onChange={(e) => setSubmitFile(e.target.files?.[0] || null)}
              />

              <label>Comments / Text Notes (optional)</label>
              <textarea
                rows={4}
                value={submitText}
                onChange={(e) => setSubmitText(e.target.value)}
                placeholder="Add any notes or text response..."
              />

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() =>
                    setSubmitModal({ open: false, assignment: null })
                  }
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={submitting}
                >
                  {submitting ? "Submitting..." : "Submit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
