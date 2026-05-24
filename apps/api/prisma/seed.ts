import { PrismaClient, TradeType, CloseReason, WheelStatus } from '@prisma/client';
import bcrypt from 'bcrypt';
import { Decimal } from '@prisma/client/runtime/library';

const prisma = new PrismaClient();

const d = (n: number) => new Decimal(n);
const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};

async function main() {
  await prisma.trade.deleteMany();
  await prisma.wheel.deleteMany();
  await prisma.alert.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.account.deleteMany();
  await prisma.underlying.deleteMany();
  await prisma.user.deleteMany();

  const hash = await bcrypt.hash('password123', 12);

  const users = await Promise.all([
    prisma.user.create({
      data: {
        email: 'demo@wheeldesk.app',
        passwordHash: hash,
        name: 'Demo Trader',
        settings: {
          targetDelta: 0.3,
          preferredDteMin: 30,
          preferredDteMax: 45,
          monthlyIncomeTarget: 2000,
        },
      },
    }),
    prisma.user.create({
      data: { email: 'alice@wheeldesk.app', passwordHash: hash, name: 'Alice' },
    }),
    prisma.user.create({
      data: { email: 'bob@wheeldesk.app', passwordHash: hash, name: 'Bob' },
    }),
  ]);

  const tickers = [
    { ticker: 'AAPL', companyName: 'Apple Inc.', sector: 'Technology' },
    { ticker: 'AMD', companyName: 'Advanced Micro Devices', sector: 'Technology' },
    { ticker: 'TSLA', companyName: 'Tesla Inc.', sector: 'Consumer Cyclical' },
    { ticker: 'NVDA', companyName: 'NVIDIA Corporation', sector: 'Technology' },
    { ticker: 'PLTR', companyName: 'Palantir Technologies', sector: 'Technology' },
  ];

  const underlyings = await Promise.all(
    tickers.map((t) => prisma.underlying.create({ data: t }))
  );

  const account = await prisma.account.create({
    data: {
      userId: users[0]!.id,
      name: 'Primary Tastytrade',
      brokerName: 'Tastytrade',
      accountType: 'INDIVIDUAL',
    },
  });

  const paperAccount = await prisma.account.create({
    data: {
      userId: users[0]!.id,
      name: 'Paper Trading',
      brokerName: 'Paper',
      accountType: 'PAPER',
    },
  });

  async function seedWheel(
    underlyingIdx: number,
    status: WheelStatus,
    trades: {
      tradeType: TradeType;
      premium: number;
      strike?: number;
      contracts?: number;
      daysBack: number;
      dteAtOpen?: number;
      closeReason?: CloseReason;
      daysToClose?: number;
    }[]
  ) {
    const u = underlyings[underlyingIdx]!;
    const startDate = daysAgo(trades[0]!.daysBack + 30);
    const wheel = await prisma.wheel.create({
      data: {
        accountId: account.id,
        underlyingId: u.id,
        status,
        startDate,
        endDate: status === 'COMPLETED' ? daysAgo(5) : null,
        sharesAssigned: trades.some((t) => t.tradeType === 'BUY_STOCK') ? 100 : 0,
      },
    });

    let totalPremium = 0;
    let prevTradeId: string | null = null;

    for (const spec of trades) {
      const openDate = daysAgo(spec.daysBack);
      const expiry = spec.dteAtOpen
        ? new Date(openDate.getTime() + spec.dteAtOpen * 86400000)
        : null;
      const closeDate = spec.daysToClose != null
        ? daysAgo(spec.daysBack - spec.daysToClose)
        : spec.closeReason
          ? daysAgo(spec.daysBack - 7)
          : null;

      const trade = await prisma.trade.create({
        data: {
          wheelId: wheel.id,
          accountId: account.id,
          tradeType: spec.tradeType,
          ticker: u.ticker,
          optionType: spec.tradeType.includes('PUT')
            ? 'PUT'
            : spec.tradeType.includes('CALL')
              ? 'CALL'
              : null,
          strike: spec.strike ? d(spec.strike) : null,
          expiry,
          dte: spec.dteAtOpen,
          premium: d(spec.premium),
          contracts: spec.contracts ?? 1,
          openDate,
          closeDate,
          closeReason: spec.closeReason ?? null,
          rollToTradeId: undefined,
          ivAtOpen: d(0.35),
          deltaAtOpen: d(-0.3),
          brokerTradeId: `${u.ticker}-${spec.tradeType}-${spec.daysBack}-${Math.random()}`,
        },
      });

      if (prevTradeId && spec.closeReason === 'ROLLED') {
        await prisma.trade.update({
          where: { id: prevTradeId },
          data: { rollToTradeId: trade.id, closeReason: 'ROLLED' },
        });
      }

      totalPremium += spec.premium * (spec.contracts ?? 1) * 100;
      prevTradeId = trade.id;
    }

    await prisma.wheel.update({
      where: { id: wheel.id },
      data: { totalPremiumCollected: d(totalPremium) },
    });
  }

  // AAPL - completed wheel
  await seedWheel(0, 'COMPLETED', [
    { tradeType: 'SELL_PUT', premium: 2.15, strike: 170, daysBack: 150, dteAtOpen: 35, closeReason: 'EXPIRED', daysToClose: 28 },
    { tradeType: 'SELL_PUT', premium: 1.85, strike: 165, daysBack: 120, dteAtOpen: 32, closeReason: 'ASSIGNED', daysToClose: 30 },
    { tradeType: 'BUY_STOCK', premium: -165, strike: 165, contracts: 1, daysBack: 90 },
    { tradeType: 'SELL_CALL', premium: 1.45, strike: 175, daysBack: 85, dteAtOpen: 28, closeReason: 'EXPIRED', daysToClose: 28 },
    { tradeType: 'SELL_CALL', premium: 1.2, strike: 180, daysBack: 55, dteAtOpen: 30, closeReason: 'CALLED_AWAY', daysToClose: 25 },
    { tradeType: 'SELL_STOCK', premium: 180, strike: 180, daysBack: 30, closeReason: 'CALLED_AWAY' },
  ]);

  // AMD - active CC phase
  await seedWheel(1, 'ACTIVE', [
    { tradeType: 'SELL_PUT', premium: 1.5, strike: 140, daysBack: 100, dteAtOpen: 35, closeReason: 'ASSIGNED', daysToClose: 32 },
    { tradeType: 'BUY_STOCK', premium: -140, strike: 140, daysBack: 68 },
    { tradeType: 'SELL_CALL', premium: 0.95, strike: 155, daysBack: 60, dteAtOpen: 35 },
  ]);

  // TSLA - active CSP
  await seedWheel(2, 'ACTIVE', [
    { tradeType: 'SELL_PUT', premium: 4.2, strike: 220, daysBack: 14, dteAtOpen: 21 },
  ]);

  // NVDA - rolled put
  await seedWheel(3, 'ACTIVE', [
    { tradeType: 'SELL_PUT', premium: 3.1, strike: 120, daysBack: 45, dteAtOpen: 30, closeReason: 'ROLLED', daysToClose: 14 },
    { tradeType: 'SELL_PUT', premium: 2.4, strike: 115, daysBack: 30, dteAtOpen: 35 },
  ]);

  // PLTR - multiple puts expired worthless
  await seedWheel(4, 'ACTIVE', [
    { tradeType: 'SELL_PUT', premium: 0.55, strike: 22, daysBack: 90, dteAtOpen: 30, closeReason: 'EXPIRED', daysToClose: 30 },
    { tradeType: 'SELL_PUT', premium: 0.48, strike: 24, daysBack: 55, dteAtOpen: 28, closeReason: 'EXPIRED', daysToClose: 28 },
    { tradeType: 'SELL_PUT', premium: 0.62, strike: 25, daysBack: 20, dteAtOpen: 32 },
  ]);

  // More wheels for volume
  for (let i = 0; i < 15; i++) {
    const uIdx = i % 5;
    const u = underlyings[uIdx]!;
    const wheel = await prisma.wheel.create({
      data: {
        accountId: i % 3 === 0 ? paperAccount.id : account.id,
        underlyingId: u.id,
        status: i % 4 === 0 ? 'COMPLETED' : 'ACTIVE',
        startDate: daysAgo(60 + i * 5),
        totalPremiumCollected: d(150 + i * 25),
      },
    });

    const tradeCount = 3 + (i % 5);
    for (let j = 0; j < tradeCount; j++) {
      await prisma.trade.create({
        data: {
          wheelId: wheel.id,
          accountId: wheel.accountId,
          tradeType: j % 2 === 0 ? 'SELL_PUT' : 'SELL_CALL',
          ticker: u.ticker,
          optionType: j % 2 === 0 ? 'PUT' : 'CALL',
          strike: d(100 + uIdx * 20 + j * 5),
          expiry: daysAgo(-21),
          dte: 21,
          premium: d(0.5 + j * 0.3),
          contracts: 1,
          openDate: daysAgo(40 - j * 10),
          closeDate: j < tradeCount - 1 ? daysAgo(30 - j * 10) : null,
          closeReason: j < tradeCount - 1 ? 'EXPIRED' : null,
          brokerTradeId: `seed-${wheel.id}-${j}`,
        },
      });
    }
  }

  await prisma.alert.createMany({
    data: [
      {
        userId: users[0]!.id,
        ticker: 'TSLA',
        alertType: 'DTE_THRESHOLD',
        threshold: d(7),
        isActive: true,
      },
      {
        userId: users[0]!.id,
        ticker: 'NVDA',
        alertType: 'PRICE_BELOW',
        threshold: d(110),
        isActive: true,
      },
    ],
  });

  console.log('Seed complete: demo@wheeldesk.app / password123');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
