
import { useEffect, useState } from "react";

import {
  BookOpen,
  PlayCircle,
  CheckCircle2,
  Circle,
  Clock,
  FileText,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  LoaderCircle,
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
  ClipboardCheck,
  Upload,
  X
} from "lucide-react";

import api, { resolveFileUrl } from "../services/api";
import { useAuth } from "../context/AuthContext";

function isPlaceholderUrl(url) {
  if (!url) return false;
  return (
    url.includes("example.com") ||
    url.includes("youtube.com/results?search_query=")
  );
}

function getVideoEmbed(url) {
  if (!url) return { type: "none" };
  if (url.includes("youtube.com/results?search_query=")) {
    return { type: "placeholder", url };
  }
  try {
    const parsed = new URL(url);
    if (
      parsed.hostname.includes("youtube.com") &&
      parsed.searchParams.get("v")
    ) {
      return {
        type: "iframe",
        src: `https://www.youtube.com/embed/${parsed.searchParams.get("v")}`,
      };
    }
    if (parsed.hostname === "youtu.be" && parsed.pathname.slice(1)) {
      return {
        type: "iframe",
        src: `https://www.youtube.com/embed/${parsed.pathname.slice(1)}`,
      };
    }
    if (parsed.hostname.includes("youtube.com") && parsed.pathname.startsWith("/embed/")) {
      return { type: "iframe", src: url };
    }
    if (parsed.hostname.includes("vimeo.com") && /^\/\d+/.test(parsed.pathname)) {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      return { type: "iframe", src: `https://player.vimeo.com/video/${id}` };
    }
    if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(parsed.pathname)) {
      return { type: "video", src: url };
    }
  } catch {
    // Fallback to external link
  }
  return { type: "external", url };
}

