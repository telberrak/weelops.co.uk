import 'dotenv/config';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { router } from './routes';
import { errorHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';
import { healthCheck } from './routes/health';
import { startAlertScheduler } from './services/alertEvaluationService';
import { startMarkToMarketScheduler } from './services/markToMarketScheduler';
import { startIbkrKeepalive } from './services/ibkrKeepaliveService';
import { logger } from './lib/logger';
import * as billing from './controllers/billingController';

const app = express();
const port = Number(process.env.PORT) || 3001;

app.use(
  cors({
    origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
    credentials: true,
  })
);

app.post(
  '/api/v1/billing/webhook',
  express.raw({ type: 'application/json' }),
  billing.handleWebhook
);

app.use(express.json());
app.use(cookieParser());
app.use(requestLogger);

app.get('/health', healthCheck);
app.use('/api/v1', router);
app.use(errorHandler);

app.listen(port, () => {
  logger.info('WheelDesk API started', { port });
  startAlertScheduler();
  startIbkrKeepalive();
  startMarkToMarketScheduler();
});
