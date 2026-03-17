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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Loader2, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { getFingerprint } from '@/lib/fingerprint';
import type { User, CreateUserRequest, UpdateUserRequest, UserStatus } from '@/types/user';
import { USER_STATUS_LABELS } from '@/types/user';
import type { Role } from '@/types/rbac';

interface UserModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  user: User | null;
  roles: Role[];
}

export function UserModal({ open, onClose, onSuccess, user, roles }: UserModalProps) {
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState<UserStatus>('ACTIVE');
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEditing = !!user;

  useEffect(() => {
    if (open) {
      if (user) {
        setEmail(user.email);
        setUsername(user.username || '');
        setPassword('');
        setStatus(user.status);
        setSelectedRoleIds(user.roles.map((r) => r.id));
      } else {
        setEmail('');
        setUsername('');
        setPassword('');
        setStatus('ACTIVE');
        setSelectedRoleIds([]);
      }
      setShowPassword(false);
      setError(null);
    }
  }, [open, user]);

  const handleRoleToggle = (roleId: string) => {
    setSelectedRoleIds((prev) =>
      prev.includes(roleId)
        ? prev.filter((id) => id !== roleId)
        : [...prev, roleId],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const fingerprint = await getFingerprint();
      const headers = { 'X-Fingerprint': fingerprint };

      if (isEditing && user) {
        const updateData: UpdateUserRequest = {
          roleIds: selectedRoleIds,
        };

        if (email !== user.email) {
          updateData.email = email;
        }

        if (username !== (user.username || '')) {
          updateData.username = username;
        }

        if (password) {
          updateData.password = password;
        }

        if (status !== user.status) {
          updateData.status = status;
        }

        await apiClient.patch<User>(`/users/${user.id}`, updateData, { headers });
      } else {
        await apiClient.post<User>('/users', {
          email,
          username,
          password,
          roleIds: selectedRoleIds.length > 0 ? selectedRoleIds : undefined,
        } satisfies CreateUserRequest, { headers });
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
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? 'Редактиране на потребител' : 'Създаване на потребител'}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? 'Променете данните на потребителя'
              : 'Създайте нов потребителски акаунт'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" autoComplete="off">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="email">Имейл</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@example.com"
              disabled={isLoading}
              required
              autoComplete="new-email"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="username">Потребителско име</Label>
            <Input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="ivan.petrov"
              disabled={isLoading}
              required
              autoComplete="new-username"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">
              {isEditing ? 'Нова парола (оставете празно за запазване)' : 'Парола'}
            </Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                disabled={isLoading}
                required={!isEditing}
                minLength={8}
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-xs text-gray-500">Минимум 8 символа</p>
          </div>

          {isEditing && (
            <div className="space-y-2">
              <Label htmlFor="status">Статус</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as UserStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(USER_STATUS_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label>Роли</Label>
            {roles.length === 0 ? (
              <p className="text-sm text-gray-500">Няма налични роли</p>
            ) : (
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b">
                      <th className="w-10 px-3 py-2" />
                      <th className="text-left px-3 py-2 font-medium text-gray-600">Роля</th>
                      <th className="text-left px-3 py-2 font-medium text-gray-600">Описание</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roles.map((role, i) => (
                      <tr
                        key={role.id}
                        className={`cursor-pointer hover:bg-blue-50 transition-colors ${
                          selectedRoleIds.includes(role.id) ? 'bg-blue-50/50' : ''
                        } ${i < roles.length - 1 ? 'border-b' : ''}`}
                        onClick={() => handleRoleToggle(role.id)}
                      >
                        <td className="px-3 py-2.5 text-center">
                          <Checkbox
                            id={`role-${role.id}`}
                            checked={selectedRoleIds.includes(role.id)}
                            onCheckedChange={() => handleRoleToggle(role.id)}
                            onClick={(e) => e.stopPropagation()}
                          />
                        </td>
                        <td className="px-3 py-2.5 font-medium text-gray-900">{role.name}</td>
                        <td className="px-3 py-2.5 text-gray-500">{role.description || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
              Отказ
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {isEditing ? 'Запазване...' : 'Създаване...'}
                </>
              ) : isEditing ? (
                'Запази промените'
              ) : (
                'Създай потребител'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
