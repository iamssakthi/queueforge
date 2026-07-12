require('dotenv').config();
const express = require('express');
const cors = require('cors');
const prisma = require('../lib/prisma');

const authRoutes = require('./routes/auth');
const projectRoutes = require('./routes/projects');
const queueRoutes = require('./routes/queues');
const jobRoutes = require('./routes/jobs');
const scheduledJobRoutes = require('./routes/scheduledJobs');
const workerRoutes = require('./routes/workers');
const requireAuth = require('./middleware/requireAuth');

if (!process.env.JWT_SECRET) {
  console.error('FATAL ERROR: JWT_SECRET environment variable is not defined.');
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 3000;

// Allow any localhost origin (handles Vite auto-incrementing ports)
app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (curl, Postman, etc.) or any localhost origin
    if (!origin || /^http:\/\/localhost(:\d+)?$/.test(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
}));

app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/projects', requireAuth, projectRoutes);
app.use('/api/queues', requireAuth, queueRoutes);
app.use('/api', requireAuth, jobRoutes);
app.use('/api', requireAuth, scheduledJobRoutes);
app.use('/api/workers', requireAuth, workerRoutes);

// Health check route
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Connect to database and start server
async function startServer() {
  try {
    console.log('Connecting to database...');
    await prisma.$connect();
    console.log('Database connection established successfully.');

    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Database connection failed:', error);
    process.exit(1);
  }
}

startServer();
