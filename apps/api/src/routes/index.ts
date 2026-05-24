import { Router } from 'express';

import rateLimit from 'express-rate-limit';

import multer from 'multer';

import { authenticate } from '../middleware/auth';

import * as auth from '../controllers/authController';

import * as accounts from '../controllers/accountController';

import * as wheels from '../controllers/wheelController';

import * as trades from '../controllers/tradeController';

import * as analytics from '../controllers/analyticsController';

import * as alerts from '../controllers/alertController';

import * as market from '../controllers/marketController';

import * as tools from '../controllers/toolsController';

import * as tradeImport from '../controllers/tradeImportController';

import * as underlyings from '../controllers/underlyingController';

import * as billing from '../controllers/billingController';

import * as exportCtrl from '../controllers/exportController';

import * as playbook from '../controllers/playbookController';

import * as sync from '../controllers/syncController';

import * as broker from '../controllers/brokerController';



const upload = multer({ storage: multer.memoryStorage() });

const authLimiter = rateLimit({

  windowMs: 15 * 60 * 1000,

  max: 20,

  message: { error: 'Too many attempts, try again later' },

});



export const router = Router();



router.post('/auth/register', authLimiter, auth.register);

router.post('/auth/login', authLimiter, auth.login);

router.post('/auth/refresh', auth.refresh);

router.post('/auth/logout', auth.logout);

router.get('/brokers/:broker/oauth/callback', broker.oauthCallback);

router.use(authenticate);



router.get('/auth/me', auth.getProfile);

router.patch('/auth/profile', auth.updateProfile);

router.post('/auth/change-password', auth.changePassword);

router.post('/auth/totp/setup', auth.setupTotp);

router.post('/auth/totp/enable', auth.enableTotp);

router.post('/auth/totp/disable', auth.disableTotp);



router.get('/billing/subscription', billing.getSubscription);

router.post('/billing/checkout', billing.checkout);

router.post('/billing/portal', billing.portal);

router.post('/billing/dev-upgrade', billing.devUpgrade);



router.get('/accounts', accounts.listAccounts);

router.post('/accounts', accounts.createAccount);

router.get('/accounts/:id', accounts.getAccount);

router.put('/accounts/:id', accounts.updateAccount);

router.delete('/accounts/:id', accounts.deleteAccount);



router.get('/wheels', wheels.listWheels);

router.get('/wheels/dashboard', wheels.getDashboardWheels);

router.get('/wheels/:id', wheels.getWheel);

router.get('/wheels/:id/summary', wheels.getWheelSummary);

router.post('/wheels', wheels.createWheel);

router.put('/wheels/:id', wheels.updateWheel);

router.delete('/wheels/:id', wheels.deleteWheel);



router.get('/trades/open-positions', trades.listOpenPositions);

router.get('/trades', trades.listTrades);

router.get('/trades/:id', trades.getTrade);

router.post('/trades', trades.createTrade);

router.put('/trades/:id', trades.updateTrade);

router.delete('/trades/:id', trades.deleteTrade);

router.post('/trades/import/preview', upload.single('file'), tradeImport.previewCsvImport);

router.post('/trades/import', upload.single('file'), tradeImport.importCsv);



router.get('/exports/trades.csv', exportCtrl.exportTradesCsv);

router.get('/exports/monthly-income.csv', exportCtrl.exportMonthlyIncomeCsv);



router.get('/sync/ibkr/preview', sync.previewSync);

router.post('/sync/ibkr/apply', sync.applySync);

router.get('/brokers/connections', broker.listConnections);

router.post('/brokers/:broker/connect', broker.startOAuth);

router.post('/brokers/:broker/connect/demo', broker.connectDemo);

router.delete('/brokers/:broker', broker.disconnectBroker);



router.get('/analytics/portfolio', analytics.getPortfolio);

router.get('/analytics/ticker/:ticker', analytics.getTickerAnalytics);

router.get('/analytics/monthly', analytics.getMonthly);

router.get('/analytics/heatmap', analytics.getHeatmap);

router.get('/analytics/capital', analytics.getCapitalUtilization);

router.get('/analytics/risk', analytics.getPortfolioRisk);

router.get('/analytics/scorecards', analytics.getScorecards);

router.get('/analytics/allocator', analytics.getCapitalAllocator);

router.get('/analytics/expirations', analytics.getExpirations);



router.post('/alerts/evaluate', alerts.evaluateAlerts);

router.get('/alerts', alerts.listAlerts);

router.post('/alerts', alerts.createAlert);

router.post('/alerts/:id/reset', alerts.resetAlert);

router.put('/alerts/:id', alerts.updateAlert);

router.delete('/alerts/:id', alerts.deleteAlert);



router.get('/underlyings/calendar', underlyings.earningsCalendar);

router.post('/underlyings/refresh-earnings', underlyings.refreshEarnings);

router.patch('/underlyings/:ticker', underlyings.updateUnderlying);

router.get('/playbooks', playbook.listPlaybooks);

router.post('/playbooks', playbook.createPlaybook);

router.put('/playbooks/:id', playbook.updatePlaybook);

router.delete('/playbooks/:id', playbook.deletePlaybook);



router.get('/market/broker', market.getBrokerStatus);

router.get('/market/quote/:ticker', market.getQuote);

router.get('/market/options/:ticker', market.getOptions);

router.get('/market/iv-rank/:ticker', market.getIvRank);

router.get('/market/screener', market.screener);

router.get('/market/cc-screener', market.ccScreener);



router.post('/tools/roll-analyzer', tools.rollAnalyzer);

router.post('/tools/roll', tools.rollWizard);

