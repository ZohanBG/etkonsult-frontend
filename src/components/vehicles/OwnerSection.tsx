'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Search, Plus, X, User } from 'lucide-react';
import { CreateOwnerData, OwnerSearchResult } from '@/types/vehicle';
import { apiClient } from '@/lib/api-client';

interface OwnerSectionProps {
  selectedOwnerId: string | null;
  onSelectOwner: (ownerId: string | null) => void;
  newOwner: CreateOwnerData | null;
  onNewOwnerChange: (owner: CreateOwnerData | null) => void;
}

export function OwnerSection({
  selectedOwnerId,
  onSelectOwner,
  newOwner,
  onNewOwnerChange,
}: OwnerSectionProps) {
  const [mode, setMode] = useState<'search' | 'new'>('search');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<OwnerSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedOwner, setSelectedOwner] = useState<OwnerSearchResult | null>(null);

  // New owner form
  const [ownerForm, setOwnerForm] = useState<CreateOwnerData>({
    identifier: '',
    name: '',
    address: '',
    phone: '',
    email: '',
  });

  // Debounced search
  const searchOwners = useCallback(async (query: string) => {
    if (!query || query.length < 2) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    try {
      const results = await apiClient.get<OwnerSearchResult[]>('/owners/search', {
        params: { q: query, limit: 10 },
      });
      setSearchResults(results);
    } catch (err) {
      console.error('Error searching owners:', err);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      searchOwners(searchQuery);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, searchOwners]);

  const handleSelectOwner = (owner: OwnerSearchResult) => {
    setSelectedOwner(owner);
    onSelectOwner(owner.id);
    onNewOwnerChange(null);
    setSearchQuery('');
    setSearchResults([]);
  };

  const handleClearOwner = () => {
    setSelectedOwner(null);
    onSelectOwner(null);
  };

  const handleOwnerFormChange = (field: keyof CreateOwnerData, value: string) => {
    const updated = { ...ownerForm, [field]: value };
    setOwnerForm(updated);

    if (updated.name.trim() && updated.identifier.trim()) {
      onNewOwnerChange({
        identifier: updated.identifier,
        name: updated.name,
        address: updated.address || '',
        phone: updated.phone || undefined,
        email: updated.email || undefined,
      });
    } else {
      onNewOwnerChange(null);
    }
  };

  const switchToNewOwner = () => {
    setMode('new');
    handleClearOwner();
  };

  const switchToSearch = () => {
    setMode('search');
    setOwnerForm({
      identifier: '',
      name: '',
      address: '',
      phone: '',
      email: '',
    });
    onNewOwnerChange(null);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg">Собственик</CardTitle>
        <div className="flex gap-2">
          <Button
            type="button"
            variant={mode === 'search' ? 'default' : 'outline'}
            size="sm"
            onClick={switchToSearch}
          >
            <Search className="h-4 w-4 mr-1" />
            Търси
          </Button>
          <Button
            type="button"
            variant={mode === 'new' ? 'default' : 'outline'}
            size="sm"
            onClick={switchToNewOwner}
          >
            <Plus className="h-4 w-4 mr-1" />
            Нов
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {mode === 'search' ? (
          <div className="space-y-4">
            {selectedOwner ? (
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-slate-200 flex items-center justify-center">
                    <User className="h-5 w-5 text-slate-600" />
                  </div>
                  <div>
                    <p className="font-medium">{selectedOwner.name}</p>
                    <p className="text-sm text-slate-500">
                      {selectedOwner.identifier || 'Без идентификатор'}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleClearOwner}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Търси по име или ЕГН/ЕИК/ЛНЧ..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>

                {searchResults.length > 0 && (
                  <div className="border rounded-lg max-h-60 overflow-y-auto">
                    {searchResults.map((owner) => (
                      <button
                        key={owner.id}
                        type="button"
                        onClick={() => handleSelectOwner(owner)}
                        className="w-full flex items-center gap-3 p-3 hover:bg-slate-50 text-left border-b last:border-b-0"
                      >
                        <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center">
                          <User className="h-4 w-4 text-slate-600" />
                        </div>
                        <div>
                          <p className="font-medium text-sm">{owner.name}</p>
                          <p className="text-xs text-slate-500">
                            {owner.identifier || ''}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {searchQuery.length >= 2 && !isSearching && searchResults.length === 0 && (
                  <p className="text-sm text-slate-500 text-center py-4">
                    Няма намерени резултати
                  </p>
                )}

                {isSearching && (
                  <p className="text-sm text-slate-500 text-center py-4">
                    Търсене...
                  </p>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="ownerIdentifier">
                ЕГН/ЕИК/ЛНЧ <span className="text-red-500">*</span>
              </Label>
              <Input
                id="ownerIdentifier"
                value={ownerForm.identifier}
                onChange={(e) => handleOwnerFormChange('identifier', e.target.value)}
                placeholder="8501011234"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="ownerName">
                Име <span className="text-red-500">*</span>
              </Label>
              <Input
                id="ownerName"
                value={ownerForm.name}
                onChange={(e) => handleOwnerFormChange('name', e.target.value)}
                placeholder="Иван Петров Иванов"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">
                Адрес <span className="text-red-500">*</span>
              </Label>
              <Input
                id="address"
                value={ownerForm.address}
                onChange={(e) => handleOwnerFormChange('address', e.target.value)}
                placeholder="гр. София, ул. Примерна 1"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Телефон</Label>
                <Input
                  id="phone"
                  value={ownerForm.phone}
                  onChange={(e) => handleOwnerFormChange('phone', e.target.value)}
                  placeholder="+359 888 123 456"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={ownerForm.email}
                  onChange={(e) => handleOwnerFormChange('email', e.target.value)}
                  placeholder="email@example.com"
                />
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
