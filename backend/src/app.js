import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import apiRouter from './routes/index.js';
import { config } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || config.corsOrigin.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} is not allowed by CORS.`));
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 86400,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false }));

  if (!config.isProduction) {
    app.use(morgan('dev'));
  }

  app.get('/', (req, res) => {
    res.json({
      success: true,
      data: {
        name: 'BusGo API',
        version: '1.0.0',
        docs: '/api',
      },
    });
  });

  app.get('/api', (req, res) => {
    res.json({
      success: true,
      data: {
        auth: ['POST /api/auth/login', 'POST /api/auth/demo-login', 'GET /api/auth/me'],
        catalog: [
          'GET /api/buses',
          'GET /api/routes',
          'GET /api/schedules',
          'GET /api/schedules/:id/seats',
        ],
        bookings: [
          'GET /api/bookings',
          'POST /api/bookings',
          'GET /api/bookings/:idOrPnr',
          'POST /api/bookings/:idOrPnr/cancel',
        ],
        operations: [
          'GET /api/payments',
          'GET /api/refunds',
          'GET /api/waiting-list',
          'POST /api/waiting-list/:id/promote',
          'GET /api/admin/stats',
          'GET /api/admin/reports',
        ],
        bootstrap: 'GET /api/bootstrap',
        health: 'GET /api/health',
      },
    });
  });

  app.use('/api', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
