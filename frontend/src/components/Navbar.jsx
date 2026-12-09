import { Bell, Search } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user } = useAuth();
  const displayName = user?.name || "User";
  const displayRole = user?.role || "Member";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <header className="navbar">
      <div>
        <h2>Overview</h2>
        <p>Welcome to your learning management dashboard.</p>
      </div>

      <div className="nav-actions">
        <div className="search-box">
          <Search size={18} />
          <input placeholder="Search anything..." />
        </div>

        <button className="icon-button">
          <Bell size={20} />
        </button>

        <div className="profile">
          <div className="avatar">{initial}</div>
          <div>
            <strong>{displayName}</strong>
            <span>{displayRole}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
