import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  CSV_IMPORT_FIELDS,
  type CsvImportField,
} from '@wheeldesk/shared';
import { accountsApi, tradesApi } from '@/services/api';
import { PageHeader } from '@/components/layout/AppLayout';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Label, Select } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { VirtualTable } from '@/components/ui/VirtualTable';
import { formatDate } from '@/lib/utils';

const steps = ['Upload', 'Map columns', 'Review & import'];
const FIELD_LABELS: Record<CsvImportField, string> = {
  date: 'Date',
  ticker: 'Ticker / Symbol',
  description: 'Description',
  action: 'Action / Side',
  quantity: 'Quantity',
  amount: 'Amount / Premium',
  strike: 'Strike (optional)',
  brokerTradeId: 'Broker trade ID (optional)',
};

interface PreviewData {
  headers: string[];
  suggestedMapping: Partial<Record<CsvImportField, string>>;
  preview: Array<{
    rowIndex: number;
    ticker: string;
    tradeType: string;
    premium: number;
    contracts: number;
    openDate: string;
    valid: boolean;
    duplicate?: boolean;
    issues: string[];
  }>;
  totalRows: number;
}

export default function TradeImportPage() {
  const [step, setStep] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [brokerFormat, setBrokerFormat] = useState('TASTYTRADE');
  const [accountId, setAccountId] = useState('');
  const [mapping, setMapping] = useState<Partial<Record<CsvImportField, string>>>({});
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    imported: number;
    skipped: number;
    errors: { row: number; message: string }[];
  } | null>(null);

  const accounts = useQuery({
    queryKey: ['accounts'],
    queryFn: () => accountsApi.list().then((r) => r.data),
  });

  const loadPreview = async () => {
    if (!file || !accountId) return;
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('accountId', accountId);
      fd.append('brokerFormat', brokerFormat);
      if (Object.keys(mapping).length > 0) {
        fd.append('columnMapping', JSON.stringify(mapping));
      }
      const { data } = await tradesApi.previewImport(fd);
      setPreview(data);
      setMapping(data.suggestedMapping ?? {});
      setStep(1);
    } catch {
      toast.error('Failed to parse CSV');
    } finally {
      setLoading(false);
    }
  };

  const refreshPreview = async () => {
    if (!file || !accountId) return;
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('accountId', accountId);
      fd.append('brokerFormat', brokerFormat === 'CUSTOM' ? 'CUSTOM' : brokerFormat);
      fd.append('columnMapping', JSON.stringify(mapping));
      const { data } = await tradesApi.previewImport(fd);
      setPreview(data);
      setStep(2);
    } catch {
      toast.error('Preview failed');
    } finally {
      setLoading(false);
    }
  };

  const importCsv = async () => {
    if (!file || !accountId) return;
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('accountId', accountId);
      fd.append('brokerFormat', brokerFormat === 'CUSTOM' ? 'CUSTOM' : brokerFormat);
      fd.append('columnMapping', JSON.stringify(mapping));
      const { data } = await tradesApi.import(fd);
      setResult(data);
      toast.success(`Imported ${data.imported} trades`);
    } catch {
      toast.error('Import failed');
    } finally {
      setLoading(false);
    }
  };

  const headers = preview?.headers ?? [];

  return (
    <div>
      <PageHeader title="Import Trades" description="CSV import wizard with column mapping" />
      <div className="mb-6 flex gap-2">
        {steps.map((s, i) => (
          <span
            key={s}
            className={`rounded-full px-3 py-1 text-sm ${i <= step ? 'bg-primary/20 text-primary' : 'bg-border text-muted'}`}
          >
            {i + 1}. {s}
          </span>
        ))}
      </div>

      {step === 0 && (
        <Card>
          <Label>Broker format</Label>
          <Select
            value={brokerFormat}
            onChange={(e) => setBrokerFormat(e.target.value)}
            className="mb-4 mt-1"
          >
            <option value="TASTYTRADE">Tastytrade</option>
            <option value="SCHWAB">TD Ameritrade / Schwab</option>
            <option value="IBKR">Interactive Brokers</option>
            <option value="WEBULL">Webull</option>
            <option value="CUSTOM">Custom (map columns manually)</option>
          </Select>
          <Label>Account</Label>
          <Select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="mb-4 mt-1">
            <option value="">Select account</option>
            {(accounts.data ?? []).map((a: { id: string; name: string }) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </Select>
          <input
            type="file"
            accept=".csv"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="mb-4 block w-full text-sm"
          />
          <Button onClick={loadPreview} disabled={!file || !accountId || loading}>
            {loading ? 'Parsing…' : 'Next'}
          </Button>
        </Card>
      )}

      {step === 1 && preview && (
        <Card>
          <p className="mb-4 text-sm text-muted">
            Map CSV columns to WheelDesk fields. File: <span className="font-mono">{file?.name}</span> ({preview.totalRows} rows)
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {CSV_IMPORT_FIELDS.map((field) => (
              <div key={field}>
                <Label>{FIELD_LABELS[field]}</Label>
                <Select
                  value={mapping[field] ?? ''}
                  onChange={(e) =>
                    setMapping((m) => ({ ...m, [field]: e.target.value || undefined }))
                  }
                  className="mt-1"
                >
                  <option value="">— Not mapped —</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </Select>
              </div>
            ))}
          </div>
          <div className="mt-6 flex gap-2">
            <Button variant="outline" onClick={() => setStep(0)}>Back</Button>
            <Button onClick={refreshPreview} disabled={loading}>
              {loading ? 'Loading…' : 'Review import'}
            </Button>
          </div>
        </Card>
      )}

      {step === 2 && preview && !result && (
        <Card>
          <p className="mb-4 text-sm text-muted">
            Showing first {preview.preview.length} of {preview.totalRows} parsed rows
          </p>
          <VirtualTable
            data={preview.preview}
            getRowKey={(row) => String(row.rowIndex)}
            maxHeight={400}
            columns={[
              { key: 'row', header: 'Row', className: 'w-[8%]', cell: (row) => row.rowIndex },
              { key: 'ticker', header: 'Ticker', className: 'w-[14%] font-medium', cell: (row) => row.ticker },
              { key: 'type', header: 'Type', className: 'w-[16%]', cell: (row) => row.tradeType },
              { key: 'premium', header: 'Premium', className: 'w-[12%] font-mono', cell: (row) => row.premium.toFixed(2) },
              { key: 'qty', header: 'Qty', className: 'w-[8%]', cell: (row) => row.contracts },
              { key: 'date', header: 'Date', className: 'w-[14%]', cell: (row) => formatDate(row.openDate) },
              {
                key: 'status',
                header: 'Status',
                className: 'w-[20%]',
                cell: (row) =>
                  row.duplicate ? (
                    <Badge variant="yellow">Duplicate</Badge>
                  ) : row.valid ? (
                    <Badge variant="green">OK</Badge>
                  ) : (
                    <Badge variant="red">{row.issues.join(', ')}</Badge>
                  ),
              },
            ]}
          />
          <div className="mt-6 flex gap-2">
            <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
            <Button onClick={importCsv} disabled={loading}>
              {loading ? 'Importing…' : 'Confirm import'}
            </Button>
          </div>
        </Card>
      )}

      {result && (
        <Card>
          <h3 className="font-medium">Import complete</h3>
          <ul className="mt-2 space-y-1 text-sm">
            <li className="text-profit">Imported: {result.imported}</li>
            <li className="text-muted">Skipped (duplicates): {result.skipped}</li>
            {result.errors.length > 0 && (
              <li className="text-loss">Errors: {result.errors.length}</li>
            )}
          </ul>
          {result.errors.map((e) => (
            <p key={e.row} className="mt-1 text-xs text-loss">Row {e.row}: {e.message}</p>
          ))}
        </Card>
      )}
    </div>
  );
}
