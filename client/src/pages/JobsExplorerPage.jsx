import React, { useState, useEffect } from 'react';
import apiClient from '../lib/apiClient';

function JobsExplorerPage() {
  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState(null);

  const [queues, setQueues] = useState([]);
  const [selectedQueue, setSelectedQueue] = useState(null);

  const [jobs, setJobs] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });

  const [selectedJob, setSelectedJob] = useState(null);

  useEffect(() => {
    fetchProjects();
  }, []);

  useEffect(() => {
    if (!selectedProject) return;
    fetchQueues(selectedProject.id);
    setSelectedQueue(null);
    setJobs([]);
    setSelectedJob(null);
  }, [selectedProject]);

  useEffect(() => {
    if (!selectedQueue) return;
    fetchJobs(selectedQueue.id, 1, statusFilter);
    setSelectedJob(null);
  }, [selectedQueue, statusFilter]);

  // Polling loop every 3 seconds for the jobs list
  useEffect(() => {
    if (!selectedQueue) return;
    const interval = setInterval(() => {
      fetchJobs(selectedQueue.id, pagination.page, statusFilter, true);
    }, 3000);
    return () => clearInterval(interval);
  }, [selectedQueue, pagination.page, statusFilter]);

  // Polling loop for single job details
  useEffect(() => {
    if (!selectedJob) return;
    const interval = setInterval(() => {
      fetchJobDetails(selectedJob.id, true);
    }, 3000);
    return () => clearInterval(interval);
  }, [selectedJob]);

  const fetchProjects = async () => {
    try {
      const res = await apiClient.get('/api/projects');
      setProjects(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchQueues = async (projectId) => {
    try {
      const res = await apiClient.get(`/api/projects/${projectId}/queues`);
      setQueues(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchJobs = async (queueId, pageNum = 1, status = '') => {
    try {
      const params = { page: pageNum, limit: 10 };
      if (status) params.status = status;
      const res = await apiClient.get(`/api/queues/${queueId}/jobs`, { params });
      setJobs(res.data.jobs);
      setPagination(res.data.pagination);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchJobDetails = async (jobId) => {
    try {
      const res = await apiClient.get(`/api/jobs/${jobId}`);
      setSelectedJob(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleRetryJob = async (jobId) => {
    try {
      await apiClient.post(`/api/jobs/${jobId}/retry`);
      alert('Job rescheduled successfully!');
      if (selectedQueue) fetchJobs(selectedQueue.id, pagination.page, statusFilter);
      fetchJobDetails(jobId);
    } catch (err) {
      const message = err.response?.data?.error || err.message;
      alert('Failed to retry job: ' + message);
    }
  };

  return (
    <div className="dashboard-layout">
      {/* Navigation Sidebar */}
      <aside className="sidebar">
        <h3>Projects</h3>
        <ul className="project-list">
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
            <h3>Queues</h3>
            <ul className="queue-list">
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
            <h2>Jobs for queue: {selectedQueue.name}</h2>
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
  );
}

export default JobsExplorerPage;
