import React, { useMemo, useState } from 'react';
import { Globe, History, Pencil, Plus, Power, Trash2 } from 'lucide-react';
import type { DomainAuditLog, University, UniversityDomain } from '../../../lib/api';
import { isGenericEmailDomain, isValidDomainFormat, normalizeDomain } from '../../../lib/domainValidation';
import { formatShortDate } from '../../../lib/formatters';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useToast } from '../../../contexts/ToastContext';
import { Alert } from '../../ui/Alert';
import { Badge } from '../../ui/Badge';
import { Button, IconButton } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Input, Select } from '../../ui/FormField';
import { Modal } from '../../ui/Modal';
import { SearchField } from '../../ui/SearchField';

export interface DomainsTabProps {
  universities: University[];
  domains: UniversityDomain[];
  auditLogs: DomainAuditLog[];
  onAddUniversity: (data: { name: string; short_name: string; city: string }) => Promise<void>;
  onCreateDomain: (data: { university_id: string; domain: string }) => Promise<void>;
  onUpdateDomain: (
    id: string,
    data: { university_id?: string; domain?: string; is_active?: boolean }
  ) => Promise<void>;
  onDeleteDomain: (id: string) => Promise<void>;
}

export function DomainsTab({
  universities,
  domains,
  auditLogs,
  onAddUniversity,
  onCreateDomain,
  onUpdateDomain,
  onDeleteDomain,
}: DomainsTabProps) {
  const { lang, t } = useLanguage();
  const { toast } = useToast();

  const [uniSearch, setUniSearch] = useState('');
  const [newUniName, setNewUniName] = useState('');
  const [newUniShort, setNewUniShort] = useState('');
  const [newUniCity, setNewUniCity] = useState('Bakı');
  const [addingUni, setAddingUni] = useState(false);

  // Add/Edit Domain Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UniversityDomain | null>(null);
  const [formUniId, setFormUniId] = useState('');
  const [formDomain, setFormDomain] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [savingDomain, setSavingDomain] = useState(false);

  // Toggle / Delete states
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UniversityDomain | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredUnis = useMemo(() => {
    const q = uniSearch.trim().toLowerCase();
    if (!q) return universities;
    return universities.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.short_name.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q)
    );
  }, [universities, uniSearch]);

  const domainsByUni = useMemo(() => {
    const map = new Map<string, UniversityDomain[]>();
    for (const d of domains) {
      const list = map.get(d.university_id) ?? [];
      list.push(d);
      map.set(d.university_id, list);
    }
    return map;
  }, [domains]);

  const openAddDomain = (uniId: string) => {
    setEditing(null);
    setFormUniId(uniId);
    setFormDomain('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditDomain = (dom: UniversityDomain) => {
    setEditing(dom);
    setFormUniId(dom.university_id);
    setFormDomain(dom.domain);
    setFormError(null);
    setModalOpen(true);
  };

  const handleDomainSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingDomain) return;
    setFormError(null);

    const normalized = normalizeDomain(formDomain);
    if (!isValidDomainFormat(normalized)) {
      setFormError(t.admin.invalidDomain);
      return;
    }
    if (isGenericEmailDomain(normalized)) {
      setFormError(t.admin.genericDomainBlocked);
      return;
    }

    setSavingDomain(true);
    try {
      if (editing) {
        await onUpdateDomain(editing.id, {
          university_id: formUniId,
          domain: normalized,
        });
        toast.success(t.admin.domainUpdated);
      } else {
        await onCreateDomain({ university_id: formUniId, domain: normalized });
        toast.success(t.admin.domainAdded);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t.common.errorDesc);
    } finally {
      setSavingDomain(false);
    }
  };

  const handleToggleActive = async (dom: UniversityDomain) => {
    setBusyId(dom.id);
    try {
      await onUpdateDomain(dom.id, { is_active: !dom.is_active });
      toast.success(t.admin.domainUpdated);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.common.errorDesc);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteDomain(deleteTarget.id);
      toast.success(t.admin.domainDeleted);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.common.errorDesc);
    } finally {
      setDeleting(false);
    }
  };

  const handleAddUniSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUniName.trim() || !newUniShort.trim() || addingUni) return;
    setAddingUni(true);
    try {
      await onAddUniversity({
        name: newUniName.trim(),
        short_name: newUniShort.trim(),
        city: newUniCity.trim() || 'Bakı',
      });
      setNewUniName('');
      setNewUniShort('');
      setNewUniCity('Bakı');
      toast.success(t.admin.uniAdded);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.common.errorDesc);
    } finally {
      setAddingUni(false);
    }
  };

  const actionLabel = (action: DomainAuditLog['action']) => {
    switch (action) {
      case 'created':
        return t.admin.actionCreated;
      case 'updated':
        return t.admin.actionUpdated;
      case 'activated':
        return t.admin.actionActivated;
      case 'deactivated':
        return t.admin.actionDeactivated;
      case 'deleted':
        return t.admin.actionDeleted;
    }
  };

  return (
    <div className="space-y-6">
      {/* Add University Form */}
      <Card padding="md">
        <form
          onSubmit={handleAddUniSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
        >
          <Input
            id="admin-uni-name"
            label={t.admin.namePlaceholder}
            value={newUniName}
            onChange={(e) => setNewUniName(e.target.value)}
            required
          />
          <Input
            id="admin-uni-short"
            label={t.admin.shortNamePlaceholder}
            value={newUniShort}
            onChange={(e) => setNewUniShort(e.target.value)}
            required
          />
          <Input
            id="admin-uni-city"
            label={t.admin.cityPlaceholder}
            value={newUniCity}
            onChange={(e) => setNewUniCity(e.target.value)}
          />
          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={addingUni}
            className="h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
          >
            {t.admin.addUniversity}
          </Button>
        </form>
      </Card>

      {/* Search Universities */}
      <SearchField
        id="admin-uni-search"
        value={uniSearch}
        onChange={setUniSearch}
        placeholder={t.admin.searchUniversities}
        variant="toolbar"
      />

      {/* University List + Approved Domains */}
      <div className="space-y-3">
        {filteredUnis.map((uni) => {
          const uniDomains = domainsByUni.get(uni.id) ?? [];
          return (
            <Card key={uni.id} padding="md" className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-heading font-semibold text-[var(--text-primary)]">
                      {uni.short_name}
                    </span>
                    <span className="text-sm text-[var(--text-secondary)] truncate">
                      {uni.name}
                    </span>
                    <Badge variant={uni.is_active ? 'success' : 'neutral'}>
                      {uni.is_active ? t.admin.active : t.admin.inactive}
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">{uni.city}</p>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openAddDomain(uni.id)}
                  leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
                  className="shrink-0"
                >
                  {t.admin.addDomain}
                </Button>
              </div>

              {uniDomains.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] pt-2 border-t border-[var(--border-default)]">
                  {t.admin.noDomains}
                </p>
              ) : (
                <div className="pt-2 border-t border-[var(--border-default)] space-y-2">
                  {uniDomains.map((dom) => (
                    <div
                      key={dom.id}
                      className="rounded-xl bg-[var(--bg-subtle)] px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Globe
                            className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-sm font-semibold text-[var(--text-primary)] break-all">
                            {dom.domain}
                          </span>
                          <Badge variant={dom.is_active ? 'success' : 'neutral'}>
                            {dom.is_active ? t.admin.active : t.admin.inactive}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {t.admin.createdBy}: {dom.updated_by_name || dom.created_by_name || 'Admin'} ·{' '}
                          {t.admin.updatedAt}: {formatShortDate(dom.updated_at, lang)}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <IconButton
                          label={dom.is_active ? t.admin.deactivate : t.admin.activate}
                          variant="secondary"
                          size="sm"
                          loading={busyId === dom.id}
                          onClick={() => handleToggleActive(dom)}
                        >
                          <Power className="w-4 h-4" aria-hidden="true" />
                        </IconButton>
                        <IconButton
                          label={t.admin.editDomain}
                          variant="secondary"
                          size="sm"
                          onClick={() => openEditDomain(dom)}
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </IconButton>
                        <IconButton
                          label={t.listing.delete}
                          variant="danger-outline"
                          size="sm"
                          onClick={() => setDeleteTarget(dom)}
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </IconButton>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* Audit Log Viewer */}
      <Card padding="md" className="space-y-3">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
          <h2 className="font-heading font-semibold text-[var(--text-primary)]">
            {t.admin.auditLogTitle}
          </h2>
        </div>

        {auditLogs.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">{t.admin.noAuditLogs}</p>
        ) : (
          <div className="divide-y divide-[var(--border-default)]">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {log.actor_name || 'Admin'}
                  </span>{' '}
                  <span className="text-[var(--text-secondary)]">
                    · {log.uni_short} · <strong>{log.domain}</strong> ({actionLabel(log.action)})
                  </span>
                  {log.details && (
                    <span className="text-[var(--text-muted)]"> — {log.details}</span>
                  )}
                </div>
                <span className="text-[var(--text-muted)] shrink-0 tabular-nums">
                  {new Date(log.created_at).toLocaleString(lang === 'en' ? 'en-GB' : 'az-AZ')}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Add / Edit Domain Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t.admin.editDomain : t.admin.addDomain}
        size="sm"
      >
        <form onSubmit={handleDomainSubmit} className="space-y-4">
          {formError && <Alert tone="danger">{formError}</Alert>}

          <Select
            id="dom-uni"
            label={t.listing.university}
            required
            value={formUniId}
            onChange={(e) => setFormUniId(e.target.value)}
          >
            {universities.map((u) => (
              <option key={u.id} value={u.id}>
                {u.short_name} — {u.name}
              </option>
            ))}
          </Select>

          <Input
            id="dom-value"
            label={t.admin.domainLabel}
            type="text"
            required
            value={formDomain}
            onChange={(e) => setFormDomain(e.target.value)}
            placeholder={t.admin.domainPlaceholder}
          />

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={() => setModalOpen(false)} disabled={savingDomain}>
              {t.common.cancel}
            </Button>
            <Button type="submit" variant="primary" loading={savingDomain}>
              {t.admin.save}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Domain Confirm */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title={t.listing.delete}
        description={t.admin.deleteDomainConfirm}
        variant="danger"
        loading={deleting}
      />
    </div>
  );
}
