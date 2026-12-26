import React, { useMemo, useState } from 'react';
import { SystemSettings } from '../../types';
import {
  FieldLabel,
  SegmentedControl,
  SettingRow,
  SettingsCard,
  StatusText,
  ToggleSwitch,
  secondaryBtnClass
} from './shared';
import { Check, Minus, Monitor, Moon, RotateCcw, Sun, Plus } from 'lucide-react';

interface AppearanceSectionProps {
  settings: SystemSettings;
  onChange: <K extends keyof SystemSettings>(field: K, value: SystemSettings[K]) => void;
  lang: 'ar' | 'en';
}

type FontCategory = 'all' | 'modern' | 'corporate' | 'editorial';

interface FontOption {
  id: string;
  name: string;
  labelAr: string;
  category: Exclude<FontCategory, 'all'>;
  family: string;
  sampleAr: string;
  sampleEn: string;
}

const FONT_CATALOG: FontOption[] = [
  { id: 'ibm-plex', name: 'IBM Plex Sans Arabic', labelAr: 'آي بي إم بلكس', category: 'corporate', family: "'IBM Plex Sans Arabic', 'Cairo', sans-serif", sampleAr: 'دقة مؤسسية عالية الوضوح', sampleEn: 'Clean enterprise clarity' },
  { id: 'alexandria', name: 'Alexandria', labelAr: 'الإسكندرية', category: 'modern', family: "'Alexandria', 'Cairo', sans-serif", sampleAr: 'خط عصري متوازن للعناوين', sampleEn: 'Modern geometric display' },
  { id: 'cairo', name: 'Cairo', labelAr: 'القاهرة', category: 'corporate', family: "'Cairo', 'Tajawal', sans-serif", sampleAr: 'إدارة التأمين والمالية باحتراف', sampleEn: 'Balanced Arabic & Latin' },
  { id: 'tajawal', name: 'Tajawal', labelAr: 'تجوّل', category: 'modern', family: "'Tajawal', sans-serif", sampleAr: 'انسيابي ومريح في القراءة اليومية', sampleEn: 'Smooth minimalist sans' },
  { id: 'readex', name: 'Readex Pro', labelAr: 'ريدكس برو', category: 'modern', family: "'Readex Pro', sans-serif", sampleAr: 'مصمم خصيصاً لشاشات الأعمال', sampleEn: 'Built for crisp dashboards' },
  { id: 'noto-kufi', name: 'Noto Kufi Arabic', labelAr: 'نوتو كوفي', category: 'corporate', family: "'Noto Kufi Arabic', sans-serif", sampleAr: 'رسمي ومناسب للتقارير الإدارية', sampleEn: 'Formal structured kufi' },
  { id: 'almarai', name: 'Almarai', labelAr: 'المراعي', category: 'corporate', family: "'Almarai', sans-serif", sampleAr: 'وضوح ممتاز في الجداول والأرقام', sampleEn: 'Sharp table legibility' },
  { id: 'changa', name: 'Changa', labelAr: 'شانجا', category: 'modern', family: "'Changa', sans-serif", sampleAr: 'طابع هندسي حديث وقوي', sampleEn: 'Bold architectural feel' },
  { id: 'rubik', name: 'Rubik', labelAr: 'روبيك', category: 'modern', family: "'Rubik', 'Cairo', sans-serif", sampleAr: 'ناعم ومعاصر للواجهات التفاعلية', sampleEn: 'Friendly rounded geometry' },
  { id: 'el-messiri', name: 'El Messiri', labelAr: 'المسيري', category: 'editorial', family: "'El Messiri', sans-serif", sampleAr: 'لمسة عربية راقية للعناوين', sampleEn: 'Refined editorial elegance' },
  { id: 'amiri', name: 'Amiri', labelAr: 'أميري', category: 'editorial', family: "'Amiri', serif", sampleAr: 'أصالة النسخ الكلاسيكي الفاخر', sampleEn: 'Classic calligraphic serif' },
  { id: 'noto-naskh', name: 'Noto Naskh Arabic', labelAr: 'نوتو نسخ', category: 'editorial', family: "'Noto Naskh Arabic', serif", sampleAr: 'ممتاز للوثائق والخطابات الرسمية', sampleEn: 'Formal document prose' },
  { id: 'pt-bold', name: 'PT Bold Heading', labelAr: 'بي تي للعناوين', category: 'editorial', family: "'PT Bold Heading', 'Cairo', sans-serif", sampleAr: 'عنوان بارز بطابع مؤسسي', sampleEn: 'Distinct headline accent' }
];

