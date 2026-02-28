import dotenv from 'dotenv';

// Load environment variables FIRST before any other imports
dotenv.config({ path: '.env.local' });

import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { connectDB } from './express/db/mongo';
import { conversationsRouter } from './express/routes/conversations';
import { usersRouter } from './express/routes/users';
import { clerkAuth } from './express/middleware/clerkAuth';
import { errorHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';

const app: Express = express();
const PORT = process.env.PORT || 5000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Security Middleware
app.use(helmet());
app.use(compression());
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || [
      'http://localhost:3000',
      'http://localhost:3001',
    ],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);

// Rate Limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Too many requests from this IP, please try again later.',
});
app.use('/api/', limiter);

// Body Parser Middleware
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Request Logger
app.use(requestLogger);

// Health Check (No auth required)
app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Initialize and start server
async function startServer() {
  try {
    // Connect to MongoDB
    await connectDB();

    // Setup API Routes (Clerk auth applied to all /api/v1 routes)
    app.use('/api/v1', clerkAuth);
    app.use('/api/v1/users', usersRouter);
    app.use('/api/v1/conversations', conversationsRouter);

    // 404 Handler
    app.use((req: Request, res: Response) => {
      res.status(404).json({
        success: false,
        message: 'Route not found',
        path: req.path,
      });
    });

    // Error Handler (Must be last)
    app.use(errorHandler);

    // Start listening
    app.listen(PORT, () => {
      console.log(
        `[Express] Server running on port ${PORT} in ${NODE_ENV} mode`,
      );
    });
  } catch (error) {
    console.error('[Express] Failed to start server:', error);
    process.exit(1);
  }
}

startServer();

export default app;
