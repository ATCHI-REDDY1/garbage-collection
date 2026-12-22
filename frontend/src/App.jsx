import React, { useState, useCallback } from 'react';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { ReportIssuePage } from './pages/ReportIssuePage';
import { MyComplaintsPage } from './pages/MyComplaintsPage';
import { TrackComplaintPage } from './pages/TrackComplaintPage';
import { DepartmentDashboard } from './pages/DepartmentDashboard';
import { NotificationsPage } from './pages/NotificationsPage';

function AppShell() {
  const [route, setRoute] = useState({ name: 'home', params: {} });

  const navigate = useCallback((name, params = {}) => {
    setRoute({ name, params });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  let page = null;
  switch (route.name) {
    case 'login':
      page = <LoginPage navigate={navigate} redirectAfter={route.params?.redirectAfter} />;
      break;
    case 'report':
      page = <ReportIssuePage navigate={navigate} />;
      break;
    case 'my-complaints':
      page = <MyComplaintsPage navigate={navigate} />;
      break;
    case 'track':
      page = <TrackComplaintPage initialCode={route.params?.code} navigate={navigate} />;
      break;
    case 'dashboard':
      page = <DepartmentDashboard navigate={navigate} />;
      break;
    case 'notifications':
      page = <NotificationsPage navigate={navigate} />;
      break;
    default:
      page = <HomePage navigate={navigate} />;
  }

  return (
    <div className="app-shell">
      <Navbar route={route} navigate={navigate} />
      <main className="main-content">{page}</main>
      <footer className="footer">
        <div className="footer-inner">
          <span>
            <strong>CivicPulse</strong> — AI-Based Public Grievance & Civic Issue Reporting System
          </span>
          <span>
            React · Node.js & Express · MySQL / SQLite · Python NLP Classifier · Geolocation API
          </span>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
