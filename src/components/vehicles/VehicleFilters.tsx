'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { DatePicker } from '@/components/ui/date-picker';
import {
  Search,
  X,
  ChevronDown,
  ChevronUp,
  Car,
  User,
  Calendar,
  SlidersHorizontal,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const PURPOSE_OPTIONS = [
  '', 'Лични нужди', 'Търговска дейност', 'Куриерска дейност', 'Отдаване под наем',
  'Друго предназначение', 'Друга фирмена дейност', 'Таксиметрови превози',
  'Строителна дейност', 'Производствена дейност', 'Специален режим на движение',
  'Учебен автомобил', 'Превоз на опасни товари', 'Състезателен автомобил',
];

export interface VehicleFilters {
  search?: string;
  registrationNumber?: string;
  talonNumber?: string;
  ownerName?: string;
  ownerIdentifier?: string;
  ownerPhone?: string;
  purpose?: string;
  rightHandDrive?: string;
  createdFrom?: string;
  createdTo?: string;
}

interface VehicleFiltersProps {
  filters: VehicleFilters;
  onFiltersChange: (filters: VehicleFilters) => void;
  onSearch: () => void;
  onReset: () => void;
}

export function VehicleFiltersBar({
  filters,
  onFiltersChange,
  onSearch,
  onReset,
}: VehicleFiltersProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const handleInputChange = (field: keyof VehicleFilters, value: string) => {
    onFiltersChange({ ...filters, [field]: value || undefined });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      onSearch();
    }
  };

  const hasActiveFilters = Object.values(filters).some((v) => v);

  const advancedFilterCount = Object.entries(filters).filter(
    ([key, value]) => key !== 'search' && value
  ).length;

  return (
    <div className="space-y-0">
      {/* Main search bar */}
      <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Търси по рег. номер, талон №, собственик..."
            value={filters.search || ''}
            onChange={(e) => handleInputChange('search', e.target.value)}
            onKeyDown={handleKeyDown}
            className="pl-10 h-10 w-full"
          />
        </div>
        <div className="flex gap-2 items-center flex-wrap">
          <Button onClick={onSearch} className="h-10 px-6">
            Търси
          </Button>
          {hasActiveFilters && (
            <Button variant="outline" onClick={onReset} className="h-10">
              <X className="h-4 w-4 mr-1" />
              Изчисти
            </Button>
          )}
          <Button
            variant="ghost"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className={cn('h-10', showAdvanced && 'bg-slate-100')}
          >
            <SlidersHorizontal className="h-4 w-4 mr-1.5" />
            <span className="hidden sm:inline">Разширени филтри</span>
            <span className="sm:hidden">Филтри</span>
            {advancedFilterCount > 0 && (
              <span className="ml-1.5 bg-blue-500 text-white text-[10px] font-bold rounded-full h-4 w-4 flex items-center justify-center">
                {advancedFilterCount}
              </span>
            )}
            {showAdvanced ? (
              <ChevronUp className="h-4 w-4 ml-1" />
            ) : (
              <ChevronDown className="h-4 w-4 ml-1" />
            )}
          </Button>
        </div>
      </div>

      {/* Advanced filters */}
      {showAdvanced && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">

          {/* Section: МПС */}
          <div>
            <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-50 to-blue-50/40 border-b border-blue-100">
              <Car className="h-3.5 w-3.5 text-blue-600" />
              <span className="text-xs font-semibold text-blue-900 uppercase tracking-wide">Данни за МПС</span>
            </div>
            <div className="p-4 grid grid-cols-2 md:grid-cols-4 gap-3">
              <FilterField label="Рег. номер" placeholder="напр. СА1234АВ">
                <Input
                  value={filters.registrationNumber || ''}
                  onChange={(e) => handleInputChange('registrationNumber', e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="напр. СА1234АВ"
                  className="h-8 text-sm"
                />
              </FilterField>
              <FilterField label="Талон №" placeholder="напр. 013847929">
                <Input
                  value={filters.talonNumber || ''}
                  onChange={(e) => handleInputChange('talonNumber', e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="напр. 013847929"
                  className="h-8 text-sm"
                />
              </FilterField>
              <FilterField label="Предназначение">
                <select
                  value={filters.purpose || ''}
                  onChange={(e) => handleInputChange('purpose', e.target.value)}
                  className="w-full h-8 text-sm rounded-md border border-input bg-background px-3 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-0"
                >
                  <option value="">Всички</option>
                  {PURPOSE_OPTIONS.filter(Boolean).map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </FilterField>
              <FilterField label="Десен волан">
                <select
                  value={filters.rightHandDrive || ''}
                  onChange={(e) => handleInputChange('rightHandDrive', e.target.value)}
                  className="w-full h-8 text-sm rounded-md border border-input bg-background px-3 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-0"
                >
                  <option value="">Всички</option>
                  <option value="true">Да</option>
                  <option value="false">Не</option>
                </select>
              </FilterField>
            </div>
          </div>

          {/* Section: Собственик */}
          <div>
            <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-50 to-emerald-50/40 border-b border-emerald-100 border-t">
              <User className="h-3.5 w-3.5 text-emerald-600" />
              <span className="text-xs font-semibold text-emerald-900 uppercase tracking-wide">Данни за собственик</span>
            </div>
            <div className="p-4 grid grid-cols-2 md:grid-cols-3 gap-3">
              <FilterField label="Име на собственик">
                <Input
                  value={filters.ownerName || ''}
                  onChange={(e) => handleInputChange('ownerName', e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Име на собственик"
                  className="h-8 text-sm"
                />
              </FilterField>
              <FilterField label="ЕГН / ЕИК / ЛНЧ">
                <Input
                  value={filters.ownerIdentifier || ''}
                  onChange={(e) => handleInputChange('ownerIdentifier', e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="напр. 7502063009"
                  className="h-8 text-sm font-mono"
                />
              </FilterField>
              <FilterField label="Телефон">
                <Input
                  value={filters.ownerPhone || ''}
                  onChange={(e) => handleInputChange('ownerPhone', e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="напр. 0895817227"
                  className="h-8 text-sm"
                />
              </FilterField>
            </div>
          </div>

          {/* Section: Период */}
          <div>
            <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-50 to-amber-50/40 border-b border-amber-100 border-t">
              <Calendar className="h-3.5 w-3.5 text-amber-600" />
              <span className="text-xs font-semibold text-amber-900 uppercase tracking-wide">Период на създаване</span>
            </div>
            <div className="p-4 grid grid-cols-2 md:grid-cols-4 gap-3">
              <FilterField label="От дата">
                <DatePicker
                  value={filters.createdFrom}
                  onChange={(v) => handleInputChange('createdFrom', v || '')}
                  placeholder="Начална дата"
                />
              </FilterField>
              <FilterField label="До дата">
                <DatePicker
                  value={filters.createdTo}
                  onChange={(v) => handleInputChange('createdTo', v || '')}
                  placeholder="Крайна дата"
                />
              </FilterField>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FilterField({ label, children }: { label: string; placeholder?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide">
        {label}
      </Label>
      {children}
    </div>
  );
}
