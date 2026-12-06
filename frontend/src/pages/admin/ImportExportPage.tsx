import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Upload } from 'lucide-react';
import { importApi, usersApi, type ImportValidationResult } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PermissionDeniedBanner } from '@/components/ui/States';

export function ImportExportPage() {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const canCreate = hasPermission('users.create');
  const canExport = hasPermission('users.export');

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validation, setValidation] = useState<ImportValidationResult | null>(null);
  const [importSummary, setImportSummary] = useState<{
    createdCount: number;
    skippedCount: number;
    errors: string[];
  } | null>(null);

  const validateMutation = useMutation({
    mutationFn: (file: File) => importApi.validateFile(file),
    onSuccess: (res) => {
      setValidation(res.data);
      setImportSummary(null);
      toast({
        title: 'File validated',
        description: `${res.data.validCount} valid, ${res.data.duplicateCount} duplicate, ${res.data.invalidCount} invalid rows.`,
        type: 'info',
      });
    },
    onError: (err: Error) => toast({ title: 'Validation failed', description: err.message, type: 'error' }),
  });

  const commitMutation = useMutation({
    mutationFn: () => {
      const validRows = (validation?.rows || [])
        .filter((r) => r.status === 'valid')
        .map((r) => ({
          firstName: r.firstName,
          lastName: r.lastName,
          email: r.email,
          username: r.username,
          department: r.department,
          roleName: r.roleName,
        }));
      return importApi.commitImport(validRows);
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setImportSummary(res.data);
      setValidation(null);
      setSelectedFile(null);
      toast({
        title: 'Import completed',
        description: `${res.data.createdCount} pending user(s) created for credential activation.`,
        type: 'success',
      });
    },
    onError: (err: Error) => toast({ title: 'Import failed', description: err.message, type: 'error' }),
  });

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadTemplate = async (format: 'csv' | 'xlsx') => {
    try {
      const blob = await importApi.downloadTemplate(format);
      downloadBlob(blob, `usernex-import-template.${format}`);
    } catch (err) {
      toast({ title: 'Template download failed', description: (err as Error).message, type: 'error' });
    }
  };

  const handleExportUsers = async (format: 'csv' | 'xlsx') => {
    try {
      const blob = await usersApi.exportFile(format, {});
      downloadBlob(blob, `usernex-users-export-${new Date().toISOString().slice(0, 10)}.${format}`);
      toast({ title: `Exported ${format.toUpperCase()}`, type: 'success' });
    } catch (err) {
      toast({ title: 'Export failed', description: (err as Error).message, type: 'error' });
    }
  };

  if (!canCreate && !canExport) {
    return (
      <PermissionDeniedBanner message="You need users.create or users.export permission to use Import & Export." />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight">
          Import &amp; Export
        </h1>
        <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
          Validated batch provisioning and formula-safe CSV/XLSX user exports.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {canCreate && (
          <Card>
            <CardHeader
              title="1. Download Sample Template"
              description="Imported accounts are provisioned as Pending with secure activation—plain-text passwords are never imported."
            />
            <div className="flex flex-wrap gap-2.5">
              <Button
                variant="secondary"
                leftIcon={<Download className="h-4 w-4" />}
                onClick={() => handleDownloadTemplate('csv')}
              >
                CSV Template
              </Button>
              <Button
                variant="secondary"
                leftIcon={<FileSpreadsheet className="h-4 w-4" />}
                onClick={() => handleDownloadTemplate('xlsx')}
              >
                XLSX Template
              </Button>
            </div>
          </Card>
        )}

        {canExport && (
          <Card>
            <CardHeader
              title="Export Authorized User Directory"
              description="Exports exclude password hashes, tokens, and internal secrets, and neutralize spreadsheet formula injection."
            />
            <div className="flex flex-wrap gap-2.5">
              <Button
                variant="primary"
                leftIcon={<Download className="h-4 w-4" />}
                onClick={() => handleExportUsers('csv')}
              >
                Export CSV
              </Button>
              <Button
                variant="secondary"
                leftIcon={<FileSpreadsheet className="h-4 w-4" />}
                onClick={() => handleExportUsers('xlsx')}
              >
                Export XLSX
              </Button>
            </div>
          </Card>
        )}
      </div>

      {canCreate && (
        <Card>
          <CardHeader
            title="2. Upload & Validate Spreadsheet"
            description="Supported formats: .csv, .xlsx"
          />

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <input
              type="file"
              accept=".csv,.xlsx"
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                setSelectedFile(file);
                setValidation(null);
                setImportSummary(null);
              }}
              aria-label="Upload CSV or XLSX file"
              className="block w-full text-[13px] text-[var(--text-secondary)] file:mr-3 file:rounded-[8px] file:border file:border-[var(--border-strong)] file:bg-[var(--bg-elevated)] file:px-3.5 file:py-2 file:text-[12px] file:font-semibold file:text-[var(--text-primary)]"
            />
            <Button
              disabled={!selectedFile}
              loading={validateMutation.isPending}
              leftIcon={<Upload className="h-4 w-4" />}
              onClick={() => selectedFile && validateMutation.mutate(selectedFile)}
            >
              Validate Rows
            </Button>
          </div>

          {validation && (
            <div className="mt-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-elevated)]/60 p-4">
                <div className="flex flex-wrap gap-4 text-[13px]">
                  <span>
                    Total: <strong className="tabular-nums">{validation.totalRows}</strong>
                  </span>
                  <span className="text-[var(--success)]">
                    Valid: <strong className="tabular-nums">{validation.validCount}</strong>
                  </span>
                  <span className="text-[var(--warning)]">
                    Duplicates: <strong className="tabular-nums">{validation.duplicateCount}</strong>
                  </span>
                  <span className="text-[var(--danger)]">
                    Invalid: <strong className="tabular-nums">{validation.invalidCount}</strong>
                  </span>
                </div>

                <Button
                  disabled={validation.validCount === 0}
                  loading={commitMutation.isPending}
                  onClick={() => commitMutation.mutate()}
                >
                  Confirm Import ({validation.validCount} Valid Rows)
                </Button>
              </div>

              <div className="max-h-80 overflow-auto rounded-[10px] border border-[var(--border-standard)]">
                <table className="w-full border-collapse text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-[var(--border-standard)] bg-[var(--bg-elevated)] text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                      <th className="px-3 py-2">Row</th>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">Email</th>
                      <th className="px-3 py-2">Username</th>
                      <th className="px-3 py-2">Validation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-standard)]">
                    {validation.rows.map((r) => (
                      <tr key={r.rowNumber}>
                        <td className="px-3 py-2 font-mono">{r.rowNumber}</td>
                        <td className="px-3 py-2">
                          {r.firstName} {r.lastName}
                        </td>
                        <td className="px-3 py-2">{r.email}</td>
                        <td className="px-3 py-2">{r.username}</td>
                        <td className="px-3 py-2">
                          {r.status === 'valid' ? (
                            <span className="inline-flex items-center gap-1 text-[var(--success)]">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Ready
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[var(--danger)]">
                              <AlertCircle className="h-3.5 w-3.5" /> {r.errors.join(', ')}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {importSummary && (
            <div className="mt-5 rounded-[10px] border border-[var(--success)]/35 bg-[var(--success-soft)] p-4 text-[13px]">
              <p className="font-semibold text-[var(--success)]">
                Import finished: {importSummary.createdCount} user(s) created,{' '}
                {importSummary.skippedCount} skipped.
              </p>
              {importSummary.errors.length > 0 && (
                <ul className="mt-2 list-disc pl-5 text-[12px] text-[var(--text-primary)]">
                  {importSummary.errors.map((e, idx) => (
                    <li key={idx}>{e}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
