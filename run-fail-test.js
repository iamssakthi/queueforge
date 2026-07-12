const assert = require('assert');

async function run() {
  console.log('Registering/logging in...');
  let token;
  const regRes = await fetch('http://localhost:3000/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'fail_test@test.com', password: 'password123' })
  });

  if (regRes.status === 201) {
    token = (await regRes.json()).token;
  } else {
    const loginRes = await fetch('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'fail_test@test.com', password: 'password123' })
    });
    token = (await loginRes.json()).token;
  }

  const pRes = await fetch('http://localhost:3000/api/projects', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ name: 'Fail Test Project' })
  });
  const project = await pRes.json();

  const qRes = await fetch(`http://localhost:3000/api/projects/${project.id}/queues`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      name: 'Fail Test Queue',
      priorityDefault: 5,
      concurrencyLimit: 2,
      retryPolicy: { strategy: 'exponential', baseSeconds: 2 }
    })
  });
  const queue = await qRes.json();

  const submitRes = await fetch(`http://localhost:3000/api/queues/${queue.id}/jobs`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      type: 'retry-test-job',
      payload: { test: true }
    })
  });
  const job = await submitRes.json();
  console.log('Submitted job ID:', job.id);
}

run().catch(err => {
  console.error('Test run failed:', err);
  process.exit(1);
});
