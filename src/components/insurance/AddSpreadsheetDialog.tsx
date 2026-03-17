'use client';

import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Loader2, AlertCircle, CheckCircle2, Search } from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { getFingerprint } from '@/lib/fingerprint';

interface ValidationResult {
  valid: boolean;
  spreadsheetId: string;
  title: string;
  sheetNames: string[];
  sheetCount: number;
}

interface AddSpreadsheetDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function AddSpreadsheetDialog({ open, onClose, onSuccess }: AddSpreadsheetDialogProps) {
  const currentYear = new Date().getFullYear();

  const [year, setYear] = useState(currentYear);
  const [spreadsheetId, setSpreadsheetId] = useState('');
  const [label, setLabel] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validation, setValidation] = useState<ValidationResult | null>(null);

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      setYear(currentYear);
      setSpreadsheetId('');
      setLabel('');
      setError(null);
      setValidation(null);
    }
  }, [open, currentYear]);

  const handleValidate = async () => {
    if (!spreadsheetId.trim()) return;

    setIsValidating(true);
    setError(null);
    setValidation(null);

    try {
      const fingerprint = await getFingerprint();
      const result = await apiClient.post<ValidationResult>(
        '/insurance/spreadsheets/validate',
        { spreadsheetId: spreadsheetId.trim() },
        { headers: { 'X-Fingerprint': fingerprint } },
      );
      setValidation(result);

      // Auto-fill label if empty
      if (!label.trim() && result.title) {
        setLabel(`${year} - ${result.title}`);
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Грешка при валидация');
      }
    } finally {
      setIsValidating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const fingerprint = await getFingerprint();
      await apiClient.post(
        '/insurance/spreadsheets',
        {
          year,
          spreadsheetId: spreadsheetId.trim(),
          label: label.trim(),
        },
        { headers: { 'X-Fingerprint': fingerprint } },
      );
      onSuccess();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Грешка при добавяне на таблицата');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const canSubmit = year >= 2020 && year <= 2050 && spreadsheetId.trim().length >= 5 && label.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Добавяне на таблица</DialogTitle>
          <DialogDescription>
            Въведете Google Spreadsheet ID или URL и година
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Year */}
          <div className="space-y-2">
            <Label htmlFor="year">Година</Label>
            <Input
              id="year"
              type="number"
              min={2020}
              max={2050}
              value={year}
              onChange={(e) => setYear(parseInt(e.target.value) || currentYear)}
              disabled={isSubmitting}
              required
            />
          </div>

          {/* Spreadsheet ID / URL */}
          <div className="space-y-2">
            <Label htmlFor="spreadsheetId">Spreadsheet ID или URL</Label>
            <div className="flex gap-2">
              <Input
                id="spreadsheetId"
                value={spreadsheetId}
                onChange={(e) => {
                  setSpreadsheetId(e.target.value);
                  setValidation(null);
                }}
                placeholder="https://docs.google.com/spreadsheets/d/... или ID"
                disabled={isSubmitting}
                required
              />
              <Button
                type="button"
                variant="outline"
                onClick={handleValidate}
                disabled={isValidating || !spreadsheetId.trim() || isSubmitting}
                className="shrink-0"
              >
                {isValidating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>

          {/* Validation Result */}
          {validation && (
            <Alert>
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <AlertDescription>
                <div className="space-y-1">
                  <p className="font-medium text-green-700">{validation.title}</p>
                  <div className="flex flex-wrap gap-1">
                    {validation.sheetNames.slice(0, 12).map((name) => (
                      <Badge key={name} variant="secondary" className="text-xs">
                        {name}
                      </Badge>
                    ))}
                    {validation.sheetNames.length > 12 && (
                      <Badge variant="outline" className="text-xs">
                        +{validation.sheetNames.length - 12}
                      </Badge>
                    )}
                  </div>
                </div>
              </AlertDescription>
            </Alert>
          )}

          {/* Label */}
          <div className="space-y-2">
            <Label htmlFor="label">Етикет</Label>
            <Input
              id="label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={`напр. ${year} - Агент А`}
              disabled={isSubmitting}
              required
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Отказ
            </Button>
            <Button type="submit" disabled={isSubmitting || !canSubmit}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Добавяне...
                </>
              ) : (
                'Добави'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
