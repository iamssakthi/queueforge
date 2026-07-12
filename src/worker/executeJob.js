/**
 * Simulated executor for background jobs.
 * In a real production system, this function would look up a registered handler
 * mapping for the given job.type (e.g. handlers[job.type](job.payload)) and execute it.
 *
 * For demo and testing purposes, we simulate execution with a short delay and
 * random outcome (~80% success rate).
 *
 * @param {object} job - The job record to execute.
 * @returns {Promise<{success: boolean, error?: string}>}
 */
async function executeJob(job) {
  // Simulate processing time
  await new Promise(resolve => setTimeout(resolve, 500));

  console.log(`Executing job ID: ${job.id} (Type: ${job.type})`);

  const isSuccess = Math.random() < 0.8;

  if (isSuccess) {
    return { success: true };
  } else {
    return { success: false, error: 'Simulated execution error: Random failure triggered' };
  }
}

module.exports = executeJob;
