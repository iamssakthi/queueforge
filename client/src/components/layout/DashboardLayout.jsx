import React from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import { useAuth } from '../../context/AuthContext';

function DashboardLayout() {
  const { logout } = useAuth();

  return (
    <div className="app-shell">
      <Sidebar />
      <div className="app-shell-main">
        <header className="app-topbar">
          <h1>QueueForge Management</h1>
          <button onClick={logout} className="btn btn-secondary">Logout</button>
        </header>
        <div className="app-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}

export default DashboardLayout;
