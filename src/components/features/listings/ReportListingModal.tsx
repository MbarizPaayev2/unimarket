import React, { useState } from 'react';
import { api } from '../../../lib/api';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useToast } from '../../../contexts/ToastContext';
import { Alert } from '../../ui/Alert';
import { Button } from '../../ui/Button';
import { Select, Textarea } from '../../ui/FormField';
import { Modal } from '../../ui/Modal';

export interface ReportListingModalProps {
  open: boolean;
  listingId: string;
  onClose: () => void;
}

export function ReportListingModal({ open, listingId, onClose }: ReportListingModalProps) {
  const { t } = useLanguage();
  const { toast } = useToast();

  const [reason, setReason] = useState('spam');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.submitReport({
        listing_id: listingId,
        reason,
        details: details.trim() || undefined,
      });
      toast.success(t.report.success);
      setDetails('');
      setReason('spam');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorDesc);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t.report.title} size="sm">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}

        <Select
          id="report-reason"
          label={t.report.reasonLabel}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        >
          <option value="spam">{t.report.reasons.spam}</option>
          <option value="scam">{t.report.reasons.scam}</option>
          <option value="inappropriate">{t.report.reasons.inappropriate}</option>
          <option value="wrong_info">{t.report.reasons.wrong_info}</option>
          <option value="other">{t.report.reasons.other}</option>
        </Select>

        <Textarea
          id="report-details"
          label={t.report.detailsLabel}
          rows={3}
          maxLength={1000}
          showCount
          value={details}
          onChange={(e) => setDetails(e.target.value)}
        />

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            {t.common.cancel}
          </Button>
          <Button type="submit" variant="danger" loading={submitting}>
            {t.report.submit}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
