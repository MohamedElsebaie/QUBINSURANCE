import React, { useMemo, useState } from 'react';
import { MenuGroup, SystemSettings } from '../../types';
import { SettingsCard, ToggleSwitch, inputClass, secondaryBtnClass } from './shared';
import { RotateCcw, Search } from 'lucide-react';
import { DEFAULT_MENU_CONFIG } from '../../store/useAppStore';

interface MenuSectionProps {
  settings: SystemSettings;
  onChange: <K extends keyof SystemSettings>(field: K, value: SystemSettings[K]) => void;
  lang: 'ar' | 'en';
}

const MenuSection: React.FC<MenuSectionProps> = ({ settings, onChange, lang }) => {
  const isRTL = lang === 'ar';
  const [search, setSearch] = useState('');

  const groups: MenuGroup[] = settings.sidebarConfig?.length ? settings.sidebarConfig : DEFAULT_MENU_CONFIG;

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map(g => ({
        ...g,
        items: g.items.filter(
          item =>
            item.labelAr.toLowerCase().includes(q) ||
            item.labelEn.toLowerCase().includes(q) ||
            item.id.toLowerCase().includes(q)
        )
      }))
      .filter(g => g.items.length > 0);
  }, [groups, search]);

  const toggleItem = (groupId: string, itemId: string, nextVisible: boolean) => {
    // Prevent hiding the System Settings menu item so admins cannot lock themselves out
    if (itemId === 'systemSettings' && !nextVisible) return;
    const updated = groups.map(group =>
      group.id === groupId
        ? {
            ...group,
            items: group.items.map(item =>
              item.id === itemId ? { ...item, isVisible: nextVisible } : item
            )
          }
        : group
    );
    onChange('sidebarConfig', updated);
  };

  const setGroupAll = (groupId: string, isVisible: boolean) => {
    const updated = groups.map(group =>
      group.id === groupId
        ? {
            ...group,
            items: group.items.map(item =>
              item.id === 'systemSettings' ? { ...item, isVisible: true } : { ...item, isVisible }
            )
          }
        : group
    );
    onChange('sidebarConfig', updated);
  };

  const totalItems = groups.reduce((acc, g) => acc + g.items.length, 0);
  const visibleCount = groups.reduce((acc, g) => acc + g.items.filter(i => i.isVisible).length, 0);

  return (
    <div className="space-y-6">
      <SettingsCard
        title={isRTL ? 'تخصيص القائمة الجانبية' : 'Sidebar Navigation'}
        description={
          isRTL
            ? `${visibleCount} من أصل ${totalItems} وحدة ظاهرة في الشريط الجانبي.`
            : `${visibleCount} of ${totalItems} modules currently visible in the sidebar.`
        }
        action={
          <button
            type="button"
            onClick={() => onChange('sidebarConfig', DEFAULT_MENU_CONFIG)}
            className={secondaryBtnClass}
          >
            <RotateCcw size={14} />
            <span>{isRTL ? 'استعادة الافتراضي' : 'Reset Menu'}</span>
          </button>
        }
      >
        <div className="space-y-6">
          <div className="relative max-w-sm">
            <Search size={15} className="absolute top-1/2 -translate-y-1/2 start-3 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={isRTL ? 'ابحث في عناصر القائمة...' : 'Search menu items...'}
              className={`${inputClass} ps-9`}
            />
          </div>

          {filteredGroups.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              {isRTL ? 'لا توجد عناصر مطابقة للبحث.' : 'No menu items match your search.'}
            </div>
          ) : (
            <div className="space-y-8">
              {filteredGroups.map(group => (
                <div key={group.id} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {isRTL ? group.titleAr : group.titleEn}
                      <span className="ms-2 font-normal text-slate-400 tabular-nums">
                        ({group.items.filter(i => i.isVisible).length}/{group.items.length})
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setGroupAll(group.id, true)}
                        className="text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        {isRTL ? 'إظهار الكل' : 'Show all'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setGroupAll(group.id, false)}
                        className="text-slate-500 dark:text-slate-400 hover:underline"
                      >
                        {isRTL ? 'إخفاء الكل' : 'Hide all'}
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1 divide-y divide-slate-100 dark:divide-slate-800/70 md:divide-y-0">
                    {group.items.map(item => {
                      const locked = item.id === 'systemSettings';
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 py-2.5 border-b border-slate-100 dark:border-slate-800/60"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                              {isRTL ? item.labelAr : item.labelEn}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {item.roles.join(' · ')}
                            </div>
                          </div>
                          <ToggleSwitch
                            checked={item.isVisible}
                            disabled={locked}
                            onChange={val => toggleItem(group.id, item.id, val)}
                            label={isRTL ? item.labelAr : item.labelEn}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </SettingsCard>
    </div>
  );
};

export default MenuSection;
