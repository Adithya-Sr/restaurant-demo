import express, { type Express } from 'express';
import { loadUser } from './auth.js';
import type { Config } from './config.js';
import type { Db } from './db.js';
import { errorHandler, unknownRoute } from './errors.js';
import { authRoutes } from './routes/auth.js';
import { customerRoutes } from './routes/customer.js';
import { ownerRoutes } from './routes/owner.js';
import { restaurantRoutes } from './routes/restaurants.js';

export function createApp(db: Db, config: Config): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '50kb' }));
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.all('/api/{*path}', (req, res, next) => {
    if (req.headers.origin) {
      res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });
  app.use('/api', loadUser(db, config));
  app.use('/api/auth', authRoutes(db, config));
  app.use('/api/owner', ownerRoutes(db, config));
  app.use('/api', restaurantRoutes(db));
  app.use('/api', customerRoutes(db, config));
  app.use(unknownRoute);
  app.use(errorHandler);
  return app;
}
