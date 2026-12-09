
import { Bell, Search } from "lucide-react";

export default function Navbar() {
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
          <div className="avatar">A</div>
          <div>
            <strong>Admin</strong>
            <span>Administrator</span>
          </div>
        </div>
      </div>
    </header>
  );
}
