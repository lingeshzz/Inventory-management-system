import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { errorHandler } from './middlewares/errorHandler';
import apiRouter from './routes';

const app = express();

// Security Middlewares
app.use(helmet({
  crossOriginResourcePolicy: false // Allows serving uploaded images to frontend
}));
app.use(cors({
  origin: '*', // Allow all origins for local testing, can be locked down later
  credentials: true
}));

// Request Logger
app.use(morgan('dev'));

// JSON & URL parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Ensure uploads folder exists
const uploadsDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
// Static upload folder serving
app.use('/uploads', express.static(uploadsDir));

// API Rate Limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // Limit each IP to 1000 requests per window
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again after 15 minutes.'
  }
});
app.use('/api/', limiter);

// Core API Routing
app.use('/api', apiRouter);

// Basic check route
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString()
  });
});

// Centralized error handler middleware
app.use(errorHandler);

export default app;
