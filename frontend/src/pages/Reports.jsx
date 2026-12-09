
import { useEffect, useState } from "react";
import api from "../services/api";

function Reports() {
  const [rankings, setRankings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadRankings = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/reports/student-rankings");
      setRankings(response.data);
    } catch (err) {
      console.error(err);
      setError("Unable to load student rankings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRankings();
  }, []);

  const getGrade = (marks) => {
    if (marks >= 90) return "A+";
    if (marks >= 80) return "A";
    if (marks >= 70) return "B";
    if (marks >= 60) return "C";
    if (marks >= 50) return "D";
    return "F";
  };

  const average =
    rankings.length > 0
      ? (
          rankings.reduce(
            (total, student) =>
              total + Number(student.average_marks),
            0
          ) / rankings.length
        ).toFixed(2)
      : "0.00";

  return (
    <div>
      <div className="student-heading">
        <div>
          <h1>Student Performance Report</h1>
          <p>Rankings based on students' average examination marks.</p>
        </div>

        <button className="primary-button" onClick={loadRankings}>
          Refresh Report
        </button>
      </div>

      <div className="student-summary">
        <div>
          <span>Students Ranked</span>
          <h2>{rankings.length}</h2>
        </div>

        <div>
          <span>Average Student Score</span>
          <h2>{average}%</h2>
        </div>
      </div>

      <div className="student-table-panel">
        <div className="table-toolbar">
          <h3>Student Rankings</h3>
        </div>

        {loading ? (
          <p>Generating report...</p>
        ) : error ? (
          <p>{error}</p>
        ) : (
          <div className="table-wrapper">
            <table className="student-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Student Name</th>
                  <th>Average Marks</th>
                  <th>Grade</th>
                </tr>
              </thead>

              <tbody>
                {rankings.map((student, index) => (
                  <tr key={student.student_id}>
                    <td>
                      {student.student_rank}
                    </td>

                    <td>{student.name}</td>

                    <td>
                      {Number(student.average_marks).toFixed(2)}%
                    </td>

                    <td>
                      <span className="department-tag">
                        {getGrade(Number(student.average_marks))}
                      </span>
                    </td>
                  </tr>
                ))}

                {rankings.length === 0 && (
                  <tr>
                    <td colSpan="4">No ranking data available.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default Reports;
