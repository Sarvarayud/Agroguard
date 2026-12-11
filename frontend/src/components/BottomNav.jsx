import { Home, Sprout, BarChart2, User } from "lucide-react";
import { NavLink } from "react-router-dom";

const items = [
  { to: "/home", label: "Home", icon: Home },
  { to: "/farm", label: "Farm", icon: Sprout },
  { to: "/stats", label: "Statistics", icon: BarChart2 },
  { to: "/profile", label: "Profile", icon: User },
];

export default function BottomNav() {
  return (
    <nav className="nav-bottom">
      {items.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) => "nav-item" + (isActive ? " active" : "")}
        >
          <span className="nav-icon-wrap">
            <Icon size={20} />
          </span>
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