interface ThemePreset {
  id: string;
  nameAr: string;
  nameEn: string;
  primary: string;
  secondary: string;
  sidebar: string;
  canvas: string;
}

const THEME_PRESETS: ThemePreset[] = [
  { id: 'indigo', nameAr: 'أزرق تنفيذي', nameEn: 'Executive Indigo', primary: '#4f46e5', secondary: '#0ea5e9', sidebar: '#0b1221', canvas: '#f8fafc' },
  { id: 'qatar', nameAr: 'عنابي قطري', nameEn: 'Qatari Maroon', primary: '#8a1538', secondary: '#b45309', sidebar: '#1f0a12', canvas: '#faf8f9' },
  { id: 'gulf-navy', nameAr: 'كحلي خليجي', nameEn: 'Gulf Navy', primary: '#0f4c81', secondary: '#0284c7', sidebar: '#081b2e', canvas: '#f6f9fc' },
  { id: 'emerald', nameAr: 'زمردي مؤسسي', nameEn: 'Emerald Trust', primary: '#047857', secondary: '#0d9488', sidebar: '#071c17', canvas: '#f6faf9' },
  { id: 'obsidian-gold', nameAr: 'ذهبي فاخر', nameEn: 'Obsidian Gold', primary: '#b45309', secondary: '#d97706', sidebar: '#111113', canvas: '#faf9f7' },
  { id: 'teal', nameAr: 'فيروزي عصري', nameEn: 'Modern Teal', primary: '#0f766e', secondary: '#2563eb', sidebar: '#0a1f24', canvas: '#f7fbfb' },
  { id: 'royal-plum', nameAr: 'أرجواني ملكي', nameEn: 'Royal Plum', primary: '#6d28d9', secondary: '#0891b2', sidebar: '#130c24', canvas: '#f9f8fc' },
  { id: 'slate', nameAr: 'رمادي كلاسيكي', nameEn: 'Classic Slate', primary: '#334155', secondary: '#0284c7', sidebar: '#0f172a', canvas: '#f8fafc' }
];

