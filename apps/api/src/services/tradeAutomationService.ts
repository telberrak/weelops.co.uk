import type { Prisma, Trade } from '@prisma/client';

/** Side effects when trades are recorded: assignment linking, called away, wheel reopen. */
export async function applyTradeAutomation(
  created: Trade,
  tx: Prisma.TransactionClient
): Promise<void> {
  const wheel = await tx.wheel.findUnique({ where: { id: created.wheelId } });
  if (!wheel) return;

  if (created.tradeType === 'SELL_PUT' && wheel.status === 'COMPLETED') {
    await tx.wheel.update({
      where: { id: wheel.id },
      data: { status: 'ACTIVE', endDate: null },
    });
  }

  if (created.tradeType === 'BUY_STOCK') {
    const openPut = await tx.trade.findFirst({
      where: {
        wheelId: created.wheelId,
        tradeType: 'SELL_PUT',
        closeDate: null,
      },
      orderBy: { openDate: 'desc' },
    });
    if (openPut) {
      await tx.trade.update({
        where: { id: openPut.id },
        data: {
          closeDate: created.openDate,
          closeReason: 'ASSIGNED',
        },
      });
    }
  }

  if (created.tradeType === 'SELL_STOCK') {
    if (!created.closeReason) {
      await tx.trade.update({
        where: { id: created.id },
        data: {
          closeReason: 'CALLED_AWAY',
          closeDate: created.closeDate ?? created.openDate,
        },
      });
    }

    const openCall = await tx.trade.findFirst({
      where: {
        wheelId: created.wheelId,
        tradeType: 'SELL_CALL',
        closeDate: null,
      },
      orderBy: { openDate: 'desc' },
    });
    if (openCall) {
      await tx.trade.update({
        where: { id: openCall.id },
        data: {
          closeDate: created.openDate,
          closeReason: 'CALLED_AWAY',
        },
      });
    }
  }
}
