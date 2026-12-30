import { Head, router } from '@inertiajs/react';
import axios from 'axios';
import { AlertTriangle, CheckCircle2, ImageOff, RotateCcw, Save, Upload } from 'lucide-react';
import { type ChangeEvent, type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { type BrandTheme, isHexColor } from '@/Components/Branding/branding';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import { Surface } from '@/Components/ui/Surface';

type Slot = 'logo_light' | 'logo_dark' | 'mark';
type AccentOrigin = 'brand' | 'adjusted' | 'neutral' | 'default';

interface DerivedAccent {
  source: string | null;
  dark: { accent: string; origin: AccentOrigin; contrast: number };
  light: { accent: string; origin: AccentOrigin; contrast: number };
  warnings: { code: string; theme: BrandTheme | null; message: string }[];
}

interface Profile {
  id: number;
  organizationId: number;
  facilityId: number | null;
  displayName: string | null;
  brandColor: string | null;
  secondaryColor: string | null;
  logos: { light: string | null; dark: string | null; mark: string | null };
  derived: DerivedAccent;
  updatedAtIso: string | null;
}

interface BrandingPageProps {
  organizations: { id: number; name: string }[];
  facilities: { id: number; organizationId: number; name: string }[];
  profiles: Profile[];
  limits: { rasterBytes: number; svgBytes: number; maxDimension: number; minContrast: number };
  canManage: boolean;
}

const SLOTS: { slot: Slot; key: keyof Profile['logos']; label: string; hint: string }[] = [
  { slot: 'logo_light', key: 'light', label: 'Logo for the light theme', hint: 'Dark artwork that reads on a pale background.' },
  { slot: 'logo_dark', key: 'dark', label: 'Logo for the dark theme', hint: 'Light artwork that reads on a dark background.' },
  { slot: 'mark', key: 'mark', label: 'Compact mark', hint: 'A square symbol, used where the full logo does not fit.' },
];

// The preview shows both themes at once, so it cannot use the page's own
// theme tokens. These mirror tokens-dark.css and tokens-light.css.
const PREVIEW: Record<BrandTheme, { label: string; canvas: string; surface: string; well: string; text: string; muted: string; border: string; control: string }> = {
  dark: { label: 'Dark theme', canvas: '#0b1017', surface: '#111822', well: '#0a0f16', text: '#eaf2fb', muted: '#9ab0c7', border: '#2b3746', control: '#637f9e' },
  light: { label: 'Light theme', canvas: '#e8edf3', surface: '#f2f5f9', well: '#e3e9f1', text: '#101d2e', muted: '#435972', border: '#ccd3db', control: '#687e97' },
};

const ORIGIN_LABEL: Record<AccentOrigin, string> = {
  brand: 'Your colour, as given',
  adjusted: 'Your colour, adjusted for contrast',
  neutral: 'Neutral accent; colour stays in the logo',
  default: 'Zephyrus default',
};

// Past this width-to-height ratio a logo is too small to read at top-bar height.
const WIDE_LOGO_RATIO = 8;
const ACCEPT = '.svg,.png,.jpg,.jpeg,.webp,image/svg+xml,image/png,image/jpeg,image/webp';
const LABEL = 'block text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark';
const HINT = 'mt-1 text-xs text-healthcare-text-muted dark:text-healthcare-text-muted-dark';
const SECONDARY_BUTTON =
  'inline-flex h-9 items-center gap-2 rounded-md border border-healthcare-border-control bg-healthcare-surface-elevated px-3 text-sm font-semibold text-healthcare-text-primary shadow-raised-sm hover:bg-healthcare-hover disabled:opacity-50 dark:border-healthcare-border-control-dark dark:bg-healthcare-surface-elevated-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-hover-dark';
const PRIMARY_BUTTON =
  'inline-flex h-9 items-center gap-2 rounded-md bg-healthcare-primary px-4 text-sm font-semibold text-healthcare-on-fill shadow-raised-sm hover:bg-healthcare-primary-hover disabled:opacity-50 dark:bg-healthcare-primary-dark dark:text-healthcare-on-fill-dark dark:hover:bg-healthcare-primary-hover-dark';

function errorMessages(error: unknown): Record<string, string> {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { errors?: Record<string, string[]>; message?: string } | undefined;
    if (data?.errors) {
      return Object.fromEntries(Object.entries(data.errors).map(([field, messages]) => [field, messages[0] ?? 'Invalid value.']));
    }
    if (error.response?.status === 403) {
      return { form: 'You do not have permission to change branding.' };
    }
    if (error.response?.status === 429) {
      return { form: 'Too many changes in a short time. Wait a minute and try again.' };
    }
  }

  return { form: 'The change was not saved. Check your connection and try again.' };
}