// Real WCAG 2.1 contrast ratio against white (#ffffff)
const hexToLuminance = (hex: string): number | null => {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const rgb = [0, 2, 4].map(i => {
    const c = parseInt(clean.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
};

const getWhiteContrast = (hex: string): number | null => {
  const lum = hexToLuminance(hex);
  if (lum === null) return null;
  return (1.05) / (lum + 0.05);
};

const isValidHex = (val: string) => /^#[0-9a-fA-F]{6}$/.test(val.trim());

const AppearanceSection: React.FC<AppearanceSectionProps> = ({ settings, onChange, lang }) => {
  const isRTL = lang === 'ar';
  const [fontTarget, setFontTarget] = useState<'body' | 'heading'>('body');
  const [fontCategory, setFontCategory] = useState<FontCategory>('all');

  const filteredFonts = useMemo(
    () => (fontCategory === 'all' ? FONT_CATALOG : FONT_CATALOG.filter(f => f.category === fontCategory)),
    [fontCategory]
  );

  const primaryContrast = useMemo(
    () => getWhiteContrast(settings.primaryColor || '#4f46e5'),
    [settings.primaryColor]
  );

  const previewRadiusMap: Record<string, string> = {
    none: '0px',
    sm: '6px',
    md: '12px',
    lg: '18px',
    full: '22px'
  };
  const previewRadius = previewRadiusMap[settings.borderRadius || 'md'] || '12px';
  const isDarkPreview = settings.themeMode === 'dark';
  const previewSidebarBg =
    settings.sidebarStyle === 'tinted'
      ? `linear-gradient(180deg, ${settings.sidebarColor || '#0b1221'} 0%, ${settings.primaryColor || '#4f46e5'}55 100%)`
      : settings.sidebarStyle === 'minimal'
      ? '#0f172a'
      : settings.sidebarColor || '#0b1221';

  const applyPreset = (preset: ThemePreset) => {
    onChange('colorPresetId', preset.id);
    onChange('primaryColor', preset.primary);
    onChange('secondaryColor', preset.secondary);
    onChange('sidebarColor', preset.sidebar);
    onChange('mainBackgroundColor', preset.canvas);
  };

  const resetAppearance = () => {
    applyPreset(THEME_PRESETS[0]);
    onChange('fontFamily', "'IBM Plex Sans Arabic', 'Cairo', sans-serif");
    onChange('headingFontFamily', "'Alexandria', 'Cairo', sans-serif");
    onChange('fontWeightBase', '400');
    onChange('globalFontScale', 1);
    onChange('lineHeightScale', 1.55);
    onChange('letterSpacing', 'normal');
    onChange('borderRadius', 'md');
    onChange('cardStyle', 'bordered');
    onChange('sidebarStyle', 'solid');
    onChange('layoutDensity', 'comfortable');
    onChange('tableBorderOpacity', 0.1);
    onChange('animationsEnabled', true);
  };

  const selectedFontFamily =
    fontTarget === 'heading'
      ? settings.headingFontFamily || settings.fontFamily
      : settings.fontFamily;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div className="xl:col-span-8 space-y-6">
        {/* 1. Theme Polarity & Curated Palettes */}
        <SettingsCard
          title={isRTL ? 'السمة اللونية والباليتات الاحترافية' : 'Theme & Curated Palettes'}
          description={
            isRTL
              ? 'اختر من 8 هويات لونية متناسقة جاهزة أو خصّص كل لون بدقة مع فحص التباين.'
              : 'Pick from 8 curated enterprise palettes or fine-tune custom colors with contrast verification.'
          }
          action={
            <button type="button" onClick={resetAppearance} className={secondaryBtnClass}>
              <RotateCcw size={13} />
              <span>{isRTL ? 'إعادة ضبط المظهر' : 'Reset Style'}</span>
            </button>
          }
        >
          <div className="space-y-6">
            <SettingRow
              label={isRTL ? 'وضع السمة' : 'Color Mode'}
              description={isRTL ? 'فاتح أو داكن أو مطابق لإعداد نظام التشغيل.' : 'Light, dark, or synced with your OS preference.'}
            >
              <SegmentedControl
                value={settings.themeMode || 'light'}
                onChange={v => onChange('themeMode', v as SystemSettings['themeMode'])}
                options={[
                  { id: 'light', label: isRTL ? 'فاتح' : 'Light', icon: <Sun size={13} /> },
                  { id: 'dark', label: isRTL ? 'داكن' : 'Dark', icon: <Moon size={13} /> },
                  { id: 'system', label: isRTL ? 'النظام' : 'System', icon: <Monitor size={13} /> }
                ]}
              />
            </SettingRow>

            <div className="space-y-3">
              <FieldLabel>{isRTL ? 'هويات لونية متكاملة' : 'Preset Color Themes'}</FieldLabel>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {THEME_PRESETS.map(preset => {
                  const active =
                    settings.colorPresetId === preset.id ||
                    (settings.primaryColor?.toLowerCase() === preset.primary.toLowerCase() &&
                      settings.sidebarColor?.toLowerCase() === preset.sidebar.toLowerCase());
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      className={`p-3 rounded-lg border text-start transition-colors ${
                        active
                          ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-2">
                        <span className="h-4 flex-1 rounded-sm" style={{ backgroundColor: preset.primary }} />
                        <span className="h-4 w-4 rounded-sm" style={{ backgroundColor: preset.secondary }} />
                        <span className="h-4 w-4 rounded-sm" style={{ backgroundColor: preset.sidebar }} />
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {isRTL ? preset.nameAr : preset.nameEn}
                        </span>
                        {active && <Check size={13} className="text-indigo-600 dark:text-indigo-400 shrink-0" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {isRTL ? 'تخصيص الألوان يدوياً' : 'Custom Color Values'}
                </span>
                {primaryContrast !== null && (
                  <StatusText tone={primaryContrast >= 4.5 ? 'success' : 'warning'}>
                    {isRTL ? 'تباين النص الأبيض' : 'White text contrast'}:{' '}
                    <span className="font-mono tabular-nums">{primaryContrast.toFixed(1)}:1</span>{' '}
                    {primaryContrast >= 4.5 ? '(AA)' : (isRTL ? '(يفضل أغمق)' : '(try darker)')}
                  </StatusText>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {[
                  { key: 'primaryColor' as const, label: isRTL ? 'اللون الرئيسي' : 'Primary', fallback: '#4f46e5' },
                  { key: 'secondaryColor' as const, label: isRTL ? 'اللون الثانوي' : 'Secondary', fallback: '#0ea5e9' },
                  { key: 'sidebarColor' as const, label: isRTL ? 'القائمة الجانبية' : 'Sidebar', fallback: '#0b1221' },
                  { key: 'mainBackgroundColor' as const, label: isRTL ? 'خلفية الواجهة' : 'Canvas', fallback: '#f8fafc' }
                ].map(item => {
                  const val = (settings[item.key] as string) || item.fallback;
                  const safeSwatch = isValidHex(val) ? val : item.fallback;
                  return (
                    <div
                      key={item.key}
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2"
                    >
                      <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {item.label}
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          aria-label={item.label}
                          value={safeSwatch}
                          onChange={e => {
                            onChange(item.key, e.target.value);
                            if (item.key === 'primaryColor') onChange('colorPresetId', 'custom');
                          }}
                          className="w-8 h-8 rounded-md cursor-pointer border border-slate-200 dark:border-slate-700 bg-transparent p-0.5 shrink-0"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={val}
                          maxLength={7}
                          onChange={e => {
                            onChange(item.key, e.target.value);
                            if (item.key === 'primaryColor') onChange('colorPresetId', 'custom');
                          }}
                          className="w-full min-w-0 px-2 py-1 text-xs font-mono uppercase rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </SettingsCard>

        {/* 2. Typography Studio (13 Arabic & Latin Fonts + Pairing) */}
        <SettingsCard
          title={isRTL ? 'مكتبة الخطوط وتنسيق النصوص' : 'Typography & Font Pairing Studio'}
          description={
            isRTL
              ? '13 خطاً عربياً ولاتينياً احترافياً مع إمكانية تعيين خط مختلف للعناوين عن النصوص.'
              : '13 Arabic and Latin fonts with independent heading and body font pairing.'
          }
        >
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SegmentedControl
                value={fontTarget}
                onChange={v => setFontTarget(v as 'body' | 'heading')}
                options={[
                  { id: 'body', label: isRTL ? 'خط النصوص الأساسية' : 'Body Font' },
                  { id: 'heading', label: isRTL ? 'خط العناوين' : 'Heading Font' }
                ]}
              />
              <SegmentedControl
                value={fontCategory}
                onChange={v => setFontCategory(v as FontCategory)}
                options={[
                  { id: 'all', label: isRTL ? 'الكل (13)' : 'All (13)' },
                  { id: 'corporate', label: isRTL ? 'مؤسسي' : 'Corporate' },
                  { id: 'modern', label: isRTL ? 'عصري' : 'Modern' },
                  { id: 'editorial', label: isRTL ? 'كلاسيكي' : 'Editorial' }
                ]}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredFonts.map(font => {
                const active = selectedFontFamily === font.family;
                return (
                  <button
                    key={font.id}
                    type="button"
                    onClick={() =>
                      onChange(fontTarget === 'heading' ? 'headingFontFamily' : 'fontFamily', font.family)
                    }
                    style={{ fontFamily: font.family }}
                    className={`p-3.5 rounded-lg border text-start transition-colors ${
                      active
                        ? 'border-indigo-600 bg-indigo-50/60 dark:bg-indigo-950/40'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {isRTL ? font.labelAr : font.name}
                      </span>
                      {active && <Check size={14} className="text-indigo-600 dark:text-indigo-400 shrink-0" />}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed truncate">
                      {isRTL ? font.sampleAr : font.sampleEn}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1.5 font-sans">
                      {font.name}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 pt-2">
              <SettingRow
                label={isRTL ? 'حجم الخط الكلي' : 'Global Font Scale'}
                description={isRTL ? 'يتحكم بحجم القراءة في جميع شاشات النظام.' : 'Scales text across the entire workspace.'}
              >
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease font scale"
                    onClick={() => onChange('globalFontScale', Math.max(0.8, Number(((settings.globalFontScale || 1) - 0.05).toFixed(2))))}
                    className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Minus size={14} />
                  </button>
                  <span className="w-14 text-center font-mono text-sm font-bold tabular-nums text-slate-800 dark:text-slate-200">
                    {Math.round((settings.globalFontScale || 1) * 100)}%
                  </span>
                  <button
                    type="button"
                    aria-label="Increase font scale"
                    onClick={() => onChange('globalFontScale', Math.min(1.35, Number(((settings.globalFontScale || 1) + 0.05).toFixed(2))))}
                    className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </SettingRow>

              <SettingRow
                label={isRTL ? 'وزن الخط الأساسي' : 'Base Font Weight'}
              >
                <SegmentedControl
                  value={settings.fontWeightBase || '400'}
                  onChange={v => onChange('fontWeightBase', v as SystemSettings['fontWeightBase'])}
                  options={[
                    { id: '400', label: isRTL ? 'عادي' : 'Regular' },
                    { id: '500', label: isRTL ? 'متوسط' : 'Medium' },
                    { id: '600', label: isRTL ? 'شبه عريض' : 'SemiBold' },
                    { id: '700', label: isRTL ? 'عريض' : 'Bold' }
                  ]}
                />
              </SettingRow>

              <SettingRow
                label={isRTL ? 'تباعد الأسطر' : 'Line Height'}
              >
                <div className="flex items-center gap-3 w-48">
                  <input
                    type="range"
                    min={1.3}
                    max={1.9}
                    step={0.05}
                    value={settings.lineHeightScale || 1.55}
                    onChange={e => onChange('lineHeightScale', parseFloat(e.target.value))}
                    className="flex-1 accent-indigo-600 cursor-pointer"
                  />
                  <span className="font-mono text-xs font-semibold tabular-nums w-10 text-end text-slate-700 dark:text-slate-300">
                    {(settings.lineHeightScale || 1.55).toFixed(2)}
                  </span>
                </div>
              </SettingRow>

              <SettingRow
                label={isRTL ? 'تباعد الأحرف' : 'Letter Spacing'}
              >
                <SegmentedControl
                  value={settings.letterSpacing || 'normal'}
                  onChange={v => onChange('letterSpacing', v as SystemSettings['letterSpacing'])}
                  options={[
                    { id: 'tight', label: isRTL ? 'متقارب' : 'Tight' },
                    { id: 'normal', label: isRTL ? 'قياسي' : 'Normal' },
                    { id: 'wide', label: isRTL ? 'واسع' : 'Wide' }
                  ]}
                />
              </SettingRow>
            </div>
          </div>
        </SettingsCard>

        {/* 3. Interface & Surface Formatting */}
        <SettingsCard
          title={isRTL ? 'تنسيق الواجهة والأسطح' : 'Interface & Surface Styling'}
          description={
            isRTL
              ? 'ضبط مظهر القائمة الجانبية، البطاقات، الزوايا، الكثافة، والحدود.'
              : 'Fine-tune sidebar finish, cards, radii, spacing density, and table borders.'
          }
        >
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <SettingRow
              label={isRTL ? 'نمط الشريط الجانبي' : 'Sidebar Finish'}
            >
              <SegmentedControl
                value={settings.sidebarStyle || 'solid'}
                onChange={v => onChange('sidebarStyle', v as SystemSettings['sidebarStyle'])}
                options={[
                  { id: 'solid', label: isRTL ? 'صلب' : 'Solid' },
                  { id: 'tinted', label: isRTL ? 'متدرج' : 'Tinted' },
                  { id: 'minimal', label: isRTL ? 'كلاسيكي' : 'Minimal' }
                ]}
              />
            </SettingRow>

            <SettingRow
              label={isRTL ? 'نمط البطاقات' : 'Card Surface Style'}
            >
              <SegmentedControl
                value={settings.cardStyle || 'bordered'}
                onChange={v => onChange('cardStyle', v as SystemSettings['cardStyle'])}
                options={[
                  { id: 'bordered', label: isRTL ? 'بإطار' : 'Bordered' },
                  { id: 'elevated', label: isRTL ? 'بارز بظل' : 'Elevated' },
                  { id: 'flat', label: isRTL ? 'مسطح' : 'Flat' }
                ]}
              />
            </SettingRow>

            <SettingRow
              label={isRTL ? 'كثافة العرض' : 'Layout Density'}
            >
              <SegmentedControl
                value={settings.layoutDensity || 'comfortable'}
                onChange={v => onChange('layoutDensity', v as SystemSettings['layoutDensity'])}
                options={[
                  { id: 'comfortable', label: isRTL ? 'مريح' : 'Comfortable' },
                  { id: 'compact', label: isRTL ? 'مدمج' : 'Compact' }
                ]}
              />
            </SettingRow>

            <SettingRow
              label={isRTL ? 'انحناء الزوايا' : 'Corner Radius'}
            >
              <SegmentedControl
                value={settings.borderRadius || 'md'}
                onChange={v => onChange('borderRadius', v as SystemSettings['borderRadius'])}
                options={[
                  { id: 'none', label: isRTL ? 'حاد' : '0' },
                  { id: 'sm', label: 'SM' },
                  { id: 'md', label: 'MD' },
                  { id: 'lg', label: 'LG' },
                  { id: 'full', label: 'XL' }
                ]}
              />
            </SettingRow>

            <SettingRow
              label={isRTL ? 'حجم الشعار في الطباعة' : 'Print Logo Size'}
            >
              <div className="flex items-center gap-3 w-48">
                <input
                  type="range"
                  min={40}
                  max={220}
                  value={settings.logoSize || 100}
                  onChange={e => onChange('logoSize', parseInt(e.target.value, 10))}
                  className="flex-1 accent-indigo-600 cursor-pointer"
                />
                <span className="font-mono text-xs font-semibold tabular-nums w-12 text-end text-slate-700 dark:text-slate-300">
                  {settings.logoSize || 100}px
                </span>
              </div>
            </SettingRow>

            <SettingRow
              label={isRTL ? 'وضوح حدود الجداول' : 'Table Border Opacity'}
            >
              <div className="flex items-center gap-3 w-48">
                <input
                  type="range"
                  min={0.05}
                  max={0.5}
                  step={0.05}
                  value={settings.tableBorderOpacity ?? 0.1}
                  onChange={e => onChange('tableBorderOpacity', parseFloat(e.target.value))}
                  className="flex-1 accent-indigo-600 cursor-pointer"
                />
                <span className="font-mono text-xs font-semibold tabular-nums w-10 text-end text-slate-700 dark:text-slate-300">
                  {Math.round((settings.tableBorderOpacity ?? 0.1) * 100)}%
                </span>
              </div>
            </SettingRow>

            <SettingRow
              label={isRTL ? 'تفعيل الحركات الانتقالية' : 'UI Animations'}
              description={isRTL ? 'يعطّل الحركات لتجربة أهدأ أو أداء أسرع.' : 'Disable for reduced motion or lower-spec devices.'}
            >
              <ToggleSwitch
                checked={settings.animationsEnabled !== false}
                onChange={v => onChange('animationsEnabled', v)}
                label={isRTL ? 'تفعيل الحركات' : 'UI Animations'}
              />
            </SettingRow>
          </div>
        </SettingsCard>
      </div>

      {/* Live Preview Panel */}
      <div className="xl:col-span-4 xl:sticky xl:top-4 space-y-4">
        <SettingsCard
          title={isRTL ? 'المعاينة الحية للواجهة' : 'Live Workspace Preview'}
          description={isRTL ? 'تعكس كل تغيير في الألوان والخطوط فوراً.' : 'Reflects every color, font, and layout change instantly.'}
        >
          <div
            className="overflow-hidden border border-slate-200 dark:border-slate-700 flex min-h-[340px]"
            style={{
              borderRadius: previewRadius,
              fontFamily: settings.fontFamily || "'IBM Plex Sans Arabic', sans-serif",
              fontWeight: settings.fontWeightBase || '400',
              lineHeight: settings.lineHeightScale || 1.55,
              backgroundColor: isDarkPreview ? '#020617' : settings.mainBackgroundColor || '#f8fafc'
            }}
          >
            {/* Preview Sidebar */}
            <div
              className="w-16 shrink-0 p-2.5 flex flex-col items-center gap-2.5"
              style={{ background: previewSidebarBg }}
            >
              <div
                className="w-8 h-8 flex items-center justify-center text-white text-xs font-bold overflow-hidden"
                style={{
                  backgroundColor: settings.primaryColor || '#4f46e5',
                  borderRadius: previewRadius
                }}
              >
                {settings.logoUrl ? (
                  <img src={settings.logoUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-contain bg-white p-0.5" />
                ) : (
                  'Q'
                )}
              </div>
              <div
                className="w-9 h-2.5 rounded-sm"
                style={{ backgroundColor: settings.primaryColor || '#4f46e5' }}
              />
              <div className="w-9 h-2 rounded-sm bg-white/25" />
              <div className="w-9 h-2 rounded-sm bg-white/15" />
              <div className="w-9 h-2 rounded-sm bg-white/15" />
            </div>

            {/* Preview Main Workspace */}
            <div className="flex-1 p-3.5 space-y-3 min-w-0">
              {/* Mini Card */}
              <div
                className={
                  settings.cardStyle === 'elevated'
                    ? 'p-3.5 shadow-md'
                    : settings.cardStyle === 'flat'
                    ? 'p-3.5'
                    : 'p-3.5 border'
                }
                style={{
                  borderRadius: previewRadius,
                  backgroundColor:
                    settings.cardStyle === 'flat'
                      ? isDarkPreview ? 'rgba(15,23,42,0.85)' : '#eef2f6'
                      : isDarkPreview ? '#0f172a' : '#ffffff',
                  borderColor: isDarkPreview ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)'
                }}
              >
                <div
                  className="font-bold truncate"
                  style={{
                    fontFamily: settings.headingFontFamily || settings.fontFamily,
                    fontSize: `${Math.round(14 * (settings.globalFontScale || 1))}px`,
                    color: isDarkPreview ? '#f8fafc' : '#0f172a'
                  }}
                >
                  {isRTL ? settings.companyNameAr : settings.companyNameEn}
                </div>
                <div
                  className="mt-1"
                  style={{
                    fontSize: `${Math.round(11 * (settings.globalFontScale || 1))}px`,
                    color: isDarkPreview ? '#94a3b8' : '#64748b'
                  }}
                >
                  {isRTL ? 'نموذج عرض الخطوط والمسافات والألوان.' : 'Sample body copy showing font pairing & spacing.'}
                </div>

                {/* Mini Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <span
                    className="px-2.5 py-1 text-white text-[10px] font-semibold"
                    style={{
                      backgroundColor: settings.primaryColor || '#4f46e5',
                      borderRadius: previewRadius
                    }}
                  >
                    {isRTL ? 'حفظ التقرير' : 'Save Report'}
                  </span>
                  <span
                    className="px-2.5 py-1 text-white text-[10px] font-semibold"
                    style={{
                      backgroundColor: settings.secondaryColor || '#0ea5e9',
                      borderRadius: previewRadius
                    }}
                  >
                    {isRTL ? 'تصدير' : 'Export'}
                  </span>
                </div>
              </div>

              {/* Mini KPI Row */}
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: isRTL ? 'الإجمالي اليومي' : 'Daily Total', val: '18,450' },
                  { label: isRTL ? 'الموظفون' : 'Staff', val: '42' }
                ].map(kpi => (
                  <div
                    key={kpi.label}
                    className="p-2.5 border"
                    style={{
                      borderRadius: previewRadius,
                      backgroundColor: isDarkPreview ? '#0f172a' : '#ffffff',
                      borderColor: isDarkPreview ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)'
                    }}
                  >
                    <div className="text-[10px]" style={{ color: isDarkPreview ? '#94a3b8' : '#64748b' }}>
                      {kpi.label}
                    </div>
                    <div
                      className="text-sm font-bold font-mono tabular-nums mt-0.5"
                      style={{
                        fontFamily: settings.headingFontFamily || settings.fontFamily,
                        color: isDarkPreview ? '#f8fafc' : '#0f172a'
                      }}
                    >
                      {kpi.val}
                    </div>
                  </div>
                ))}
              </div>

              {/* Mini Table */}
              <div className="space-y-0.5 pt-1">
                {[
                  { name: isRTL ? 'تحصيل نقدي' : 'Cash Receipts', amt: '12,300' },
                  { name: isRTL ? 'مدفوعات ATM' : 'ATM Payments', amt: '6,150' }
                ].map(row => (
                  <div
                    key={row.name}
                    className={`px-2 flex items-center justify-between text-[10px] ${
                      settings.layoutDensity === 'compact' ? 'py-1' : 'py-2'
                    }`}
                    style={{
                      borderBottom: `1px solid ${
                        isDarkPreview
                          ? `rgba(255,255,255,${settings.tableBorderOpacity ?? 0.1})`
                          : `rgba(15,23,42,${settings.tableBorderOpacity ?? 0.1})`
                      }`,
                      color: isDarkPreview ? '#cbd5e1' : '#334155'
                    }}
                  >
                    <span>{row.name}</span>
                    <span className="font-mono tabular-nums font-semibold">{row.amt}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1 text-[11px] text-slate-500 dark:text-slate-400">
            <div className="flex justify-between gap-2">
              <span>{isRTL ? 'خط العناوين:' : 'Heading:'}</span>
              <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                {FONT_CATALOG.find(f => f.family === (settings.headingFontFamily || settings.fontFamily))?.name || 'Custom'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span>{isRTL ? 'خط النصوص:' : 'Body:'}</span>
              <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                {FONT_CATALOG.find(f => f.family === settings.fontFamily)?.name || 'Custom'}
              </span>
            </div>
          </div>
        </SettingsCard>
      </div>
    </div>
  );
};

export default AppearanceSection;
