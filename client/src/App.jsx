import React, { useState, useEffect } from 'react';
import './App.css';
import AuthPage from './pages/AuthPage';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';

function App() {
  const [token, setToken] = useState('');

  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState(null);

  const [queues, setQueues] = useState([]);
  const [selectedQueue, setSelectedQueue] = useState(null);

  const [jobs, setJobs] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });

  const [selectedJob, setSelectedJob] = useState(null);

  // Create-form UI state
  const [showNewProject, setShowNewProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [creatingProject, setCreatingProject] = useState(false);

  const [showNewQueue, setShowNewQueue] = useState(false);
  const [newQueueName, setNewQueueName] = useState('');
  const [creatingQueue, setCreatingQueue] = useState(false);

  const [showNewJob, setShowNewJob] = useState(false);
  const [newJobType, setNewJobType] = useState('');
  const [newJobPayload, setNewJobPayload] = useState('{}');
  const [newJobPriority, setNewJobPriority] = useState('');
  const [creatingJob, setCreatingJob] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!token) return;
    fetchProjects();
  }, [token]);

  useEffect(() => {
    if (!token || !selectedProject) return;
    fetchQueues(selectedProject.id);
    setSelectedQueue(null);
    setJobs([]);
    setSelectedJob(null);
  }, [selectedProject]);

  useEffect(() => {
    if (!token || !selectedQueue) return;
    fetchJobs(selectedQueue.id, 1, statusFilter);
    setSelectedJob(null);
  }, [selectedQueue, statusFilter]);

  // Polling loop every 3 seconds for the jobs list
  useEffect(() => {
    if (!token || !selectedQueue) return;
    const interval = setInterval(() => {
      fetchJobs(selectedQueue.id, pagination.page, statusFilter, true);
    }, 3000);
    return () => clearInterval(interval);
  }, [token, selectedQueue, pagination.page, statusFilter]);

  // Polling loop for single job details
  useEffect(() => {
    if (!token || !selectedJob) return;
    const interval = setInterval(() => {
      fetchJobDetails(selectedJob.id, true);
    }, 3000);
    return () => clearInterval(interval);
  }, [token, selectedJob]);

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };

  // If the token has expired or is invalid, drop back to the login screen
  // instead of silently failing on every subsequent request.
  const handleAuthExpiry = (res) => {
    if (res.status === 401) {
      setToken('');
      return true;
    }
    return false;
  };

  // Auth login/register operations are managed inside AuthPage

  const fetchProjects = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/projects`, { headers });
      if (handleAuthExpiry(res)) return;
      const data = await res.json();
      if (res.ok) setProjects(data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchQueues = async (projectId) => {
    try {
      const res = await fetch(`${API_BASE}/api/projects/${projectId}/queues`, { headers });
      if (handleAuthExpiry(res)) return;
      const data = await res.json();
      if (res.ok) setQueues(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    setFormError('');
    setCreatingProject(true);
    try {
      const res = await fetch(`${API_BASE}/api/projects`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ name: newProjectName.trim() })
      });
      if (handleAuthExpiry(res)) return;
      const data = await res.json();
      if (res.ok) {
        setNewProjectName('');
        setShowNewProject(false);
        await fetchProjects();
        setSelectedProject(data);
      } else {
        setFormError(data.error || 'Failed to create project');
      }
    } catch (err) {
      setFormError(err.message);
    } finally {
      setCreatingProject(false);
    }
  };

  const handleCreateQueue = async (e) => {
    e.preventDefault();
    if (!newQueueName.trim() || !selectedProject) return;
    setFormError('');
    setCreatingQueue(true);
    try {
      const res = await fetch(`${API_BASE}/api/projects/${selectedProject.id}/queues`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ name: newQueueName.trim() })
      });
      if (handleAuthExpiry(res)) return;
      const data = await res.json();
      if (res.ok) {
        setNewQueueName('');
        setShowNewQueue(false);
        await fetchQueues(selectedProject.id);
        setSelectedQueue(data);
      } else {
        setFormError(data.error || 'Failed to create queue');
      }
    } catch (err) {
      setFormError(err.message);
    } finally {
      setCreatingQueue(false);
    }
  };

  const handleSubmitNewJob = async (e) => {
    e.preventDefault();
    if (!newJobType.trim() || !selectedQueue) return;

    let parsedPayload;
    try {
      parsedPayload = newJobPayload.trim() ? JSON.parse(newJobPayload) : {};
    } catch (err) {
      setFormError('Payload must be valid JSON');
      return;
    }

    setFormError('');
    setCreatingJob(true);
    try {
      const body = { type: newJobType.trim(), payload: parsedPayload };
      if (newJobPriority !== '') body.priority = parseInt(newJobPriority, 10);

      const res = await fetch(`${API_BASE}/api/queues/${selectedQueue.id}/jobs`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body)
      });
      if (handleAuthExpiry(res)) return;
      const data = await res.json();
      if (res.ok) {
        setNewJobType('');
        setNewJobPayload('{}');
        setNewJobPriority('');
        setShowNewJob(false);
        fetchJobs(selectedQueue.id, pagination.page, statusFilter);
      } else {
        setFormError(data.error || 'Failed to submit job');
      }
    } catch (err) {
      setFormError(err.message);
    } finally {
      setCreatingJob(false);
    }
  };

  const fetchJobs = async (queueId, pageNum = 1, status = '', isSilent = false) => {
    try {
      let url = `${API_BASE}/api/queues/${queueId}/jobs?page=${pageNum}&limit=10`;
      if (status) url += `&status=${status}`;
      const res = await fetch(url, { headers });
      if (handleAuthExpiry(res)) return;
      const data = await res.json();
      if (res.ok) {
        setJobs(data.jobs);
        setPagination(data.pagination);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchJobDetails = async (jobId, isSilent = false) => {
    try {
      const res = await fetch(`${API_BASE}/api/jobs/${jobId}`, { headers });
      if (handleAuthExpiry(res)) return;
      const data = await res.json();
      if (res.ok) {
        setSelectedJob(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleRetryJob = async (jobId) => {
    try {
      const res = await fetch(`${API_BASE}/api/jobs/${jobId}/retry`, {
        method: 'POST',
        headers
      });
      if (res.ok) {
        alert('Job rescheduled successfully!');
        if (selectedQueue) fetchJobs(selectedQueue.id, pagination.page, statusFilter);
        fetchJobDetails(jobId);
      } else {
        const data = await res.json();
        alert('Failed to retry job: ' + data.error);
      }
    } catch (err) {
      alert('Error retrying job: ' + err.message);
    }
  };

  if (!token) {
    return <AuthPage onAuthSuccess={setToken} />;
  }

  return (
    <div className="dashboard-container">
      <header className="dashboard-header">
        <h1>QueueForge Management</h1>
        <button onClick={() => setToken('')} className="btn btn-secondary">Logout</button>
      </header>

      <div className="dashboard-layout">
        {/* Navigation Sidebar */}
        <aside className="sidebar">
          <div className="sidebar-section-header">
            <h3>Projects</h3>
            <button
              className="btn-add"
              onClick={() => { setShowNewProject((v) => !v); setFormError(''); }}
              aria-label="New project"
            >
              +
            </button>
          </div>

          {showNewProject && (
            <form className="inline-create-form" onSubmit={handleCreateProject}>
              <input
                autoFocus
                type="text"
                placeholder="Project name"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                disabled={creatingProject}
              />
              <div className="inline-form-actions">
                <button type="submit" className="btn btn-primary btn-sm" disabled={creatingProject}>
                  {creatingProject ? 'Creating…' : 'Create'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => { setShowNewProject(false); setNewProjectName(''); setFormError(''); }}
                >
                  Cancel
                </button>
              </div>
              {formError && <div className="inline-form-error">{formError}</div>}
            </form>
          )}

          <ul className="project-list">
            {projects.length === 0 && !showNewProject && (
              <li className="empty-hint">No projects yet — click + to create one.</li>
            )}
            {projects.map((proj) => (
              <li
                key={proj.id}
                className={selectedProject?.id === proj.id ? 'active' : ''}
                onClick={() => setSelectedProject(proj)}
              >
                {proj.name}
              </li>
            ))}
          </ul>

          {selectedProject && (
            <>
              <div className="sidebar-section-header">
                <h3>Queues</h3>
                <button
                  className="btn-add"
                  onClick={() => { setShowNewQueue((v) => !v); setFormError(''); }}
                  aria-label="New queue"
                >
                  +
                </button>
              </div>

              {showNewQueue && (
                <form className="inline-create-form" onSubmit={handleCreateQueue}>
                  <input
                    autoFocus
                    type="text"
                    placeholder="Queue name"
                    value={newQueueName}
                    onChange={(e) => setNewQueueName(e.target.value)}
                    disabled={creatingQueue}
                  />
                  <div className="inline-form-actions">
                    <button type="submit" className="btn btn-primary btn-sm" disabled={creatingQueue}>
                      {creatingQueue ? 'Creating…' : 'Create'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => { setShowNewQueue(false); setNewQueueName(''); setFormError(''); }}
                    >
                      Cancel
                    </button>
                  </div>
                  {formError && <div className="inline-form-error">{formError}</div>}
                </form>
              )}

              <ul className="queue-list">
                {queues.length === 0 && !showNewQueue && (
                  <li className="empty-hint">No queues yet — click + to create one.</li>
                )}
                {queues.map((q) => (
                  <li
                    key={q.id}
                    className={selectedQueue?.id === q.id ? 'active' : ''}
                    onClick={() => setSelectedQueue(q)}
                  >
                    {q.name} {q.isPaused ? '(Paused)' : ''}
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>

        {/* Main Panel */}
        <main className="main-content">
          {selectedQueue ? (
            <div className="jobs-section">
              <div className="section-title-row">
                <h2>Jobs for queue: {selectedQueue.name}</h2>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => { setShowNewJob((v) => !v); setFormError(''); }}
                >
                  + Submit Job
                </button>
              </div>

              {showNewJob && (
                <form className="new-job-form" onSubmit={handleSubmitNewJob}>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Job Type</label>
                      <input
                        autoFocus
                        type="text"
                        placeholder="e.g. SEND_EMAIL"
                        value={newJobType}
                        onChange={(e) => setNewJobType(e.target.value)}
                        disabled={creatingJob}
                      />
                    </div>
                    <div className="form-group form-group-narrow">
                      <label>Priority (optional)</label>
                      <input
                        type="number"
                        placeholder="0"
                        value={newJobPriority}
                        onChange={(e) => setNewJobPriority(e.target.value)}
                        disabled={creatingJob}
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Payload (JSON)</label>
                    <textarea
                      rows={4}
                      value={newJobPayload}
                      onChange={(e) => setNewJobPayload(e.target.value)}
                      disabled={creatingJob}
                    />
                  </div>
                  {formError && <div className="inline-form-error">{formError}</div>}
                  <div className="inline-form-actions">
                    <button type="submit" className="btn btn-primary btn-sm" disabled={creatingJob}>
                      {creatingJob ? 'Submitting…' : 'Submit Job'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => { setShowNewJob(false); setFormError(''); }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="filter-bar">
                <label>Filter Status: </label>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="">All</option>
                  <option value="QUEUED">Queued</option>
                  <option value="RUNNING">Running</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="FAILED">Failed</option>
                  <option value="DEAD">Dead</option>
                </select>
              </div>

              <table className="jobs-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Attempts</th>
                    <th>Run At</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {jobs.length === 0 && (
                    <tr>
                      <td colSpan={6} className="empty-hint-row">
                        No jobs in this queue yet — use "+ Submit Job" above to create one.
                      </td>
                    </tr>
                  )}
                  {jobs.map((job) => (
                    <tr key={job.id} onClick={() => fetchJobDetails(job.id)} className="job-row">
                      <td>{job.id}</td>
                      <td>{job.type}</td>
                      <td>
                        <span className={`status-badge status-${job.status.toLowerCase()}`}>
                          {job.status}
                        </span>
                      </td>
                      <td>{job.attempts}/{job.maxAttempts}</td>
                      <td>{new Date(job.runAt).toLocaleString()}</td>
                      <td>
                        {job.status === 'DEAD' && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRetryJob(job.id);
                            }}
                            className="btn btn-retry"
                          >
                            Retry
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="pagination-bar">
                <button
                  disabled={pagination.page <= 1}
                  onClick={() => fetchJobs(selectedQueue.id, pagination.page - 1, statusFilter)}
                  className="btn"
                >
                  Previous
                </button>
                <span>Page {pagination.page} of {pagination.pages}</span>
                <button
                  disabled={pagination.page >= pagination.pages}
                  onClick={() => fetchJobs(selectedQueue.id, pagination.page + 1, statusFilter)}
                  className="btn"
                >
                  Next
                </button>
              </div>
            </div>
          ) : (
            <div className="empty-state">
              Select a project and a queue to view jobs.
            </div>
          )}

          {/* Job Details Sidebar/Overlay */}
          {selectedJob && (
            <section className="job-details-panel">
              <div className="panel-header">
                <h3>Job #{selectedJob.id} Details</h3>
                <button onClick={() => setSelectedJob(null)} className="btn-close">&times;</button>
              </div>
              <div className="panel-body">
                <p><strong>Type:</strong> {selectedJob.type}</p>
                <p><strong>Status:</strong> {selectedJob.status}</p>
                <p><strong>Priority:</strong> {selectedJob.priority}</p>
                <p><strong>Attempts:</strong> {selectedJob.attempts}/{selectedJob.maxAttempts}</p>
                <p><strong>Payload:</strong></p>
                <pre>{JSON.stringify(selectedJob.payload, null, 2)}</pre>

                <h3>Execution Logs</h3>
                {selectedJob.executions && selectedJob.executions.length > 0 ? (
                  <ul className="execution-list">
                    {selectedJob.executions.map((exec) => (
                      <li key={exec.id} className={`exec-item status-${exec.status.toLowerCase()}`}>
                        <div><strong>Attempt:</strong> {exec.attemptNumber} - {exec.status}</div>
                        <div><strong>Started:</strong> {new Date(exec.startedAt).toLocaleTimeString()}</div>
                        {exec.finishedAt && (
                          <div><strong>Finished:</strong> {new Date(exec.finishedAt).toLocaleTimeString()}</div>
                        )}
                        {exec.error && <div className="exec-error"><strong>Error:</strong> {exec.error}</div>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>No executions logged yet.</p>
                )}

                {selectedJob.status === 'DEAD' && (
                  <button onClick={() => handleRetryJob(selectedJob.id)} className="btn btn-primary btn-block">
                    Retry Job
                  </button>
                )}
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
