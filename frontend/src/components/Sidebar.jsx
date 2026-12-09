import {
  LayoutDashboard,
  Users,
  BookOpen,
  ClipboardList,
  GraduationCap,
  BarChart3,
  LogOut,
  PlaySquare,
  FolderKanban,
  ClipboardCheck,
} from "lucide-react";

import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const menuItems = [
  {
    name: "Dashboard",
    path: "/",
    icon: LayoutDashboard,
    roles: ["ADMIN", "FACULTY"],
  },
  {
    name: "Students",
    path: "/students",
    icon: Users,
    roles: ["ADMIN"],
  },
  {
    name: "Courses",
    path: "/courses",
    icon: BookOpen,
    roles: ["ADMIN", "FACULTY"],
  },
  {
    name: "Course Learning",
    path: "/learning",
    icon: PlaySquare,
    roles: ["STUDENT", "FACULTY", "ADMIN"],
  },
  {
    name: "My Assignments",
    path: "/my-assignments",
    icon: ClipboardCheck,
    roles: ["STUDENT"],
  },
  {
    name: "Course Content",
    path: "/faculty-content",
    icon: FolderKanban,
    roles: ["FACULTY", "ADMIN"],
  },
  {
    name: "Assignments",
    path: "/faculty-assignments",
    icon: ClipboardCheck,
    roles: ["FACULTY", "ADMIN"],
  },
  {
    name: "Enrollments",
    path: "/enrollments",
    icon: ClipboardList,
    roles: ["ADMIN"],
  },
  {
    name: "Exam Results",
    path: "/results",
    icon: GraduationCap,
    roles: ["ADMIN", "FACULTY", "STUDENT"],
  },
  {
    name: "Reports",
    path: "/reports",
    icon: BarChart3,
    roles: ["ADMIN", "FACULTY"],
  },
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const visibleItems = menuItems.filter(
    (item) => !user?.role || item.roles.includes(user.role)
  );

  return (
    <aside className="sidebar">
      <div className="brand">
        <GraduationCap size={30} />
        <div>
          <h2>EduManage</h2>
          <span>Learning Platform</span>
        </div>
      </div>

      <p className="menu-heading">MAIN MENU</p>

      <nav>
        {visibleItems.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/"}
              className={({ isActive }) =>
                isActive ? "nav-item active" : "nav-item"
              }
            >
              <Icon size={19} />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </nav>

      <button
        type="button"
        className="sidebar-bottom logout-btn"
        onClick={logout}
      >
        <LogOut size={18} />
        <span>Sign Out</span>
      </button>
    </aside>
  );
}
