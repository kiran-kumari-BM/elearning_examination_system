import {
    LayoutDashboard,
    Users,
    BookOpen,
    ClipboardList,
    GraduationCap,
    BarChart3,
    Settings,
    PlayCircle,
  } from "lucide-react";


  const menuItems = [
    { name: "Dashboard", path: "/", icon: LayoutDashboard },
    { name: "Students", path: "/students", icon: Users },
    { name: "Courses", path: "/courses", icon: BookOpen },
    { name: "Course Learning", path: "/learning", icon: PlayCircle },
    { name: "Enrollments", path: "/enrollments", icon: ClipboardList },
    { name: "Exam Results", path: "/results", icon: GraduationCap },
    { name: "Reports", path: "/reports", icon: BarChart3 },
  ];