import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import type { Category } from '../../../lib/api';
import { useLanguage } from '../../../contexts/LanguageContext';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Input } from '../../ui/FormField';

export function CategoriesTab({
  items,
  onAdd,
}: {
  items: Category[];
  onAdd: (data: { name_az: string; name_en: string; slug: string; icon: string }) => Promise<void>;
}) {
  const { t } = useLanguage();
  const [nameAz, setNameAz] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [slug, setSlug] = useState('');
  const [adding, setAdding] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAz.trim() || !nameEn.trim() || !slug.trim() || adding) return;
    setAdding(true);
    try {
      await onAdd({
        name_az: nameAz.trim(),
        name_en: nameEn.trim(),
        slug: slug.trim().toLowerCase(),
        icon: 'tag',
      });
      setNameAz('');
      setNameEn('');
      setSlug('');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card padding="md">
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
        >
          <Input
            id="admin-cat-az"
            label={t.admin.azPlaceholder}
            value={nameAz}
            onChange={(e) => setNameAz(e.target.value)}
            required
          />
          <Input
            id="admin-cat-en"
            label={t.admin.enPlaceholder}
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            required
          />
          <Input
            id="admin-cat-slug"
            label={t.admin.slugPlaceholder}
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            required
          />
          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={adding}
            className="h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
          >
            {t.admin.addCategory}
          </Button>
        </form>
      </Card>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {items.map((c) => (
          <Card key={c.id} padding="sm">
            <div className="font-semibold text-[var(--text-primary)]">
              {c.name_az} / {c.name_en}
            </div>
            <div className="text-xs text-[var(--text-muted)] mt-0.5">{c.slug}</div>
          </Card>
        ))}
      </div>
    </div>
  );
}
