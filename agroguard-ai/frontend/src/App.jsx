import { Navigate, Route, Routes } from "react-router-dom";
import Splash from "./pages/Splash";
import Onboarding from "./pages/Onboarding";
import Welcome from "./pages/Welcome";
import Login from "./pages/Login";
import Register from "./pages/Register";
import IdentifierEntry from "./pages/IdentifierEntry";
import VerifyOtp from "./pages/VerifyOtp";
import Home from "./pages/Home";
import DiseaseDetection from "./pages/DiseaseDetection";
import Farm from "./pages/Farm";
import Statistics from "./pages/Statistics";
import Profile from "./pages/Profile";
import Marketplace from "./pages/Marketplace";
import YieldPrediction from "./pages/YieldPrediction";
import { useAuth } from "./context/AuthContext";

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/welcome" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Splash />} />
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/welcome" element={<Welcome />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/mobile-entry" element={<IdentifierEntry />} />
      <Route path="/verify-otp" element={<VerifyOtp />} />

      <Route path="/home" element={<Protected><Home /></Protected>} />
      <Route path="/detect" element={<Protected><DiseaseDetection /></Protected>} />
      <Route path="/farm" element={<Protected><Farm /></Protected>} />
      <Route path="/stats" element={<Protected><Statistics /></Protected>} />
      <Route path="/profile" element={<Protected><Profile /></Protected>} />
      <Route path="/marketplace" element={<Protected><Marketplace /></Protected>} />
      <Route path="/yield" element={<Protected><YieldPrediction /></Protected>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
