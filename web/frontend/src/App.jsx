import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Splash from './pages/Splash';
import Onboarding from './pages/Onboarding';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import SafetyGuidelines from './pages/SafetyGuidelines';
import LocationPermission from './pages/LocationPermission';
import Dashboard from './pages/Dashboard';
import Weather from './pages/Weather';
import DiseaseDetection from './pages/DiseaseDetection';
import YieldPrediction from './pages/YieldPrediction';
import Market from './pages/Market';
import Farm from './pages/Farm';
import Analytics from './pages/Analytics';
import Alerts from './pages/Alerts';
import Schemes from './pages/Schemes';
import Expenses from './pages/Expenses';
import Settings from './pages/Settings';
import Profile from './pages/Profile';
import NotFound from './pages/NotFound';
import NativeAndroidBridge from './utils/nativeBridge';

function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <NativeAndroidBridge />
      <Routes>
        <Route path="/" element={<Splash />} />
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/welcome" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/safety" element={<SafetyGuidelines />} />
        <Route path="/location" element={<LocationPermission />} />

        <Route element={<Layout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/weather" element={<Weather />} />
          <Route path="/disease" element={<DiseaseDetection />} />
          <Route path="/yield" element={<YieldPrediction />} />
          <Route path="/market" element={<Market />} />
          <Route path="/marketplace" element={<Market />} />
          <Route path="/farm" element={<Farm />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/alerts" element={<Alerts />} />
          <Route path="/schemes" element={<Schemes />} />
          <Route path="/expenses" element={<Expenses />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/profile" element={<Profile />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