export default function Branding({ organizations, facilities, profiles, limits, canManage }: BrandingPageProps) {
  const [organizationId, setOrganizationId] = useState<number | null>(organizations[0]?.id ?? null);
  const [facilityId, setFacilityId] = useState<number | null>(null);
  const profile = useMemo(
    () => profiles.find((candidate) => candidate.organizationId === organizationId && candidate.facilityId === facilityId) ?? null,
    [profiles, organizationId, facilityId],
  );
  const scopeFacilities = useMemo(
    () => facilities.filter((facility) => facility.organizationId === organizationId),
    [facilities, organizationId],
  );

  const [displayName, setDisplayName] = useState('');
  const [brandColor, setBrandColor] = useState('');
  const [secondaryColor, setSecondaryColor] = useState('');
  const [files, setFiles] = useState<Partial<Record<Slot, File>>>({});
  const [removed, setRemoved] = useState<Partial<Record<Slot, boolean>>>({});
  const [derived, setDerived] = useState<DerivedAccent | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [wideLogo, setWideLogo] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // Load the stored profile whenever the scope (or the stored data) changes.
  useEffect(() => {
    setDisplayName(profile?.displayName ?? '');
    setBrandColor(profile?.brandColor ?? '');
    setSecondaryColor(profile?.secondaryColor ?? '');
    setFiles({});
    setRemoved({});
    setDerived(profile?.derived ?? null);
    setErrors({});
    setConfirmingReset(false);
    setWideLogo(false);
    formRef.current?.reset();
  }, [profile]);

  // Ask the server how the colour will be used. The rules live there only.
  useEffect(() => {
    if (brandColor !== '' && !isHexColor(brandColor)) {
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      axios
        .post<DerivedAccent>('/admin/branding/preview', { brand_color: brandColor === '' ? null : brandColor }, { signal: controller.signal })
        .then((response) => setDerived(response.data))
        .catch((error: unknown) => {
          if (!axios.isCancel(error)) {
            setErrors((current) => ({ ...current, preview: 'The colour preview is unavailable right now.' }));
          }
        });
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [brandColor]);

  const previewUrls = useMemo(() => {
    const urls: Partial<Record<Slot, string>> = {};
    for (const { slot } of SLOTS) {
      const file = files[slot];
      if (file) {
        urls[slot] = URL.createObjectURL(file);
      }
    }
    return urls;
  }, [files]);
  useEffect(() => () => Object.values(previewUrls).forEach((url) => url && URL.revokeObjectURL(url)), [previewUrls]);

  const logoSource = (slot: Slot, key: keyof Profile['logos']): string | null =>
    previewUrls[slot] ?? (removed[slot] ? null : profile?.logos[key] ?? null);
  const logos = { light: logoSource('logo_light', 'light'), dark: logoSource('logo_dark', 'dark'), mark: logoSource('mark', 'mark') };

  const onFile = (slot: Slot) => (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setSaved(false);
    setFiles((current) => {
      const next = { ...current };
      if (file) {
        next[slot] = file;
      } else {
        delete next[slot];
      }
      return next;
    });
    if (file) {
      setRemoved((current) => ({ ...current, [slot]: false }));
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (organizationId === null) {
      return;
    }
    setSaving(true);
    setSaved(false);
    setErrors({});

    const body = new FormData();
    body.append('organization_id', String(organizationId));
    if (facilityId !== null) {
      body.append('facility_id', String(facilityId));
    }
    body.append('display_name', displayName);
    body.append('brand_color', brandColor);
    body.append('secondary_color', secondaryColor);
    for (const { slot } of SLOTS) {
      const file = files[slot];
      if (file) {
        body.append(slot, file);
      } else if (removed[slot]) {
        body.append(`remove_${slot}`, '1');
      }
    }

    try {
      await axios.post('/admin/branding', body);
      setSaved(true);
      router.reload();
    } catch (error: unknown) {
      setErrors(errorMessages(error));
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    if (!profile) {
      return;
    }
    setSaving(true);
    setErrors({});
    try {
      await axios.delete(`/admin/branding/${profile.id}`);
      setSaved(false);
      router.reload();
    } catch (error: unknown) {
      setErrors(errorMessages(error));
    } finally {
      setSaving(false);
      setConfirmingReset(false);
    }
  };

  const colourInvalid = brandColor !== '' && !isHexColor(brandColor);
  const secondaryInvalid = secondaryColor !== '' && !isHexColor(secondaryColor);
  const scopeName =
    facilityId === null
      ? organizations.find((organization) => organization.id === organizationId)?.name ?? 'this organization'
      : scopeFacilities.find((facility) => facility.id === facilityId)?.name ?? 'this facility';

  return (
    <DashboardLayout>
      <Head title="Hospital branding" />
      <PageContentLayout
        title="Hospital branding"
        subtitle="Logo, name and one accent colour. Status colours, charts, buttons and text never change."
        headerContent={null}
      >
        {organizations.length === 0 ? (
          <Surface className="p-6">
            <p className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              No organization is set up yet. Add one in Enterprise Setup, then return here.
            </p>
          </Surface>
        ) : (
          <div className="grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <Surface className="p-5">
              <form ref={formRef} onSubmit={submit} className="space-y-5" noValidate>
                <fieldset disabled={!canManage || saving} className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="brand-organization" className={LABEL}>Organization</label>
                      <select
                        id="brand-organization"
                        className="mt-1 w-full"
                        value={organizationId ?? ''}
                        onChange={(event) => {
                          setOrganizationId(Number(event.target.value));
                          setFacilityId(null);
                        }}
                      >
                        {organizations.map((organization) => (
                          <option key={organization.id} value={organization.id}>{organization.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="brand-facility" className={LABEL}>Applies to</label>
                      <select
                        id="brand-facility"
                        className="mt-1 w-full"
                        value={facilityId ?? ''}
                        onChange={(event) => setFacilityId(event.target.value === '' ? null : Number(event.target.value))}
                      >
                        <option value="">Whole organization</option>
                        {scopeFacilities.map((facility) => (
                          <option key={facility.id} value={facility.id}>{facility.name} only</option>
                        ))}
                      </select>
                      <p className={HINT}>A facility setting overrides the organization's for that facility.</p>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="brand-name" className={LABEL}>Name shown with the logo</label>
                    <input
                      id="brand-name"
                      type="text"
                      maxLength={120}
                      className="mt-1 w-full"
                      value={displayName}
                      onChange={(event) => { setDisplayName(event.target.value); setSaved(false); }}
                      aria-describedby={errors.display_name ? 'brand-name-error' : undefined}
                    />
                    {errors.display_name && <p id="brand-name-error" className="mt-1 text-xs text-healthcare-critical dark:text-healthcare-critical-dark">{errors.display_name}</p>}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <ColourField
                      id="brand-colour"
                      label="Brand colour"
                      value={brandColor}
                      onChange={(value) => { setBrandColor(value); setSaved(false); }}
                      invalid={colourInvalid}
                      error={errors.brand_color}
                    />
                    <ColourField
                      id="brand-secondary"
                      label="Second colour (optional)"
                      value={secondaryColor}
                      onChange={(value) => { setSecondaryColor(value); setSaved(false); }}
                      invalid={secondaryInvalid}
                      error={errors.secondary_color}
                      hint="Stored for report headers. Not used in the app shell."
                    />
                  </div>

                  {SLOTS.map(({ slot, key, label, hint }) => (
                    <div key={slot}>
                      <span id={`brand-${slot}-label`} className={LABEL}>{label}</span>
                      <div className="mt-1 flex items-center gap-3">
                        {/* The native picker is kept for keyboard and screen readers; the label is its visible button. */}
                        <input
                          id={`brand-${slot}`}
                          type="file"
                          accept={ACCEPT}
                          onChange={onFile(slot)}
                          className="peer sr-only"
                          aria-labelledby={`brand-${slot}-label`}
                          aria-describedby={`brand-${slot}-hint`}
                        />
                        <label
                          htmlFor={`brand-${slot}`}
                          className={`${SECONDARY_BUTTON} cursor-pointer peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--focus)] peer-disabled:cursor-not-allowed peer-disabled:opacity-50`}
                        >
                          <Upload className="h-4 w-4" aria-hidden="true" />
                          Choose file
                        </label>
                        <span className="min-w-0 truncate text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          {files[slot]?.name ?? (profile?.logos[key] && !removed[slot] ? 'Current file in use' : 'No file chosen')}
                        </span>
                      </div>
                      <p id={`brand-${slot}-hint`} className={HINT}>{hint}</p>
                      {errors[slot] && (
                        <p role="alert" className="mt-1 text-xs text-healthcare-critical dark:text-healthcare-critical-dark">{errors[slot]}</p>
                      )}
                      {profile?.logos[key] && !files[slot] && (
                        <label className="mt-2 flex items-center gap-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          <input
                            type="checkbox"
                            className="h-4 w-4 flex-shrink-0 p-0"
                            checked={removed[slot] === true}
                            onChange={(event) => { setRemoved((current) => ({ ...current, [slot]: event.target.checked })); setSaved(false); }}
                          />
                          Remove the current file
                        </label>
                      )}
                    </div>
                  ))}
                  <p className={HINT}>
                    SVG, PNG, JPEG or WebP. SVG up to {Math.round(limits.svgBytes / 1024)} KB, other images up to {Math.round(limits.rasterBytes / 1048576)} MB and {limits.maxDimension} pixels a side. SVG files are cleaned of scripts and outside references when saved.
                  </p>
                </fieldset>

                {errors.form && (
                  <p role="alert" className="flex items-start gap-2 text-sm text-healthcare-critical dark:text-healthcare-critical-dark">
                    <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
                    {errors.form}
                  </p>
                )}

                {canManage ? (
                  <div className="flex flex-wrap items-center gap-3 border-t border-healthcare-border pt-4 dark:border-healthcare-border-dark">
                    <button type="submit" className={PRIMARY_BUTTON} disabled={saving || colourInvalid || secondaryInvalid}>
                      <Save className="h-4 w-4" aria-hidden="true" />
                      {saving ? 'Saving' : 'Save branding'}
                    </button>
                    {profile && !confirmingReset && (
                      <button type="button" className={SECONDARY_BUTTON} disabled={saving} onClick={() => setConfirmingReset(true)}>
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        Reset to Zephyrus default
                      </button>
                    )}
                    {profile && confirmingReset && (
                      <span className="flex flex-wrap items-center gap-2 text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                        Remove branding for {scopeName}?
                        <button type="button" className={SECONDARY_BUTTON} disabled={saving} onClick={reset}>Yes, reset</button>
                        <button type="button" className={SECONDARY_BUTTON} disabled={saving} onClick={() => setConfirmingReset(false)}>Keep it</button>
                      </span>
                    )}
                    <span role="status" className="text-sm text-healthcare-success dark:text-healthcare-success-dark">
                      {saved && (
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          Saved
                        </span>
                      )}
                    </span>
                  </div>
                ) : (
                  <p className="border-t border-healthcare-border pt-4 text-sm text-healthcare-text-secondary dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark">
                    You can view branding. Changing it needs the enterprise setup permission.
                  </p>
                )}
              </form>
            </Surface>

            <div className="space-y-4">
              <Surface className="p-5">
                <h2 className="text-lg font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">Preview</h2>
                <p className={HINT}>How {scopeName} will look once saved. Nothing changes until you save.</p>
                <div className="mt-4 grid gap-4 lg:grid-cols-2">
                  {(['dark', 'light'] as const).map((theme) => (
                    <ThemePreview
                      key={theme}
                      theme={theme}
                      accent={derived && brandColor !== '' ? derived[theme] : null}
                      logo={theme === 'dark' ? logos.dark ?? logos.light ?? logos.mark : logos.light ?? logos.dark ?? logos.mark}
                      name={displayName}
                      minContrast={limits.minContrast}
                      onLogoRatio={theme === 'dark' ? (ratio) => setWideLogo(ratio > WIDE_LOGO_RATIO) : undefined}
                    />
                  ))}
                </div>
              </Surface>

              <Surface className="p-5">
                <h2 className="text-lg font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">Checks</h2>
                {errors.preview && <p className="mt-2 text-sm text-healthcare-warning dark:text-healthcare-warning-dark">{errors.preview}</p>}
                <ul className="mt-3 space-y-2 text-sm">
                  {(derived?.warnings ?? []).map((warning) => (
                    <li key={`${warning.code}-${warning.theme}`} className="flex items-start gap-2 text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                      <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-healthcare-warning dark:text-healthcare-warning-dark" aria-hidden="true" />
                      <span><span className="font-semibold">Note: </span>{warning.message}</span>
                    </li>
                  ))}
                  {logos.light === null && logos.dark === null && logos.mark === null && (
                    <li className="flex items-start gap-2 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                      <ImageOff className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
                      No logo yet. The name is shown as text beside the Zephyrus mark.
                    </li>
                  )}
                  {wideLogo && logos.mark === null && (logos.light !== null || logos.dark !== null) && (
                    <li className="flex items-start gap-2 text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                      <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-healthcare-warning dark:text-healthcare-warning-dark" aria-hidden="true" />
                      <span><span className="font-semibold">Note: </span>This logo is very wide, so it is scaled down to fit the top bar and may be hard to read. A shorter logo or a compact mark will read better.</span>
                    </li>
                  )}
                  {(logos.light === null) !== (logos.dark === null) && (
                    <li className="flex items-start gap-2 text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                      <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-healthcare-warning dark:text-healthcare-warning-dark" aria-hidden="true" />
                      <span><span className="font-semibold">Note: </span>Only one logo variant is set, so it is used on both themes. Check that it reads on both previews.</span>
                    </li>
                  )}
                  {(derived?.warnings ?? []).length === 0 && brandColor !== '' && !colourInvalid && (
                    <li className="flex items-start gap-2 text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-healthcare-success dark:text-healthcare-success-dark" aria-hidden="true" />
                      The colour is used as given on both themes.
                    </li>
                  )}
                </ul>
                <p className={`${HINT} mt-4`}>
                  The brand appears in the top-bar logo area, on sign-in, as the line under the top bar, as the marker under the current section, and in report headers. It does not appear anywhere else.
                </p>
              </Surface>
            </div>
          </div>
        )}
      </PageContentLayout>
    </DashboardLayout>
  );
}

function ColourField({
  id, label, value, onChange, invalid, error, hint,
}: {
  id: string; label: string; value: string; onChange: (value: string) => void; invalid: boolean; error?: string; hint?: string;
}) {
  const message = error ?? (invalid ? 'Use six hex digits, for example #1f3a93.' : null);

  return (
    <div>
      <label htmlFor={id} className={LABEL}>{label}</label>
      <div className="mt-1 flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} picker`}
          className="h-9 w-12 flex-shrink-0 cursor-pointer p-1"
          value={isHexColor(value) ? value : '#637f9e'}
          onChange={(event) => onChange(event.target.value)}
        />
        <input
          id={id}
          type="text"
          inputMode="text"
          placeholder="#1f3a93"
          maxLength={7}
          className="w-full font-mono"
          value={value}
          onChange={(event) => onChange(event.target.value.trim())}
          aria-invalid={message !== null}
          aria-describedby={message !== null ? `${id}-error` : hint ? `${id}-hint` : undefined}
        />
      </div>
      {message !== null ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-healthcare-critical dark:text-healthcare-critical-dark">{message}</p>
      ) : (
        hint && <p id={`${id}-hint`} className={HINT}>{hint}</p>
      )}
    </div>
  );
}

function ThemePreview({
  theme, accent, logo, name, minContrast, onLogoRatio,
}: {
  theme: BrandTheme;
  accent: DerivedAccent['dark'] | null;
  logo: string | null;
  name: string;
  minContrast: number;
  onLogoRatio?: (ratio: number) => void;
}) {
  const tokens = PREVIEW[theme];
  const line = accent?.accent ?? (theme === 'dark' ? '#38bdf8' : '#006397');

  return (
    <figure className="overflow-hidden rounded-lg border border-healthcare-border dark:border-healthcare-border-dark">
      <div style={{ background: tokens.canvas, color: tokens.text }}>
        <div
          className="flex h-12 items-center gap-3 px-3"
          style={{ background: tokens.surface, borderBottom: `2px solid ${line}` }}
        >
          <img src="/images/zephyrus-icon.png" alt="" aria-hidden="true" className="h-6 w-6 object-contain" />
          <span className="text-sm font-semibold">Zephyrus</span>
          <span aria-hidden="true" className="h-5 w-px" style={{ background: tokens.border }} />
          {logo !== null ? (
            <img
              src={logo}
              alt=""
              className="h-6 w-auto max-w-[140px] object-contain object-left"
              onLoad={(event) => {
                const { naturalWidth, naturalHeight } = event.currentTarget;
                if (naturalHeight > 0) {
                  onLogoRatio?.(naturalWidth / naturalHeight);
                }
              }}
            />
          ) : (
            <span className="truncate text-xs font-medium" style={{ color: tokens.muted }}>{name || 'Hospital name'}</span>
          )}
        </div>
        <div className="flex justify-center px-3 py-4">
          <div
            className="inline-flex gap-1 rounded-full p-1"
            style={{ background: tokens.well, border: `1px solid ${tokens.border}` }}
          >
            <span
              className="relative rounded-full px-3 py-1 text-xs font-medium"
              style={{ background: tokens.surface, border: `1px solid ${tokens.control}` }}
            >
              Cockpit
              <span aria-hidden="true" className="absolute inset-x-3 bottom-0.5 h-0.5 rounded-full" style={{ background: line }} />
            </span>
            <span className="px-3 py-1 text-xs font-medium" style={{ color: tokens.muted }}>Workspaces</span>
          </div>
        </div>
      </div>
      <figcaption className="space-y-0.5 border-t border-healthcare-border bg-healthcare-surface p-3 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark">
        <div className="font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{tokens.label}</div>
        <div className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
          {accent ? ORIGIN_LABEL[accent.origin] : ORIGIN_LABEL.default}
        </div>
        {accent && (
          <div className="font-mono tabular-nums text-healthcare-text-muted dark:text-healthcare-text-muted-dark">
            {accent.accent} · contrast {accent.contrast.toFixed(1)} to 1 (needs {minContrast.toFixed(0)})
          </div>
        )}
      </figcaption>
    </figure>
  );
}
