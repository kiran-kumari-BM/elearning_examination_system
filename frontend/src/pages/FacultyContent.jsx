import { useEffect, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  FolderPlus,
  Layers,
  Link2,
  Pencil,
  PlayCircle,
  Plus,
  Trash2,
  Upload,
  AlertTriangle,
  X,
} from "lucide-react";

import api, { resolveFileUrl } from "../services/api";

const RESOURCE_TYPES = ["PDF", "PPT", "DOC", "LINK", "OTHER"];
const UPLOADABLE_TYPES = ["PDF", "PPT", "DOC"];

function isPlaceholderUrl(url) {
  if (!url) return false;
  return (
    url.includes("example.com") ||
    url.includes("youtube.com/results?search_query=")
  );
}

export default function FacultyContent() {
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [content, setContent] = useState(null);
  const [expandedModules, setExpandedModules] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Module modal state
  const [moduleModal, setModuleModal] = useState({
    open: false,
    mode: "create",
    moduleId: null,
  });
  const [moduleForm, setModuleForm] = useState({
    module_title: "",
    description: "",
    sequence_no: "",
  });

  // Lesson modal state
  const [lessonModal, setLessonModal] = useState({
    open: false,
    mode: "create",
    moduleId: null,
    lessonId: null,
  });
  const [lessonForm, setLessonForm] = useState({
    lesson_title: "",
    description: "",
    video_url: "",
    duration_minutes: "15",
    sequence_no: "",
  });

  // Resource modal state
  const [resourceModal, setResourceModal] = useState({
    open: false,
    mode: "create",
    lessonId: null,
    resourceId: null,
  });
  const [resourceSourceMode, setResourceSourceMode] = useState("upload");
  const [resourceForm, setResourceForm] = useState({
    resource_title: "",
    resource_type: "PDF",
    resource_url: "",
  });
  const [resourceFile, setResourceFile] = useState(null);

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

  const fetchCourseContent = async (courseId = selectedCourse) => {
    if (!courseId) return;
    setLoading(true);
    setError("");
    try {
      const res = await api.get(`/courses/${courseId}/content`);
      setContent(res.data);
      setExpandedModules((prev) => {
        const next = { ...prev };
        res.data.modules.forEach((m) => {
          if (next[m.module_id] === undefined) {
            next[m.module_id] = true;
          }
        });
        return next;
      });
    } catch (err) {
      setError(
        err.response?.data?.error || "Unable to load course content."
      );
      setContent(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourseContent(selectedCourse);
  }, [selectedCourse]);

  const showNotice = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(""), 3500);
  };

  const toggleModule = (moduleId) => {
    setExpandedModules((prev) => ({
      ...prev,
      [moduleId]: !prev[moduleId],
    }));
  };

  // -------------------------
  // MODULE HANDLERS
  // -------------------------
  const openCreateModule = () => {
    const nextSeq =
      (content?.modules?.reduce(
        (max, m) => Math.max(max, m.sequence_no || 0),
        0
      ) || 0) + 1;
    setModuleForm({
      module_title: "",
      description: "",
      sequence_no: String(nextSeq),
    });
    setModuleModal({ open: true, mode: "create", moduleId: null });
  };

  const openEditModule = (mod) => {
    setModuleForm({
      module_title: mod.module_title || "",
      description: mod.description || "",
      sequence_no: String(mod.sequence_no ?? ""),
    });
    setModuleModal({
      open: true,
      mode: "edit",
      moduleId: mod.module_id,
    });
  };

  const handleSaveModule = async (e) => {
    e.preventDefault();
    if (!moduleForm.module_title.trim()) {
      alert("Module title is required.");
      return;
    }

    const payload = {
      module_title: moduleForm.module_title.trim(),
      description: moduleForm.description.trim(),
    };
    if (moduleForm.sequence_no !== "") {
      const seq = Number(moduleForm.sequence_no);
      if (!Number.isInteger(seq) || seq < 1) {
        alert("Sequence number must be a positive integer.");
        return;
      }
      payload.sequence_no = seq;
    }

    setSaving(true);
    try {
      if (moduleModal.mode === "edit") {
        await api.put(`/modules/${moduleModal.moduleId}`, payload);
        showNotice("Module updated successfully.");
      } else {
        await api.post(`/courses/${selectedCourse}/modules`, payload);
        showNotice("Module created successfully.");
      }
      setModuleModal({ open: false, mode: "create", moduleId: null });
      await fetchCourseContent();
    } catch (err) {
      alert(err.response?.data?.error || "Unable to save module.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteModule = async (mod) => {
    const lessonCount = mod.lessons?.length || 0;
    const confirmed = window.confirm(
      `Delete module "${mod.module_title}"?\n\nWarning: This will permanently cascade-delete ${lessonCount} lesson(s), their learning resources, and any student progress records for this module.`
    );
    if (!confirmed) return;

    try {
      await api.delete(`/modules/${mod.module_id}`);
      showNotice("Module deleted successfully.");
      await fetchCourseContent();
    } catch (err) {
      alert(err.response?.data?.error || "Unable to delete module.");
    }
  };

  // -------------------------
  // LESSON HANDLERS
  // -------------------------
  const openCreateLesson = (mod) => {
    const nextSeq =
      (mod.lessons?.reduce(
        (max, l) => Math.max(max, l.sequence_no || 0),
        0
      ) || 0) + 1;
    setLessonForm({
      lesson_title: "",
      description: "",
      video_url: "",
      duration_minutes: "15",
      sequence_no: String(nextSeq),
    });
    setLessonModal({
      open: true,
      mode: "create",
      moduleId: mod.module_id,
      lessonId: null,
    });
  };

  const openEditLesson = (lesson, moduleId) => {
    setLessonForm({
      lesson_title: lesson.lesson_title || "",
      description: lesson.description || "",
      video_url: lesson.video_url || "",
      duration_minutes: String(lesson.duration_minutes ?? 0),
      sequence_no: String(lesson.sequence_no ?? ""),
    });
    setLessonModal({
      open: true,
      mode: "edit",
      moduleId,
      lessonId: lesson.lesson_id,
    });
  };

  const handleSaveLesson = async (e) => {
    e.preventDefault();
    if (!lessonForm.lesson_title.trim()) {
      alert("Lesson title is required.");
      return;
    }

    const duration =
      lessonForm.duration_minutes === ""
        ? 0
        : Number(lessonForm.duration_minutes);
    if (!Number.isInteger(duration) || duration < 0) {
      alert("Duration must be a non-negative integer.");
      return;
    }

    const payload = {
      lesson_title: lessonForm.lesson_title.trim(),
      description: lessonForm.description.trim(),
      video_url: lessonForm.video_url.trim(),
      duration_minutes: duration,
    };

    if (lessonForm.sequence_no !== "") {
      const seq = Number(lessonForm.sequence_no);
      if (!Number.isInteger(seq) || seq < 1) {
        alert("Sequence number must be a positive integer.");
        return;
      }
      payload.sequence_no = seq;
    }

    if (
      payload.video_url &&
      !payload.video_url.startsWith("http://") &&
      !payload.video_url.startsWith("https://")
    ) {
      alert("Video URL must start with http:// or https://");
      return;
    }

    setSaving(true);
    try {
      if (lessonModal.mode === "edit") {
        await api.put(`/lessons/${lessonModal.lessonId}`, payload);
        showNotice("Lesson updated successfully.");
      } else {
        await api.post(
          `/modules/${lessonModal.moduleId}/lessons`,
          payload
        );
        showNotice("Lesson created successfully.");
      }
      setLessonModal({
        open: false,
        mode: "create",
        moduleId: null,
        lessonId: null,
      });
      await fetchCourseContent();
    } catch (err) {
      alert(err.response?.data?.error || "Unable to save lesson.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLesson = async (lesson) => {
    if (
      !window.confirm(
        `Delete lesson "${lesson.lesson_title}" and its associated resources?`
      )
    ) {
      return;
    }
    try {
      await api.delete(`/lessons/${lesson.lesson_id}`);
      showNotice("Lesson deleted successfully.");
      await fetchCourseContent();
    } catch (err) {
      alert(err.response?.data?.error || "Unable to delete lesson.");
    }
  };

  // -------------------------
  // RESOURCE HANDLERS
  // -------------------------
  const openCreateResource = (lessonId) => {
    setResourceSourceMode("upload");
    setResourceForm({
      resource_title: "",
      resource_type: "PDF",
      resource_url: "",
    });
    setResourceFile(null);
    setResourceModal({
      open: true,
      mode: "create",
      lessonId,
      resourceId: null,
    });
  };

  const openEditResource = (resource, lessonId) => {
    const isUploaded = resource.resource_url?.startsWith("/api/uploads/");
    setResourceSourceMode(isUploaded ? "upload" : "url");
    setResourceForm({
      resource_title: resource.resource_title || "",
      resource_type: resource.resource_type || "PDF",
      resource_url: isUploaded ? "" : resource.resource_url || "",
    });
    setResourceFile(null);
    setResourceModal({
      open: true,
      mode: "edit",
      lessonId,
      resourceId: resource.resource_id,
    });
  };

  const handleSaveResource = async (e) => {
    e.preventDefault();
    if (!resourceForm.resource_title.trim()) {
      alert("Resource title is required.");
      return;
    }

    setSaving(true);
    try {
      if (resourceSourceMode === "upload") {
        if (resourceModal.mode === "create" && !resourceFile) {
          alert("Please choose a PDF, PPT, or DOC file to upload.");
          setSaving(false);
          return;
        }

        if (resourceFile) {
          const formData = new FormData();
          formData.append(
            "resource_title",
            resourceForm.resource_title.trim()
          );
          formData.append("resource_type", resourceForm.resource_type);
          formData.append("file", resourceFile);

          if (resourceModal.mode === "edit") {
            await api.put(
              `/resources/${resourceModal.resourceId}`,
              formData,
              { headers: { "Content-Type": "multipart/form-data" } }
            );
            showNotice("Resource file updated successfully.");
          } else {
            await api.post(
              `/lessons/${resourceModal.lessonId}/resources`,
              formData,
              { headers: { "Content-Type": "multipart/form-data" } }
            );
            showNotice("Resource uploaded successfully.");
          }
        } else if (resourceModal.mode === "edit") {
          // Editing title only on an existing uploaded resource
          const existingLesson = content?.modules
            ?.flatMap((m) => m.lessons)
            .find((l) => l.lesson_id === resourceModal.lessonId);
          const existingRes = existingLesson?.resources?.find(
            (r) => r.resource_id === resourceModal.resourceId
          );
          await api.put(`/resources/${resourceModal.resourceId}`, {
            resource_title: resourceForm.resource_title.trim(),
            resource_type: resourceForm.resource_type,
            resource_url: existingRes?.resource_url || "",
          });
          showNotice("Resource updated successfully.");
        }
      } else {
        if (!resourceForm.resource_url.trim()) {
          alert("Resource URL is required.");
          setSaving(false);
          return;
        }
        const payload = {
          resource_title: resourceForm.resource_title.trim(),
          resource_type: resourceForm.resource_type,
          resource_url: resourceForm.resource_url.trim(),
        };
        if (resourceModal.mode === "edit") {
          await api.put(
            `/resources/${resourceModal.resourceId}`,
            payload
          );
          showNotice("Resource updated successfully.");
        } else {
          await api.post(
            `/lessons/${resourceModal.lessonId}/resources`,
            payload
          );
          showNotice("Resource added successfully.");
        }
      }

      setResourceModal({
        open: false,
        mode: "create",
        lessonId: null,
        resourceId: null,
      });
      await fetchCourseContent();
    } catch (err) {
      alert(err.response?.data?.error || "Unable to save resource.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteResource = async (resource) => {
    if (
      !window.confirm(
        `Delete resource "${resource.resource_title}"?`
      )
    ) {
      return;
    }
    try {
      await api.delete(`/resources/${resource.resource_id}`);
      showNotice("Resource deleted successfully.");
      await fetchCourseContent();
    } catch (err) {
      alert(err.response?.data?.error || "Unable to delete resource.");
    }
  };

  const totalLessons =
    content?.modules?.reduce(
      (sum, mod) => sum + (mod.lessons?.length || 0),
      0
    ) || 0;

  return (
    <div className="faculty-page">
      <div className="page-heading student-heading">
        <div>
          <h1>Faculty Course Content</h1>
          <p>
            Manage course modules, video lessons, and downloadable study
            materials.
          </p>
        </div>

        <button
          className="primary-button"
          onClick={openCreateModule}
          disabled={!selectedCourse}
        >
          <FolderPlus size={18} /> Add Module
        </button>
      </div>

      {/* Course Selector */}
      <div className="panel learning-course-selector">
        <div>
          <label htmlFor="faculty-course-select">Select Course</label>
          <select
            id="faculty-course-select"
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
          >
            {courses.map((course) => (
              <option key={course.course_id} value={course.course_id}>
                {course.title} ({course.instructor_name})
              </option>
            ))}
          </select>
        </div>

        {content?.course && (
          <div className="faculty-course-badges">
            <span className="department-tag">
              <Layers size={14} /> {content.modules.length} Modules
            </span>
            <span className="department-tag">
              <BookOpen size={14} /> {totalLessons} Lessons
            </span>
          </div>
        )}
      </div>

      {feedback && <div className="success-banner">{feedback}</div>}
      {error && <p className="error-message">{error}</p>}
      {loading && <p className="muted-note">Loading course content...</p>}

      {!loading && content && content.modules.length === 0 && (
        <div className="panel empty-state-panel">
          <BookOpen size={34} color="#38bdf8" />
          <h3>No modules created yet</h3>
          <p>
            Start structuring <strong>{content.course.title}</strong> by
            adding your first module.
          </p>
          <button className="primary-button" onClick={openCreateModule}>
            <Plus size={18} /> Create First Module
          </button>
        </div>
      )}

      {/* Module & Lesson List */}
      <div className="faculty-modules-list">
        {content?.modules?.map((mod) => {
          const isOpen = !!expandedModules[mod.module_id];

          return (
            <div className="panel faculty-module-card" key={mod.module_id}>
              <div className="faculty-module-header">
                <button
                  type="button"
                  className="faculty-module-toggle"
                  onClick={() => toggleModule(mod.module_id)}
                >
                  {isOpen ? (
                    <ChevronDown size={19} />
                  ) : (
                    <ChevronRight size={19} />
                  )}
                  <span className="sequence-pill">
                    Module {mod.sequence_no}
                  </span>
                  <div>
                    <h3>{mod.module_title}</h3>
                    {mod.description && <p>{mod.description}</p>}
                  </div>
                </button>

                <div className="faculty-actions-row">
                  <button
                    className="secondary-button compact-btn"
                    onClick={() => openCreateLesson(mod)}
                  >
                    <Plus size={15} /> Add Lesson
                  </button>
                  <button
                    className="edit-button"
                    title="Edit Module"
                    onClick={() => openEditModule(mod)}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    className="delete-button"
                    title="Delete Module"
                    onClick={() => handleDeleteModule(mod)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="faculty-lessons-container">
                  {mod.lessons.length === 0 ? (
                    <p className="muted-note">
                      No lessons in this module yet. Click "Add Lesson" to add
                      one.
                    </p>
                  ) : (
                    mod.lessons.map((lesson) => (
                      <div
                        className="faculty-lesson-card"
                        key={lesson.lesson_id}
                      >
                        <div className="faculty-lesson-top">
                          <div className="faculty-lesson-info">
                            <div className="faculty-lesson-title-row">
                              <span className="sequence-pill subtle">
                                Lesson {lesson.sequence_no}
                              </span>
                              <h4>{lesson.lesson_title}</h4>
                              <span className="duration-pill">
                                <Clock size={13} />{" "}
                                {lesson.duration_minutes || 0} min
                              </span>
                            </div>
                            {lesson.description && (
                              <p className="faculty-lesson-desc">
                                {lesson.description}
                              </p>
                            )}

                            <div className="faculty-video-row">
                              {lesson.video_url ? (
                                <>
                                  <a
                                    href={lesson.video_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-link"
                                  >
                                    <PlayCircle size={15} /> Video Link{" "}
                                    <ExternalLink size={13} />
                                  </a>
                                  {isPlaceholderUrl(lesson.video_url) && (
                                    <span className="placeholder-badge">
                                      <AlertTriangle size={12} /> Placeholder
                                      search URL — replace with direct video
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="muted-note">
                                  No video attached
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="faculty-actions-row">
                            <button
                              className="secondary-button compact-btn"
                              onClick={() =>
                                openCreateResource(lesson.lesson_id)
                              }
                            >
                              <Upload size={14} /> Add Material
                            </button>
                            <button
                              className="edit-button"
                              title="Edit Lesson"
                              onClick={() =>
                                openEditLesson(lesson, mod.module_id)
                              }
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              className="delete-button"
                              title="Delete Lesson"
                              onClick={() => handleDeleteLesson(lesson)}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>

                        {/* Resources */}
                        {lesson.resources?.length > 0 && (
                          <div className="faculty-resources-list">
                            {lesson.resources.map((res) => (
                              <div
                                className="faculty-resource-item"
                                key={res.resource_id}
                              >
                                <div className="faculty-resource-meta">
                                  <span className="resource-type-badge">
                                    {res.resource_type}
                                  </span>
                                  <a
                                    href={resolveFileUrl(res.resource_url)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="resource-link"
                                  >
                                    <FileText size={14} />
                                    {res.resource_title}
                                  </a>
                                  {isPlaceholderUrl(res.resource_url) && (
                                    <span className="placeholder-badge">
                                      <AlertTriangle size={12} /> Placeholder
                                      link
                                    </span>
                                  )}
                                </div>

                                <div className="faculty-actions-row">
                                  <button
                                    className="edit-button"
                                    title="Edit Resource"
                                    onClick={() =>
                                      openEditResource(res, lesson.lesson_id)
                                    }
                                  >
                                    <Pencil size={14} />
                                  </button>
                                  <button
                                    className="delete-button"
                                    title="Delete Resource"
                                    onClick={() => handleDeleteResource(res)}
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* MODULE MODAL */}
      {moduleModal.open && (
        <div className="modal-overlay">
          <div className="student-modal">
            <div className="modal-header">
              <h2>
                {moduleModal.mode === "edit" ? "Edit Module" : "Add Module"}
              </h2>
              <button
                className="close-button"
                onClick={() =>
                  setModuleModal({ open: false, mode: "create", moduleId: null })
                }
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveModule}>
              <label>Module Title</label>
              <input
                value={moduleForm.module_title}
                onChange={(e) =>
                  setModuleForm({
                    ...moduleForm,
                    module_title: e.target.value,
                  })
                }
                placeholder="e.g., Object-Oriented Programming"
                required
              />

              <label>Description</label>
              <textarea
                rows={3}
                value={moduleForm.description}
                onChange={(e) =>
                  setModuleForm({ ...moduleForm, description: e.target.value })
                }
                placeholder="Brief overview of what students will learn"
              />

              <label>Sequence Number</label>
              <input
                type="number"
                min="1"
                value={moduleForm.sequence_no}
                onChange={(e) =>
                  setModuleForm({ ...moduleForm, sequence_no: e.target.value })
                }
                required
              />

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() =>
                    setModuleModal({
                      open: false,
                      mode: "create",
                      moduleId: null,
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
                  {saving ? "Saving..." : "Save Module"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* LESSON MODAL */}
      {lessonModal.open && (
        <div className="modal-overlay">
          <div className="student-modal">
            <div className="modal-header">
              <h2>
                {lessonModal.mode === "edit" ? "Edit Lesson" : "Add Lesson"}
              </h2>
              <button
                className="close-button"
                onClick={() =>
                  setLessonModal({
                    open: false,
                    mode: "create",
                    moduleId: null,
                    lessonId: null,
                  })
                }
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveLesson}>
              <label>Lesson Title</label>
              <input
                value={lessonForm.lesson_title}
                onChange={(e) =>
                  setLessonForm({
                    ...lessonForm,
                    lesson_title: e.target.value,
                  })
                }
                placeholder="e.g., Decorators and Generators"
                required
              />

              <label>Description</label>
              <textarea
                rows={3}
                value={lessonForm.description}
                onChange={(e) =>
                  setLessonForm({ ...lessonForm, description: e.target.value })
                }
                placeholder="Lesson summary and learning objectives"
              />

              <label>Video URL (YouTube, Vimeo, or MP4)</label>
              <input
                type="url"
                value={lessonForm.video_url}
                onChange={(e) =>
                  setLessonForm({ ...lessonForm, video_url: e.target.value })
                }
                placeholder="https://www.youtube.com/watch?v=..."
              />

              <div className="modal-two-col">
                <div>
                  <label>Duration (minutes)</label>
                  <input
                    type="number"
                    min="0"
                    value={lessonForm.duration_minutes}
                    onChange={(e) =>
                      setLessonForm({
                        ...lessonForm,
                        duration_minutes: e.target.value,
                      })
                    }
                    required
                  />
                </div>
                <div>
                  <label>Sequence Number</label>
                  <input
                    type="number"
                    min="1"
                    value={lessonForm.sequence_no}
                    onChange={(e) =>
                      setLessonForm({
                        ...lessonForm,
                        sequence_no: e.target.value,
                      })
                    }
                    required
                  />
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() =>
                    setLessonModal({
                      open: false,
                      mode: "create",
                      moduleId: null,
                      lessonId: null,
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
                  {saving ? "Saving..." : "Save Lesson"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESOURCE MODAL */}
      {resourceModal.open && (
        <div className="modal-overlay">
          <div className="student-modal">
            <div className="modal-header">
              <h2>
                {resourceModal.mode === "edit"
                  ? "Edit Learning Material"
                  : "Add Learning Material"}
              </h2>
              <button
                className="close-button"
                onClick={() =>
                  setResourceModal({
                    open: false,
                    mode: "create",
                    lessonId: null,
                    resourceId: null,
                  })
                }
              >
                <X size={20} />
              </button>
            </div>

            <div className="source-tabs">
              <button
                type="button"
                className={
                  resourceSourceMode === "upload"
                    ? "source-tab active"
                    : "source-tab"
                }
                onClick={() => {
                  setResourceSourceMode("upload");
                  if (!UPLOADABLE_TYPES.includes(resourceForm.resource_type)) {
                    setResourceForm({ ...resourceForm, resource_type: "PDF" });
                  }
                }}
              >
                <Upload size={15} /> Upload File (PDF / PPT / DOC)
              </button>
              <button
                type="button"
                className={
                  resourceSourceMode === "url"
                    ? "source-tab active"
                    : "source-tab"
                }
                onClick={() => setResourceSourceMode("url")}
              >
                <Link2 size={15} /> External URL
              </button>
            </div>

            <form onSubmit={handleSaveResource}>
              <label>Resource Title</label>
              <input
                value={resourceForm.resource_title}
                onChange={(e) =>
                  setResourceForm({
                    ...resourceForm,
                    resource_title: e.target.value,
                  })
                }
                placeholder="e.g., Lecture Slides Week 3"
                required
              />

              <label>Resource Type</label>
              <select
                value={resourceForm.resource_type}
                onChange={(e) =>
                  setResourceForm({
                    ...resourceForm,
                    resource_type: e.target.value,
                  })
                }
              >
                {(resourceSourceMode === "upload"
                  ? UPLOADABLE_TYPES
                  : RESOURCE_TYPES
                ).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              {resourceSourceMode === "upload" ? (
                <>
                  <label>
                    Select File (.pdf, .ppt, .pptx, .doc, .docx — max 16 MB)
                  </label>
                  <input
                    type="file"
                    accept=".pdf,.ppt,.pptx,.doc,.docx"
                    onChange={(e) =>
                      setResourceFile(e.target.files?.[0] || null)
                    }
                    required={resourceModal.mode === "create"}
                  />
                </>
              ) : (
                <>
                  <label>Resource URL</label>
                  <input
                    type="url"
                    value={resourceForm.resource_url}
                    onChange={(e) =>
                      setResourceForm({
                        ...resourceForm,
                        resource_url: e.target.value,
                      })
                    }
                    placeholder="https://..."
                    required
                  />
                </>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() =>
                    setResourceModal({
                      open: false,
                      mode: "create",
                      lessonId: null,
                      resourceId: null,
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
                  {saving ? "Saving..." : "Save Material"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
