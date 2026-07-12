import React from 'react';
import { NavLink } from 'react-router-dom';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', ready: false },
  { to: '/jobs', label: 'Job Explorer', ready: true },
  { to: '/queues', label: 'Queues', ready: false },
  { to: '/workers', label: 'Workers', ready: true },
  { to: '/scheduled-jobs', label: 'Scheduled Jobs', ready: false },
  { to: '/dead-letter-queue', label: 'Dead Letter Queue', ready: false },
  { to: '/batch-jobs', label: 'Batch Jobs', ready: false },
  { to: '/analytics', label: 'Analytics', ready: false },
  { to: '/settings', label: 'Settings', ready: false },
  { to: '/health', label: 'Health Monitoring', ready: false }
];

function Sidebar() {
  return (
    <aside className="app-sidebar">
      <div className="app-sidebar-brand">QueueForge</div>
      <nav className="app-nav">
        <ul>
          {NAV_ITEMS.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                className={({ isActive }) => `app-nav-link${isActive ? ' active' : ''}`}
              >
                <span>{item.label}</span>
                {!item.ready && <span className="nav-badge-soon">soon</span>}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}

export default Sidebar;
