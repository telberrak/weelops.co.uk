import type { Response } from 'express';
import { csvImportSchema } from '@wheeldesk/shared';
import type { CsvImportField } from '@wheeldesk/shared';
import type { AuthRequest } from '../middleware/auth';
import { importTrades, previewImport } from '../services/csvImportService';

export async function previewCsvImport(req: AuthRequest, res: Response) {
  if (!req.file) {
    res.status(400).json({ error: 'CSV file required' });
    return;
  }

  let columnMapping: Partial<Record<CsvImportField, string>> | undefined;
  if (req.body.columnMapping) {
    try {
      columnMapping = JSON.parse(req.body.columnMapping);
    } catch {
      res.status(400).json({ error: 'Invalid columnMapping JSON' });
      return;
    }
  }

  const body = csvImportSchema.parse({
    accountId: req.body.accountId,
    brokerFormat: req.body.brokerFormat,
    wheelId: req.body.wheelId,
    columnMapping,
  });

  try {
    const preview = await previewImport(
      req.userId!,
      body.accountId,
      req.file.buffer.toString('utf-8'),
      body.brokerFormat,
      body.columnMapping
    );
    res.json(preview);
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Preview failed' });
  }
}

export async function importCsv(req: AuthRequest, res: Response) {
  if (!req.file) {
    res.status(400).json({ error: 'CSV file required' });
    return;
  }

  let columnMapping: Partial<Record<CsvImportField, string>> | undefined;
  if (req.body.columnMapping) {
    try {
      columnMapping = JSON.parse(req.body.columnMapping);
    } catch {
      res.status(400).json({ error: 'Invalid columnMapping JSON' });
      return;
    }
  }

  const body = csvImportSchema.parse({
    accountId: req.body.accountId,
    brokerFormat: req.body.brokerFormat,
    wheelId: req.body.wheelId,
    columnMapping,
  });

  const summary = await importTrades(
    req.userId!,
    body.accountId,
    req.file.buffer.toString('utf-8'),
    body.brokerFormat,
    body.wheelId,
    body.columnMapping
  );
  res.json(summary);
}
