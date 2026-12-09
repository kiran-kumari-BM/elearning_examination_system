
import {
    LayoutDashboard,
    Users,
    BookOpen,
    ClipboardList,
    GraduationCap,
    BarChart3,
    Settings,
  } from "lucide-react";
  
  import { NavLink } from "react-router-dom";
  
  const menuItems = [
    { name: "Dashboard", path: "/", icon: LayoutDashboard },
    { name: "Students", path: "/students", icon: Users },
    { name: "Courses", path: "/courses", icon: BookOpen },
    { name: "Enrollments", path: "/enrollments", icon: ClipboardList },
    { name: "Exam Results", path: "/results", icon: GraduationCap },
    { name: "Reports", path: "/reports", icon: BarChart3 },
  ];
  
  export default function Sidebar() {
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
          {menuItems.map((item) => {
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
  
        <div className="sidebar-bottom">
          <Settings size={18} />
          <span>Settings</span>
        </div>
      </aside>
    );
  }
  