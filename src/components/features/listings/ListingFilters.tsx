import { X } from 'lucide-react';
import type { Category, ListingCondition, ListingType, University } from '../../../lib/api';
import { useLanguage } from '../../../contexts/LanguageContext';
import { Button } from '../../ui/Button';
import { Input, Select } from '../../ui/FormField';
import { SegmentedControl } from '../../ui/Tabs';

export interface ListingFiltersProps {
  idPrefix: string;
  universities: University[];
  categories: Category[];
  universityId: string;
  category: string;
  type: '' | ListingType;
  condition: '' | ListingCondition;
  minPrice: string;
  maxPrice: string;
  priceError: string | null;
  hasActiveFilters: boolean;
  onChange: (key: 'university_id' | 'category' | 'type' | 'condition', value: string) => void;
  onMinPriceChange: (value: string) => void;
  onMaxPriceChange: (value: string) => void;
  onClearAll: () => void;
}

export function ListingFilters({
  idPrefix,
  universities,
  categories,
  universityId,
  category,
  type,
  condition,
  minPrice,
  maxPrice,
  priceError,
  hasActiveFilters,
  onChange,
  onMinPriceChange,
  onMaxPriceChange,
  onClearAll,
}: ListingFiltersProps) {
  const { lang, t } = useLanguage();

  return (
    <div className="space-y-4">
      <Select
        id={`${idPrefix}university`}
        label={t.listing.university}
        value={universityId}
        onChange={(e) => onChange('university_id', e.target.value)}
      >
        <option value="">{t.listingsPage.allUniversities}</option>
        {universities.map((u) => (
          <option key={u.id} value={u.id}>
            {u.short_name} — {u.city}
          </option>
        ))}
      </Select>

      <Select
        id={`${idPrefix}category`}
        label={t.listing.category}
        value={category}
        onChange={(e) => onChange('category', e.target.value)}
      >
        <option value="">{t.listingsPage.allCategories}</option>
        {categories.map((c) => (
          <option key={c.id} value={c.slug}>
            {lang === 'en' ? c.name_en : c.name_az}
          </option>
        ))}
      </Select>

      <div className="space-y-1.5">
        <span className="block text-xs font-semibold text-[var(--text-primary)]">
          {t.sell.typeLabel}
        </span>
        <SegmentedControl
          fullWidth
          ariaLabel={t.sell.typeLabel}
          value={type}
          onChange={(v) => onChange('type', v)}
          options={[
            { value: '', label: t.common.all },
            { value: 'sale', label: t.listing.sale },
            { value: 'rent', label: t.listing.rent },
          ]}
        />
      </div>

      <Select
        id={`${idPrefix}condition`}
        label={t.listing.condition}
        value={condition}
        onChange={(e) => onChange('condition', e.target.value)}
      >
        <option value="">{t.listingsPage.allConditions}</option>
        <option value="new">{t.listing.condNew}</option>
        <option value="like_new">{t.listing.condLikeNew}</option>
        <option value="good">{t.listing.condGood}</option>
        <option value="used">{t.listing.condUsed}</option>
      </Select>

      <div className="space-y-1.5">
        <div className="grid grid-cols-2 gap-2">
          <Input
            id={`${idPrefix}min-price`}
            label={t.listingsPage.minPrice}
            type="number"
            min="0"
            inputMode="decimal"
            value={minPrice}
            onChange={(e) => onMinPriceChange(e.target.value)}
            placeholder="0"
          />
          <Input
            id={`${idPrefix}max-price`}
            label={t.listingsPage.maxPrice}
            type="number"
            min="0"
            inputMode="decimal"
            value={maxPrice}
            onChange={(e) => onMaxPriceChange(e.target.value)}
            placeholder="100"
          />
        </div>
        {priceError && (
          <p role="alert" className="text-xs font-medium text-[var(--status-danger)]">
            {priceError}
          </p>
        )}
      </div>

      {hasActiveFilters && (
        <Button
          variant="danger-outline"
          size="sm"
          fullWidth
          onClick={onClearAll}
          leftIcon={<X className="w-3.5 h-3.5" aria-hidden="true" />}
        >
          {t.listingsPage.clearFilters}
        </Button>
      )}
    </div>
  );
}
