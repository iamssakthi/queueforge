import React, { useState, useEffect, useCallback } from 'react';
import apiClient from '../lib/apiClient';

function timeAgo(dateStr) {
  if (!dateStr) return 'never';
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (seconds < 5) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
}

function WorkerStatusBadge({ status }) {
  return (
    <span className={`status-badge worker-status-${status.toLowerCase()}`}>
      {status}
    </span>
  );
}

function WorkersPage() {
  const [workers, setWorkers] = useState([]);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchWorkers = useCallback(async () => {
    try {
      const [workersRes, statsRes] = await Promise.all([
        apiClient.get('/api/workers'),
        apiClient.get('/api/workers/stats')
      ]);
      setWorkers(workersRes.data);
      setStats(statsRes.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWorkers();
    const interval = setInterval(fetchWorkers, 5000);
    return () => clearInterval(interval);
  }, [fetchWorkers]);

  if (loading) {
    return <div className="empty-state">Loading workers...</div>;
  }

  return (
    <div className="workers-section">
      <h2>Workers</h2>

      {error && <div className="error-message">{error}</div>}

      {stats && (
        <div className="stat-cards">
          <div className="stat-card">
            <span className="stat-card-label">Total Workers</span>
            <span className="stat-card-value">{stats.total}</span>
          </div>
          <div className="stat-card">
            <span className="stat-card-label">Alive</span>
            <span className="stat-card-value stat-value-alive">{stats.alive}</span>
          </div>
          <div className="stat-card">
            <span className="stat-card-label">Stale</span>
            <span className="stat-card-value stat-value-stale">{stats.stale}</span>
          </div>
          <div className="stat-card">
            <span className="stat-card-label">Dead</span>
            <span className="stat-card-value stat-value-dead">{stats.dead}</span>
          </div>
          <div className="stat-card">
            <span className="stat-card-label">Running Jobs</span>
            <span className="stat-card-value">{stats.runningJobs}</span>
          </div>
        </div>
      )}

      {workers.length === 0 ? (
        <div className="empty-state">
          No workers have registered yet. Start one with <code>npm run worker</code>.
        </div>
      ) : (
        <table className="jobs-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Hostname</th>
              <th>Status</th>
              <th>Active Jobs</th>
              <th>Completed Jobs</th>
              <th>Last Heartbeat</th>
              <th>Registered</th>
            </tr>
          </thead>
          <tbody>
            {workers.map((worker) => (
              <tr key={worker.id}>
                <td>{worker.id}</td>
                <td>{worker.hostname || 'unknown'}</td>
                <td><WorkerStatusBadge status={worker.effectiveStatus} /></td>
                <td>{worker.activeJobs}</td>
                <td>{worker.completedJobs}</td>
                <td>{timeAgo(worker.lastHeartbeatAt)}</td>
                <td>{new Date(worker.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default WorkersPage;
