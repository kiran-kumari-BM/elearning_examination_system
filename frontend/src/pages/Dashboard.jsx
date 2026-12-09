
import { useEffect, useState } from "react";
import {
  Users,
  BookOpen,
  ClipboardList,
  Award,
} from "lucide-react";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

import api from "../services/api";

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/dashboard")
      .then((response) => setData(response.data))
      .catch(() => setError("Unable to load dashboard data."));
  }, []);

  if (error) return <p>{error}</p>;

  if (!data) return <p>Loading dashboard...</p>;

  const summary = data.summary;

  const stats = [
    {
      title: "Total Students",
      value: summary.total_students,
      icon: Users,
    },
    {
      title: "Total Courses",
      value: summary.total_courses,
      icon: BookOpen,
    },
    {
      title: "Enrollments",
      value: summary.total_enrollments,
      icon: ClipboardList,
    },
    {
      title: "Average Marks",
      value: `${summary.average_marks}%`,
      icon: Award,
    },
  ];

  return (
    <div className="dashboard">

      <div className="page-heading">
        <div>
          <h1>Dashboard Overview</h1>
          <p>Monitor your learning platform performance.</p>
        </div>
      </div>

      <div className="stats-grid">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div className="stat-card" key={stat.title}>
              <div className="stat-icon">
                <Icon size={23} />
              </div>

              <p>{stat.title}</p>
              <h2>{stat.value}</h2>
            </div>
          );
        })}
      </div>

      <div className="content-grid">

        <div className="panel">
          <h3>Course Enrollments</h3>

          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data.course_statistics}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="title" hide />
              <YAxis />
              <Tooltip />
              <Bar
                dataKey="total_enrollments"
                fill="#38bdf8"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="panel">
          <h3>Top Performing Students</h3>

          {data.top_students.map((student) => (
            <div className="student-row" key={student.student_id}>
              <div>
                <strong>{student.name}</strong>
                <p>{student.dept}</p>
              </div>

              <strong>{student.average_marks}%</strong>
            </div>
          ))}
        </div>

      </div>

    </div>
  );
}
