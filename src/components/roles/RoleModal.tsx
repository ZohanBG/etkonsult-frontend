'use client';

import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Loader2, AlertCircle, Server, Layout, ChevronDown, ChevronRight } from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import type { Role, AvailablePermissions, CreateRoleRequest, UpdateRoleRequest } from '@/types/rbac';
import { cn } from '@/lib/utils';

interface RoleModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  role: Role | null;
  availablePermissions: AvailablePermissions;
}

export function RoleModal({
  open,
  onClose,
  onSuccess,
  role,
  availablePermissions,
}: RoleModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedGroups, setExpandedGroups] = useState<string[]>([]);

  const isEditing = !!role;

  useEffect(() => {
    if (open) {
      if (role) {
        setName(role.name);
        setDescription(role.description || '');
        setSelectedPermissions(role.permissions);
      } else {
        setName('');
        setDescription('');
        setSelectedPermissions([]);
      }
      setError(null);
      // Expand all groups by default
      setExpandedGroups(Object.keys(groupedPermissions));
    }
  }, [open, role]);

  // Group permissions by category
  const groupedPermissions = availablePermissions.permissions.reduce(
    (acc, perm) => {
      if (!acc[perm.group]) {
        acc[perm.group] = [];
      }
      acc[perm.group].push(perm);
      return acc;
    },
    {} as Record<string, typeof availablePermissions.permissions>,
  );

  const groupLabels: Record<string, string> = {
    VEHICLE: 'МПС',
    OWNER: 'Собственици',
    USER: 'Потребители',
    ROLE: 'Роли',
    AUDIT: 'Одит',
    SETTINGS: 'Настройки',
    MENU: 'Достъп до страници',
  };

  const handlePermissionToggle = (permission: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(permission)
        ? prev.filter((p) => p !== permission)
        : [...prev, permission],
    );
  };

  const handleGroupToggle = (group: string) => {
    const groupPerms = groupedPermissions[group]?.map((p) => p.value) || [];
    const allSelected = groupPerms.every((p) => selectedPermissions.includes(p));

    if (allSelected) {
      setSelectedPermissions((prev) => prev.filter((p) => !groupPerms.includes(p)));
    } else {
      setSelectedPermissions((prev) => [...new Set([...prev, ...groupPerms])]);
    }
  };

  const toggleGroupExpanded = (group: string) => {
    setExpandedGroups((prev) =>
      prev.includes(group)
        ? prev.filter((g) => g !== group)
        : [...prev, group]
    );
  };

  const isGroupSelected = (group: string) => {
    const groupPerms = groupedPermissions[group]?.map((p) => p.value) || [];
    return groupPerms.length > 0 && groupPerms.every((p) => selectedPermissions.includes(p));
  };

  const isGroupPartiallySelected = (group: string) => {
    const groupPerms = groupedPermissions[group]?.map((p) => p.value) || [];
    const selectedCount = groupPerms.filter((p) => selectedPermissions.includes(p)).length;
    return selectedCount > 0 && selectedCount < groupPerms.length;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      if (isEditing && role) {
        await apiClient.patch<Role>(`/roles/${role.id}`, {
          name: name !== role.name ? name : undefined,
          description: description || undefined,
          permissions: selectedPermissions,
        } satisfies UpdateRoleRequest);
      } else {
        await apiClient.post<Role>('/roles', {
          name,
          description: description || undefined,
          permissions: selectedPermissions,
        } satisfies CreateRoleRequest);
      }

      onSuccess();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Възникна грешка. Моля, опитайте отново.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose(); }}>
      <DialogContent className="max-w-2xl flex flex-col max-h-[90vh]">
        <DialogHeader className="shrink-0">
          <DialogTitle>{isEditing ? 'Редактиране на роля' : 'Създаване на роля'}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? 'Променете настройките и разрешенията на ролята'
              : 'Създайте нова роля с избрани разрешения'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 space-y-4 overflow-hidden">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-4 shrink-0">
            <div className="space-y-2">
              <Label htmlFor="name">Име на ролята</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="напр. Мениджър"
                disabled={isLoading || (role?.isSystem && isEditing)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Описание</Label>
              <Input
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Кратко описание на ролята"
                disabled={isLoading}
              />
            </div>
          </div>

          <div className="flex flex-col flex-1 space-y-2 overflow-hidden min-h-0">
            <div className="flex items-center justify-between shrink-0">
              <Label>Разрешения</Label>
              <span className="text-xs text-gray-500">
                {selectedPermissions.length} / {availablePermissions.permissions.length}
              </span>
            </div>

            <div className="border rounded-lg flex-1 overflow-y-auto min-h-0">
              {Object.entries(groupedPermissions).map(([group, perms]) => {
                const isExpanded = expandedGroups.includes(group);
                return (
                  <div key={group} className="border-b last:border-b-0">
                    {/* Group Header */}
                    <div
                      className="flex items-center gap-2 px-3 py-2 bg-slate-50 cursor-pointer hover:bg-slate-100"
                      onClick={() => toggleGroupExpanded(group)}
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4 text-gray-500" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-gray-500" />
                      )}
                      <Checkbox
                        id={`group-${group}`}
                        checked={isGroupSelected(group)}
                        onCheckedChange={() => {
                          handleGroupToggle(group);
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className={isGroupPartiallySelected(group) ? 'opacity-50' : ''}
                      />
                      <span className="font-medium text-sm flex-1">
                        {groupLabels[group] || group}
                      </span>
                      <Badge variant="outline" className="text-xs">
                        {perms.filter(p => selectedPermissions.includes(p.value)).length}/{perms.length}
                      </Badge>
                    </div>

                    {/* Permissions List */}
                    {isExpanded && (
                      <div className="px-3 py-2 space-y-1 bg-white">
                        {perms.map((perm) => {
                          const label = availablePermissions.labels[perm.value];
                          const isApi = label?.type === 'api';
                          return (
                            <div
                              key={perm.value}
                              className="flex items-center gap-2 py-1 px-2 rounded hover:bg-slate-50"
                            >
                              <Checkbox
                                id={perm.value}
                                checked={selectedPermissions.includes(perm.value)}
                                onCheckedChange={() => handlePermissionToggle(perm.value)}
                              />
                              <Label
                                htmlFor={perm.value}
                                className="flex-1 text-sm cursor-pointer flex items-center gap-2"
                              >
                                <span>{label?.label || perm.key}</span>
                                {isApi ? (
                                  <Badge variant="secondary" className="text-[10px] px-1 py-0">
                                    <Server className="h-2.5 w-2.5 mr-0.5" />
                                    API
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-[10px] px-1 py-0">
                                    <Layout className="h-2.5 w-2.5 mr-0.5" />
                                    Страница
                                  </Badge>
                                )}
                              </Label>
                              <span className="text-xs text-gray-400 hidden sm:block max-w-[200px] truncate" title={label?.description}>
                                {label?.description}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 shrink-0">
            <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
              Отказ
            </Button>
            <Button type="submit" disabled={isLoading || !name.trim()}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {isEditing ? 'Запазване...' : 'Създаване...'}
                </>
              ) : isEditing ? (
                'Запази промените'
              ) : (
                'Създай роля'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