export default function CourseLearning() {
  // --------------------------------
  // STATE MANAGEMENT
  // --------------------------------

  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState("");

  const [content, setContent] = useState(null);
  const [progress, setProgress] = useState(null);

  const [selectedLesson, setSelectedLesson] = useState(null);

  const [expandedModules, setExpandedModules] = useState({});

  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(false);

  const [courseAssignments, setCourseAssignments] = useState([]);
  const [studentSubmissions, setStudentSubmissions] = useState([]);
  const [submitModal, setSubmitModal] = useState({ open: false, assignment: null });
  const [submitText, setSubmitText] = useState("");
  const [submitFile, setSubmitFile] = useState(null);
  const [submittingAssignment, setSubmittingAssignment] = useState(false);

  const [error, setError] = useState("");
  const [enrolledCourseIds, setEnrolledCourseIds] = useState([]);
  const [notEnrolled, setNotEnrolled] = useState(false);
  const [enrolling, setEnrolling] = useState(false);

  const { user } = useAuth();
  const [previewStudentId, setPreviewStudentId] = useState(
    user?.student_id || 1
  );

  const studentId = user?.student_id || previewStudentId;

  useEffect(() => {
    if (user?.student_id) {
      setPreviewStudentId(user.student_id);
    }
  }, [user]);


  // --------------------------------
  // FETCH COURSES
  // --------------------------------

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const [coursesRes, enrollRes] = await Promise.all([
          api.get("/courses"),
          api.get(`/students/${studentId}/enrollments`).catch(() => ({ data: [] })),
        ]);

        const allCourses = coursesRes.data || [];
        const enrolledIds = (enrollRes.data || []).map((e) => e.course_id);
        setCourses(allCourses);
        setEnrolledCourseIds(enrolledIds);

        if (enrolledIds.length > 0) {
          setSelectedCourse(String(enrolledIds[0]));
        } else if (allCourses.length > 0) {
          setSelectedCourse(String(allCourses[0].course_id));
        }
      } catch (err) {
        setError(
          err.response?.data?.error ||
          "Unable to load courses."
        );
      }
    };

    fetchCourses();
  }, [studentId]);


  // --------------------------------
  // FETCH COURSE CONTENT AND PROGRESS
  // --------------------------------

  const fetchLearningData = async () => {
    if (!selectedCourse) return;
    setLoading(true);
    setError("");
    setNotEnrolled(false);
    setSelectedLesson(null);

    try {
      const [
        contentResponse,
        progressResponse,
        assignmentsResponse,
        studentAssignResponse
      ] = await Promise.all([
        api.get(`/courses/${selectedCourse}/content`),
        api.get(`/students/${studentId}/progress/${selectedCourse}`),
        api.get(`/courses/${selectedCourse}/assignments`),
        api.get(`/students/${studentId}/assignments`)
      ]);

      setContent(contentResponse.data);
      setProgress(progressResponse.data);
      setCourseAssignments(assignmentsResponse.data.assignments || []);
      setStudentSubmissions(studentAssignResponse.data.assignments || []);

      const expanded = {};
      contentResponse.data.modules.forEach((module) => {
        expanded[module.module_id] = true;
      });
      setExpandedModules(expanded);
    } catch (err) {
      if (err.response?.status === 403) {
        setNotEnrolled(true);
        setError("");
      } else {
        setError(
          err.response?.data?.error ||
          "Unable to load course learning content."
        );
      }
      setContent(null);
      setProgress(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLearningData();
  }, [selectedCourse, studentId]);

  const handleSelfEnroll = async () => {
    if (!selectedCourse || enrolling) return;
    setEnrolling(true);
    try {
      await api.post("/enrollments", {
        student_id: studentId,
        course_id: Number(selectedCourse),
      });
      setEnrolledCourseIds((prev) => [...new Set([...prev, Number(selectedCourse)])]);
      await fetchLearningData();
    } catch (err) {
      alert(err.response?.data?.error || "Unable to enroll in course.");
    } finally {
      setEnrolling(false);
    }
  };


  // --------------------------------
  // GET ALL LESSONS IN COURSE ORDER
  // --------------------------------

  const allLessons =
    content?.modules?.flatMap((module) =>
      module.lessons.map((lesson) => ({
        ...lesson,
        module_title: module.module_title
      }))
    ) || [];


  // --------------------------------
  // CURRENT LESSON INDEX
  // --------------------------------

  const currentLessonIndex = allLessons.findIndex(
    (lesson) =>
      lesson.lesson_id === selectedLesson?.lesson_id
  );


  // --------------------------------
  // EXPAND / COLLAPSE MODULE
  // --------------------------------

  const toggleModule = (moduleId) => {
    setExpandedModules((previous) => ({
      ...previous,
      [moduleId]: !previous[moduleId]
    }));
  };


  // --------------------------------
  // OPEN LESSON VIEWER
  // --------------------------------

  const openLesson = (lesson, module) => {
    setSelectedLesson({
      ...lesson,
      module_title: module.module_title
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  };


  // --------------------------------
  // NAVIGATE BETWEEN LESSONS
  // --------------------------------

  const navigateLesson = (direction) => {
    const nextIndex = currentLessonIndex + direction;

    if (
      nextIndex >= 0 &&
      nextIndex < allLessons.length
    ) {
      setSelectedLesson(allLessons[nextIndex]);

      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
    }
  };


  // --------------------------------
  // REFRESH STUDENT PROGRESS
  // --------------------------------

  const refreshProgress = async () => {
    const response = await api.get(
      `/students/${studentId}/progress/${selectedCourse}`
    );

    setProgress(response.data);
  };


  // --------------------------------
  // UPDATE LESSON STATUS
  // --------------------------------

  const updateLessonStatus = async (
    lessonId,
    status
  ) => {
    try {
      setUpdating(true);

      await api.put(
        `/students/${studentId}/lessons/${lessonId}/progress`,
        { status }
      );

      await refreshProgress();

    } catch (err) {
      alert(
        err.response?.data?.error ||
        "Unable to update lesson progress."
      );

    } finally {
      setUpdating(false);
    }
  };


  // --------------------------------
  // MARK LESSON AS COMPLETED
  // --------------------------------

  const markLessonCompleted = async () => {
    if (!selectedLesson || updating) return;

    try {
      setUpdating(true);

      await api.put(
        `/students/${studentId}/lessons/${selectedLesson.lesson_id}/progress`,
        {
          status: "Completed"
        }
      );

      await refreshProgress();

    } catch (err) {
      alert(
        err.response?.data?.error ||
        "Unable to update lesson completion."
      );

    } finally {
      setUpdating(false);
    }
  };


  // --------------------------------
  // SUBMIT STUDENT ASSIGNMENT
  // --------------------------------

  const handleAssignmentSubmit = async (e) => {
    e.preventDefault();
    if (!submitModal.assignment) return;
    if (!submitText.trim() && !submitFile) {
      alert("Please enter submission text or attach a file.");
      return;
    }

    setSubmittingAssignment(true);
    try {
      const formData = new FormData();
      formData.append("student_id", String(studentId));
      formData.append("submission_text", submitText.trim());
      if (submitFile) {
        formData.append("file", submitFile);
      }

      await api.post(
        `/assignments/${submitModal.assignment.assignment_id}/submit`,
        formData,
        { headers: { "Content-Type": "multipart/form-data" } }
      );

      const refreshed = await api.get(`/students/${studentId}/assignments`);
      setStudentSubmissions(refreshed.data.assignments || []);
      setSubmitModal({ open: false, assignment: null });
      setSubmitText("");
      setSubmitFile(null);
    } catch (err) {
      alert(
        err.response?.data?.error ||
        "Unable to submit assignment."
      );
    } finally {
      setSubmittingAssignment(false);
    }
  };

  // --------------------------------
  // GET CURRENT LESSON STATUS
  // --------------------------------

  const currentLessonProgress =
    progress?.lessons?.find(
      (item) =>
        item.lesson_id === selectedLesson?.lesson_id
    );

  const currentLessonStatus =
    currentLessonProgress?.status || "Not Started";


  // --------------------------------
  // PROGRESS CALCULATIONS
  // --------------------------------

  const totalLessons =
    progress?.summary?.total_lessons || 0;

  const completedLessons =
    progress?.summary?.completed_lessons || 0;

  const percentage =
    progress?.summary?.completion_percentage || 0;

  const remainingLessons =
    totalLessons - completedLessons;


  // --------------------------------
  // LOADING AND ERROR STATES
  // --------------------------------

  if (loading && !content) {
    return (
      <div className="learning-loading">
        <LoaderCircle
          className="loading-spinner"
          size={30}
        />

        <p>Loading course content...</p>
      </div>
    );
  }

  if (error && courses.length === 0) {
    return (
      <p className="error-message">
        {error}
      </p>
    );
  }


  // ================================================
  // MAIN RENDER
  // ================================================

  return (
    <div className="learning-page">

      {/* =====================================
          LESSON VIEWER
      ===================================== */}

      {selectedLesson ? (

        <div className="lesson-viewer">

          {/* Viewer Header */}

          <div className="lesson-viewer-header">

            <div>
              <p>
                Course Learning / {selectedLesson.module_title}
              </p>

              <h2>
                {selectedLesson.lesson_title}
              </h2>
            </div>

            <button
              className="secondary-button"
              onClick={() => setSelectedLesson(null)}
            >
              <ArrowLeft size={16} />
              Back to Curriculum
            </button>

          </div>


          {/* Video Section */}

          <div className="lesson-player-panel">

            <div className="lesson-video-container">

              {(() => {
                const video = getVideoEmbed(selectedLesson.video_url);
                if (video.type === "iframe") {
                  return (
                    <div className="embedded-video-wrapper">
                      <iframe
                        src={video.src}
                        title={selectedLesson.lesson_title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                      <div className="video-fallback-bar">
                        <a
                          href={selectedLesson.video_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-link"
                        >
                          Open in new tab <ExternalLink size={13} />
                        </a>
                      </div>
                    </div>
                  );
                }
                if (video.type === "video") {
                  return (
                    <div className="embedded-video-wrapper">
                      <video controls src={video.src} />
                      <div className="video-fallback-bar">
                        <a
                          href={selectedLesson.video_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-link"
                        >
                          Download / open video <ExternalLink size={13} />
                        </a>
                      </div>
                    </div>
                  );
                }
                if (video.type === "placeholder") {
                  return (
                    <div className="lesson-video-placeholder">
                      <AlertTriangle size={44} color="#fbbf24" />
                      <h3>Placeholder Search Link</h3>
                      <p>
                        This lesson currently has a YouTube search query URL
                        rather than a direct video. Ask faculty to replace it
                        with a direct video link.
                      </p>
                      <a
                        href={video.url}
                        target="_blank"
                        rel="noreferrer"
                        className="secondary-button"
                      >
                        Open Search Results <ExternalLink size={15} />
                      </a>
                    </div>
                  );
                }
                if (video.type === "external") {
                  return (
                    <div className="lesson-video-placeholder">
                      <PlayCircle size={55} />
                      <h3>Lesson Video</h3>
                      <a
                        href={video.url}
                        target="_blank"
                        rel="noreferrer"
                        className="primary-button"
                      >
                        Open Video
                        <ExternalLink size={16} />
                      </a>
                      <p>Opens the lesson video in a new tab.</p>
                    </div>
                  );
                }
                return <p>Video is not available for this lesson.</p>;
              })()}

            </div>


            {/* Lesson Description */}

            <div className="lesson-viewer-description">

              <h3>About this lesson</h3>

              <p>
                {selectedLesson.description}
              </p>

              <span>
                <Clock size={15} />

                {selectedLesson.duration_minutes} minutes
              </span>

            </div>


            {/* Learning Resources */}

            <div className="lesson-viewer-resources">

              <h3>Learning Resources</h3>

              {selectedLesson.resources?.length > 0 ? (

                selectedLesson.resources.map(
                  (resource) => (

                    <a
                      key={resource.resource_id}
                      href={resolveFileUrl(resource.resource_url)}
                      target="_blank"
                      rel="noreferrer"
                      className="viewer-resource"
                    >

                      <FileText size={19} />

                      <div>
                        <strong>
                          {resource.resource_title}
                        </strong>

                        <p>
                          {resource.resource_type}
                          {isPlaceholderUrl(resource.resource_url) && (
                            <span className="placeholder-badge" style={{ marginLeft: 8 }}>
                              <AlertTriangle size={11} /> Placeholder link
                            </span>
                          )}
                        </p>
                      </div>

                      <ExternalLink size={16} />

                    </a>

                  )
                )

              ) : (

                <p>
                  No learning resources available.
                </p>

              )}

            </div>


            {/* Lesson Navigation */}

            <div className="lesson-navigation">

              <button
                className="secondary-button"
                onClick={() => navigateLesson(-1)}
                disabled={
                  currentLessonIndex <= 0 ||
                  updating
                }
              >
                <ArrowLeft size={16} />
                Previous Lesson
              </button>


              <button
                className="complete-lesson-button"
                onClick={markLessonCompleted}
                disabled={
                  currentLessonStatus === "Completed" ||
                  updating
                }
              >

                <CheckCircle2 size={17} />

                {updating
                  ? "Saving..."
                  : currentLessonStatus === "Completed"
                    ? "Lesson Completed"
                    : "Mark as Completed"}

              </button>


              <button
                className="primary-button"
                onClick={() => navigateLesson(1)}
                disabled={
                  currentLessonIndex >= allLessons.length - 1 ||
                  updating
                }
              >
                Next Lesson
                <ArrowRight size={16} />
              </button>

            </div>

          </div>

        </div>

      ) : (

        /* =====================================
           COURSE CURRICULUM
        ===================================== */

        <>

          {/* Page Heading */}

          <div className="page-heading">

            <h1>Course Learning</h1>

            <p>
              Explore lessons, access resources and
              track your learning progress.
            </p>

          </div>


          {/* Course Selector */}

          <div className="panel learning-course-selector">

            <div>
              <BookOpen size={22} />

              <span>Select Course</span>
            </div>

            <select
              value={selectedCourse}
              onChange={(e) => {
                setSelectedLesson(null);
                setSelectedCourse(e.target.value);
              }}
            >

              {courses.map((course) => (

                <option
                  key={course.course_id}
                  value={course.course_id}
                >
                  {course.title}
                  {enrolledCourseIds.includes(course.course_id) ? " (Enrolled)" : ""}
                </option>

              ))}

            </select>

          </div>


          {/* Error Message */}

          {error && (
            <p className="error-message">
              {error}
            </p>
          )}


          {/* Loading State */}

          {loading ? (

            <div className="learning-loading">

              <LoaderCircle
                className="loading-spinner"
                size={28}
              />

              <p>Loading course content...</p>

            </div>

          ) : content && progress ? (

            <>

              {/* Course Overview */}

              <div className="panel learning-overview">

                <div className="learning-course-title">

                  <div className="learning-icon">
                    <GraduationCap size={30} />
                  </div>

                  <div>

                    <h2>
                      {content.course.title}
                    </h2>

                    <p>
                      Your learning journey starts here.
                    </p>

                  </div>

                </div>


                {/* Overall Progress */}

                <div className="learning-progress-section">

                  <div className="learning-progress-heading">

                    <span>
                      Overall Progress
                    </span>

                    <strong>
                      {percentage}%
                    </strong>

                  </div>

                  <div className="progress-track">

                    <div
                      className="progress-fill"
                      style={{
                        width: `${percentage}%`
                      }}
                    />

                  </div>

                  <p>
                    {completedLessons} of {totalLessons}
                    {" "}lessons completed
                  </p>

                </div>

              </div>


              {/* Learning Statistics */}

              <div className="learning-stats">

                <div className="stat-card">

                  <BookOpen
                    size={23}
                    color="#38bdf8"
                  />

                  <p>Total Lessons</p>

                  <h2>
                    {totalLessons}
                  </h2>

                </div>


                <div className="stat-card">

                  <CheckCircle2
                    size={23}
                    color="#34d399"
                  />

                  <p>Completed</p>

                  <h2>
                    {completedLessons}
                  </h2>

                </div>


                <div className="stat-card">

                  <Clock
                    size={23}
                    color="#fbbf24"
                  />

                  <p>Remaining</p>

                  <h2>
                    {remainingLessons}
                  </h2>

                </div>

              </div>


              {/* Course Curriculum */}

              <div className="panel learning-content-panel">

                <h3>Course Curriculum</h3>

                {content.modules.map((module) => (

                  <div
                    className="learning-module"
                    key={module.module_id}
                  >

                    {/* Module Header */}

                    <button
                      className="module-header"
                      onClick={() =>
                        toggleModule(module.module_id)
                      }
                    >

                      <div className="module-title">

                        {expandedModules[module.module_id] ? (

                          <ChevronDown size={19} />

                        ) : (

                          <ChevronRight size={19} />

                        )}

                        <div>

                          <h4>
                            {module.module_title}
                          </h4>

                          <p>
                            {module.description}
                          </p>

                        </div>

                      </div>

                      <span className="module-count">
                        {module.lessons.length} lessons
                      </span>

                    </button>


                    {/* Lessons */}

                    {expandedModules[module.module_id] && (

                      <div className="lesson-list">

                        {module.lessons.map((lesson) => {

                          const lessonProgress =
                            progress.lessons.find(
                              (item) =>
                                item.lesson_id === lesson.lesson_id
                            );

                          const status =
                            lessonProgress?.status || "Not Started";


                          return (

                            <div
                              className="lesson-item"
                              key={lesson.lesson_id}
                              onClick={() =>
                                openLesson(lesson, module)
                              }
                            >

                              <div className="lesson-main">

                                {status === "Completed" ? (

                                  <CheckCircle2
                                    size={20}
                                    color="#34d399"
                                  />

                                ) : (

                                  <Circle
                                    size={20}
                                    color="#64748b"
                                  />

                                )}


                                <div className="lesson-details">

                                  <h5>
                                    {lesson.lesson_title}
                                  </h5>

                                  <p>
                                    {lesson.description}
                                  </p>


                                  <span className="lesson-duration">

                                    <Clock size={13} />

                                    {lesson.duration_minutes} minutes

                                  </span>


                                  {/* Video Link */}

                                  {lesson.video_url && (

                                    <a
                                      href={lesson.video_url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="lesson-resource-link"
                                      onClick={(e) =>
                                        e.stopPropagation()
                                      }
                                    >

                                      <PlayCircle size={15} />

                                      Watch Lesson

                                      <ExternalLink size={13} />

                                    </a>

                                  )}


                                  {/* Resource Links */}

                                  {lesson.resources?.map(
                                    (resource) => (

                                      <a
                                        key={resource.resource_id}
                                        href={resolveFileUrl(resource.resource_url)}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="lesson-resource-link"
                                        onClick={(e) =>
                                          e.stopPropagation()
                                        }
                                      >

                                        <FileText size={15} />

                                        {resource.resource_title}

                                        <ExternalLink size={13} />

                                      </a>

                                    )
                                  )}

                                </div>

                              </div>


                              {/* Lesson Status */}

                              <div
                                className="lesson-actions"
                                onClick={(e) =>
                                  e.stopPropagation()
                                }
                              >

                                <span
                                  className={`lesson-status ${
                                    status === "Completed"
                                      ? "completed"
                                      : status === "In Progress"
                                        ? "in-progress"
                                        : "not-started"
                                  }`}
                                >
                                  {status}
                                </span>


                                <select
                                  value={status}
                                  disabled={updating}
                                  onChange={(e) =>
                                    updateLessonStatus(
                                      lesson.lesson_id,
                                      e.target.value
                                    )
                                  }
                                  aria-label={
                                    `Update progress for ${lesson.lesson_title}`
                                  }
                                >

                                  <option value="Not Started">
                                    Not Started
                                  </option>

                                  <option value="In Progress">
                                    In Progress
                                  </option>

                                  <option value="Completed">
                                    Completed
                                  </option>

                                </select>

                              </div>

                            </div>

                          );

                        })}

                      </div>

                    )}

                  </div>

                ))}


                {content.modules.length === 0 && (

                  <p>
                    No modules have been added to this course yet.
                  </p>

                )}

              </div>

              {/* Course Assignments */}

              <div className="panel learning-content-panel" style={{ marginTop: 20 }}>
                <div className="table-toolbar" style={{ marginBottom: 14 }}>
                  <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <ClipboardCheck size={20} color="#38bdf8" />
                    Course Assignments
                  </h3>
                </div>

                {courseAssignments.length === 0 ? (
                  <p className="muted-note">
                    No assignments posted for this course yet.
                  </p>
                ) : (
                  <div className="faculty-lessons-container" style={{ marginTop: 0, borderTop: "none", paddingTop: 0 }}>
                    {courseAssignments.map((assignment) => {
                      const sub = studentSubmissions.find(
                        (s) => s.assignment_id === assignment.assignment_id
                      );
                      return (
                        <div className="faculty-lesson-card" key={assignment.assignment_id}>
                          <div className="faculty-lesson-top">
                            <div className="faculty-lesson-info">
                              <div className="faculty-lesson-title-row">
                                <h4>{assignment.title}</h4>
                                <span className="duration-pill">
                                  Max Marks: {assignment.max_marks}
                                </span>
                                {sub ? (
                                  <span
                                    className={
                                      sub.evaluation_status === "Evaluated"
                                        ? "lesson-status completed"
                                        : "lesson-status in-progress"
                                    }
                                  >
                                    {sub.evaluation_status}
                                  </span>
                                ) : (
                                  <span className="lesson-status not-started">
                                    Not Submitted
                                  </span>
                                )}
                              </div>
                              {assignment.description && (
                                <p className="faculty-lesson-desc">
                                  {assignment.description}
                                </p>
                              )}
                              {assignment.due_date && (
                                <span className="duration-pill">
                                  <Clock size={13} /> Due:{" "}
                                  {new Date(assignment.due_date).toLocaleString()}
                                </span>
                              )}

                              {sub && (
                                <div className="student-submission-box">
                                  {sub.submission_text && (
                                    <p>
                                      <strong>Your Submission:</strong>{" "}
                                      {sub.submission_text}
                                    </p>
                                  )}
                                  {sub.file_url && (
                                    <a
                                      href={resolveFileUrl(sub.file_url)}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-link"
                                    >
                                      <FileText size={14} /> View Submitted File{" "}
                                      <ExternalLink size={12} />
                                    </a>
                                  )}
                                  {sub.evaluation_status === "Evaluated" && (
                                    <p style={{ marginTop: 6, color: "#6ee7b7" }}>
                                      <strong>Marks:</strong> {sub.marks} /{" "}
                                      {assignment.max_marks}
                                      {sub.feedback ? ` — Feedback: ${sub.feedback}` : ""}
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>

                            {!sub && (
                              <button
                                className="primary-button compact-btn"
                                onClick={() => {
                                  setSubmitText("");
                                  setSubmitFile(null);
                                  setSubmitModal({ open: true, assignment });
                                }}
                              >
                                <Upload size={14} /> Submit Assignment
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

            </>

          ) : notEnrolled ? (

            <div className="panel empty-state-panel">
              <GraduationCap size={36} color="#38bdf8" />
              <h3>Not Enrolled Yet</h3>
              <p className="muted-note">
                You are not enrolled in{" "}
                <strong>
                  {courses.find((c) => String(c.course_id) === String(selectedCourse))?.title || "this course"}
                </strong>
                . Enroll now to access lessons, study materials, and assignments.
              </p>
              <button
                className="primary-button"
                onClick={handleSelfEnroll}
                disabled={enrolling}
              >
                {enrolling ? "Enrolling..." : "Enroll in This Course"}
              </button>
            </div>

          ) : (

            <div className="panel">
              <p>
                Select a course to view its learning content.
              </p>
            </div>

          )}

        </>

      )}

      {submitModal.open && submitModal.assignment && (
        <div className="modal-overlay">
          <div className="student-modal">
            <div className="modal-header">
              <h2>Submit: {submitModal.assignment.title}</h2>
              <button
                className="close-button"
                onClick={() => setSubmitModal({ open: false, assignment: null })}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAssignmentSubmit}>
              <label>Submission Text / Answer</label>
              <textarea
                rows={4}
                value={submitText}
                onChange={(e) => setSubmitText(e.target.value)}
                placeholder="Write your answer or notes..."
              />

              <label>
                Attach File (optional — .pdf, .doc, .docx, .txt, .zip, .py)
              </label>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.txt,.zip,.py"
                onChange={(e) => setSubmitFile(e.target.files?.[0] || null)}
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
                  disabled={submittingAssignment}
                >
                  {submittingAssignment ? "Submitting..." : "Submit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
