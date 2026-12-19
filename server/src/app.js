import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';

import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';
import { generalLimiter } from './middlewares/rateLimit.middleware.js';
import apiRouter from './routes/index.js';
import { AppError } from './utils/AppError.js';

const app = express();

// Behind a reverse proxy (production), req.ip / rate-limit keys must use the
// proxy's forwarded headers. '1' trusts exactly one hop — never `true`.
if (env.IS_PRODUCTION) app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(helmet());

// Credentialed CORS: exact-origin allowlist only (cookies + SameSite=Strict
// require a specific origin, wildcard would be rejected by browsers anyway).
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.CLIENT_ORIGINS.includes(origin)) {
        return callback(null, true);
      }
      return callback(AppError.forbidden('CORS: origin not allowed'));
    },
    credentials: true,
  }),
);

app.use(cookieParser());
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));

if (env.IS_DEVELOPMENT) app.use(morgan('dev'));

app.use('/api/v1', generalLimiter, apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
