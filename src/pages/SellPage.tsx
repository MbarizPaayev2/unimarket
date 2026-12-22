import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Eye,
  ImagePlus,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  api,
  type ListingCondition,
  type ListingType,
  type RentPeriod,
} from '../lib/api';
import { APP_CONFIG, calculateFee, formatAzn } from '../config/app';
import { conditionLabel } from '../lib/formatters';
import { useCatalog } from '../hooks/useCatalog';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useImageUpload } from '../hooks/useImageUpload';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { AccessGate } from '../components/features/auth/AccessGate';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input, Select, Textarea } from '../components/ui/FormField';
import { PageLoader } from '../components/ui/StateViews';
import { SegmentedControl } from '../components/ui/Tabs';
import { cn } from '../lib/cn';

export function SellPage() {
  const { id: editId } = useParams();
  const navigate = useNavigate();
  const { lang, t, format } = useLanguage();
  const { session, profile, isVerified, loading: authLoading } = useAuth();
  const { universities, categories, loading: catalogLoading } = useCatalog();
  const { uploading, uploadFiles } = useImageUpload('listing');
  const { toast } = useToast();
  useDocumentTitle(editId ? t.sell.editTitle : t.sell.title);

  const [loadingEdit, setLoadingEdit] = useState(Boolean(editId));
  const [images, setImages] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [listingType, setListingType] = useState<ListingType>('sale');
  const [rentPeriod, setRentPeriod] = useState<RentPeriod>('month');
  const [priceStr, setPriceStr] = useState('');
  const [condition, setCondition] = useState<ListingCondition>('good');
  const [course, setCourse] = useState('');
  const [universityId, setUniversityId] = useState('');
  const [description, setDescription] = useState('');

  const [preview, setPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (editId) {
      let active = true;
      setLoadingEdit(true);
      api
        .getListing(editId)
        .then((existing) => {
          if (!active) return;
          setTitle(existing.title);
          setCategoryId(existing.category_id);
          setListingType(existing.listing_type);
          setRentPeriod(existing.rent_period || 'month');
          setPriceStr(String(existing.price_azn));
          setCondition(existing.condition);
          setCourse(existing.course || '');
          setUniversityId(existing.university_id);
          setDescription(existing.description);
          setImages(existing.images.map((im) => im.url));
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : t.common.errorDesc);
        })
        .finally(() => {
          if (active) setLoadingEdit(false);
        });
      return () => {
        active = false;
      };
    }

    if (categories.length > 0) setCategoryId((prev) => prev || categories[0].id);
    if (universities.length > 0) {
      setUniversityId((prev) => prev || profile?.university_id || universities[0].id);
    }
  }, [editId, categories, universities, profile?.university_id, t.common.errorDesc]);

  if (authLoading || catalogLoading || loadingEdit) return <PageLoader />;

  if (!session || !isVerified) {
    return (
      <AccessGate
        icon={<ShieldCheck className="w-7 h-7" aria-hidden="true" />}
        title={t.sell.gateTitle}
        description={
          !session
            ? t.sell.gateLoginDesc
            : profile?.verification_status === 'pending'
              ? t.sell.gatePendingDesc
              : t.sell.gateVerifyDesc
        }
        actionLabel={!session ? t.nav.login : t.sell.startVerify}
        actionTo={!session ? `/auth?next=${encodeURIComponent(editId ? `/sell/${editId}` : '/sell')}` : '/verify'}
      />
    );
  }

  const priceNum = Number(priceStr);
  const validPrice = priceStr !== '' && Number.isFinite(priceNum) && priceNum >= 0 && priceNum <= 100000;
  const { ratePercent, fee, payout } = calculateFee(validPrice ? priceNum : 0);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setError(null);

    if (images.length + files.length > APP_CONFIG.MAX_LISTING_IMAGES) {
      setError(t.sell.maxPhotosReached);
      return;
    }

    const res = await uploadFiles(files);
    if (res.error) {
      setError(res.error);
      toast.error(res.error);
      return;
    }
    setImages((prev) => [...prev, ...res.urls].slice(0, APP_CONFIG.MAX_LISTING_IMAGES));
  };

  const moveImage = (from: number, to: number) => {
    setImages((prev) => {
      if (to < 0 || to >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      return copy;
    });
  };

  const handlePreview = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!validPrice) {
      setError(t.sell.invalidPrice);
      return;
    }
    setPreview(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePublish = async () => {
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        listing_type: listingType,
        rent_period: listingType === 'rent' ? rentPeriod : null,
        price_azn: priceNum,
        condition,
        course: course.trim() || null,
        university_id: universityId,
        category_id: categoryId,
        images,
      };
      const saved = editId
        ? await api.updateListing(editId, payload)
        : await api.createListing(payload);
      toast.success(editId ? t.listing.statusUpdatedToast : t.sell.publishBtn);
      navigate(`/listings/${saved.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorDesc);
      setPreview(false);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedUni = universities.find((u) => u.id === universityId);
  const selectedCat = categories.find((c) => c.id === categoryId);

  const stepBar = (
    <div className="flex items-center gap-2 text-xs font-semibold mb-5">
      <span
        className={cn(
          'px-3 py-1 rounded-full',
          !preview
            ? 'bg-[var(--accent-primary)] text-[var(--accent-text-on)]'
            : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
        )}
      >
        1. {t.sell.stepDetails}
      </span>
      <span aria-hidden="true" className="text-[var(--text-muted)]">→</span>
      <span
        className={cn(
          'px-3 py-1 rounded-full',
          preview
            ? 'bg-[var(--accent-primary)] text-[var(--accent-text-on)]'
            : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
        )}
      >
        2. {t.sell.stepPreview}
      </span>
    </div>
  );

  if (preview) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
        <Breadcrumbs
          items={[
            { label: t.nav.home, to: '/' },
            { label: editId ? t.sell.editTitle : t.sell.title },
          ]}
        />
        <h1 className="text-2xl sm:text-3xl font-bold font-heading text-[var(--text-primary)]">
          {t.sell.stepPreview}
        </h1>
        {stepBar}
        <Alert tone="warning">{t.sell.previewBanner}</Alert>

        <Card padding="none" className="overflow-hidden">
          {images.length > 0 ? (
            <div className="bg-[var(--bg-inset)]">
              <div className="aspect-[4/3] max-h-96 mx-auto overflow-hidden">
                <img
                  src={images[0]}
                  alt={title}
                  className="w-full h-full object-contain bg-[var(--bg-surface)]"
                />
              </div>
              {images.length > 1 && (
                <div className="flex gap-2 p-3 overflow-x-auto no-scrollbar border-t border-[var(--border-default)]">
                  {images.map((url, idx) => (
                    <img
                      key={url}
                      src={url}
                      alt={`${title} ${idx + 1}`}
                      className="w-16 h-12 rounded-lg object-cover border border-[var(--border-default)] shrink-0"
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="h-48 bg-[var(--bg-inset)] flex items-center justify-center text-sm text-[var(--text-muted)]">
              {t.listing.noImage}
            </div>
          )}

          <div className="p-6 space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant={listingType === 'rent' ? 'rent' : 'sale'}>
                {listingType === 'rent' ? t.listing.rent : t.listing.sale}
              </Badge>
              {selectedCat && (
                <Badge variant="neutral">
                  {lang === 'en' ? selectedCat.name_en : selectedCat.name_az}
                </Badge>
              )}
              {selectedUni && <Badge variant="neutral">{selectedUni.short_name}</Badge>}
            </div>

            <div className="text-3xl font-bold font-heading text-[var(--text-primary)] tabular-nums">
              {priceNum === 0 && listingType === 'sale'
                ? t.common.free
                : `${formatAzn(priceNum)} ${t.common.azn}${
                    listingType === 'rent'
                      ? ` / ${rentPeriod === 'term' ? t.listing.perTerm : t.listing.perMonth}`
                      : ''
                  }`}
            </div>

            <h2 className="text-2xl font-bold font-heading text-[var(--text-primary)]">{title}</h2>
            <p className="text-sm text-[var(--text-muted)]">
              {conditionLabel(condition, t)} {course ? `· ${course}` : ''}
            </p>
            <p className="text-sm text-[var(--text-secondary)] whitespace-pre-line leading-relaxed">
              {description}
            </p>

            {listingType === 'sale' && validPrice && (
              <Alert tone="info">
                <div className="text-xs space-y-0.5">
                  <p className="font-semibold">
                    {format(t.sell.feeCalc, {
                      rate: ratePercent,
                      fee: fee.toFixed(2),
                      payout: payout.toFixed(2),
                    })}
                  </p>
                  <p>{t.sell.pilotFeeNote}</p>
                </div>
              </Alert>
            )}

            <div className="flex items-center gap-2 pt-3 border-t border-[var(--border-default)] text-sm">
              <span className="font-semibold text-[var(--text-primary)]">
                {profile?.first_name}
              </span>
              <Badge
                variant="verified"
                icon={<BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                {t.listing.verifiedBadge}
              </Badge>
            </div>
          </div>
        </Card>

        <div className="flex flex-col sm:flex-row gap-3">
          <Button
            variant="outline"
            size="lg"
            fullWidth
            onClick={() => setPreview(false)}
            disabled={submitting}
            leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />}
          >
            {t.sell.backToEdit}
          </Button>
          <Button
            variant="primary"
            size="lg"
            fullWidth
            loading={submitting}
            onClick={handlePublish}
          >
            {editId ? t.sell.saveChangesBtn : t.sell.publishBtn}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <Breadcrumbs
        items={[
          { label: t.nav.home, to: '/' },
          { label: editId ? t.sell.editTitle : t.sell.title },
        ]}
      />
      <div className="mb-4">
        <h1 className="text-2xl sm:text-3xl font-bold font-heading text-[var(--text-primary)]">
          {editId ? t.sell.editTitle : t.sell.title}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">{t.sell.subtitle}</p>
      </div>
      {stepBar}

      <Card padding="lg">
        <form onSubmit={handlePreview} className="space-y-5">
          {error && <Alert tone="danger">{error}</Alert>}

          {/* Photo uploader with cover badge & reorder controls */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[var(--text-primary)]">
              {t.sell.photosLabel}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {images.map((url, idx) => (
                <div
                  key={url}
                  className="relative aspect-square rounded-2xl overflow-hidden bg-[var(--bg-inset)] border border-[var(--border-default)]"
                >
                  <img
                    src={url}
                    alt={`${t.sell.title} ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  {idx === 0 && (
                    <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-[var(--brand-action)] text-white text-[10px] font-bold">
                      {t.sell.coverPhoto}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label={t.listing.delete}
                    className="absolute top-1 right-1 w-8 h-8 rounded-full bg-[var(--bg-glass)] border border-[var(--border-default)] text-[var(--text-primary)] flex items-center justify-center hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)] cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                  {images.length > 1 && (
                    <div className="absolute bottom-1 inset-x-1 flex justify-between">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveImage(idx, idx - 1)}
                        aria-label={t.sell.moveLeft}
                        className="w-7 h-7 rounded-full bg-[var(--bg-glass)] border border-[var(--border-default)] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === images.length - 1}
                        onClick={() => moveImage(idx, idx + 1)}
                        aria-label={t.sell.moveRight}
                        className="w-7 h-7 rounded-full bg-[var(--bg-glass)] border border-[var(--border-default)] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {images.length < APP_CONFIG.MAX_LISTING_IMAGES && (
                <label className="aspect-square rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] hover:border-[var(--border-interactive)] focus-within:outline-3 focus-within:outline-[var(--focus-ring)] focus-within:outline-offset-2 flex flex-col items-center justify-center gap-1.5 text-center p-2 cursor-pointer transition-colors">
                  <ImagePlus className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
                  <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                    {uploading ? t.sell.uploading : t.sell.addPhotos}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={uploading}
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
              )}
            </div>
          </div>

          <Input
            id="s-title"
            label={t.sell.titleLabel}
            type="text"
            required
            minLength={2}
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t.sell.titlePlaceholder}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              id="s-cat"
              label={t.sell.categoryLabel}
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {lang === 'en' ? c.name_en : c.name_az}
                </option>
              ))}
            </Select>

            <Select
              id="s-uni"
              label={t.sell.universityLabel}
              required
              value={universityId}
              onChange={(e) => setUniversityId(e.target.value)}
            >
              {universities.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.short_name} — {u.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[var(--text-primary)]">
                {t.sell.typeLabel}
              </span>
              <SegmentedControl
                fullWidth
                ariaLabel={t.sell.typeLabel}
                value={listingType}
                onChange={setListingType}
                options={[
                  { value: 'sale', label: t.listing.sale },
                  { value: 'rent', label: t.listing.rent },
                ]}
              />
            </div>

            {listingType === 'rent' && (
              <Select
                id="s-period"
                label={t.sell.rentPeriodLabel}
                value={rentPeriod}
                onChange={(e) => setRentPeriod(e.target.value as RentPeriod)}
              >
                <option value="month">{t.listing.perMonth}</option>
                <option value="term">{t.listing.perTerm}</option>
              </Select>
            )}
          </div>

          <div className="space-y-2">
            <Input
              id="s-price"
              label={t.sell.priceLabel}
              type="number"
              step="0.01"
              min="0"
              max="100000"
              inputMode="decimal"
              required
              value={priceStr}
              onChange={(e) => setPriceStr(e.target.value)}
              placeholder="10"
            />
            {listingType === 'sale' && validPrice && (
              <Alert tone="info">
                <div className="text-xs space-y-0.5 tabular-nums">
                  <p className="font-semibold">
                    {format(t.sell.feeCalc, {
                      rate: ratePercent,
                      fee: fee.toFixed(2),
                      payout: payout.toFixed(2),
                    })}
                  </p>
                  <p>{t.sell.pilotFeeNote}</p>
                </div>
              </Alert>
            )}
            {listingType === 'rent' && (
              <p className="text-xs text-[var(--text-muted)]">{t.sell.rentPilotNote}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              id="s-cond"
              label={t.sell.conditionLabel}
              value={condition}
              onChange={(e) => setCondition(e.target.value as ListingCondition)}
            >
              <option value="new">{t.listing.condNew}</option>
              <option value="like_new">{t.listing.condLikeNew}</option>
              <option value="good">{t.listing.condGood}</option>
              <option value="used">{t.listing.condUsed}</option>
            </Select>

            <Input
              id="s-course"
              label={t.sell.courseLabel}
              type="text"
              maxLength={120}
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              placeholder={t.sell.coursePlaceholder}
            />
          </div>

          <Textarea
            id="s-desc"
            label={t.sell.descriptionLabel}
            rows={4}
            required
            minLength={5}
            maxLength={3000}
            showCount
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t.sell.descriptionPlaceholder}
          />

          <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
            {editId && (
              <Link
                to={`/listings/${editId}`}
                className="inline-flex items-center justify-center h-12 px-6 rounded-full border border-[var(--border-strong)] text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                {t.common.cancel}
              </Link>
            )}
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={uploading}
              leftIcon={<Eye className="w-4 h-4" aria-hidden="true" />}
            >
              {t.sell.previewBtn}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
