'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Pagination } from '@/components/ui/pagination';
import {
  Loader2,
  Plus,
  Pencil,
  Trash2,
  Users,
  AlertCircle,
  Search,
  Shield,
  ShieldOff,
  Unlock,
  X,
} from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { getFingerprint } from '@/lib/fingerprint';
import type { User, UsersResponse, UserStatus } from '@/types/user';
import { USER_STATUS_LABELS, USER_STATUS_COLORS } from '@/types/user';
import type { Role } from '@/types/rbac';
import { UserModal } from '@/components/accounts/UserModal';
import { DeleteUserDialog } from '@/components/accounts/DeleteUserDialog';

export default function AccountsPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const pageLimit = 10;
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [deleteUser, setDeleteUser] = useState<User | null>(null);

  const fetchUsers = async (page = 1, searchVal = search, statusVal = statusFilter) => {
    setIsLoading(true);
    try {
      const fingerprint = await getFingerprint();
      const params: Record<string, string> = {
        page: String(page),
        limit: String(pageLimit),
      };

      if (searchVal) params.search = searchVal;
      if (statusVal && statusVal !== 'all') params.status = statusVal;

      const response = await apiClient.get<UsersResponse>('/users', {
        params,
        headers: { 'X-Fingerprint': fingerprint },
      });

      setUsers(response.data);
      setPagination(response.pagination);
      setError(null);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Грешка при зареждане на потребителите');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const fetchRoles = async () => {
    try {
      const fingerprint = await getFingerprint();
      const response = await apiClient.get<Role[]>('/roles', {
        headers: { 'X-Fingerprint': fingerprint },
      });
      setRoles(response);
    } catch {
      // Ignore roles fetch error
    }
  };

  useEffect(() => {
    fetchUsers();
    fetchRoles();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchUsers(1);
  };

  const handleCreateUser = () => {
    setEditingUser(null);
    setIsModalOpen(true);
  };

  const handleEditUser = (user: User) => {
    setEditingUser(user);
    setIsModalOpen(true);
  };

  const handleDeleteUser = (user: User) => {
    setDeleteUser(user);
  };

  const handleModalClose = () => {
    setIsModalOpen(false);
    setEditingUser(null);
  };

  const handleModalSuccess = () => {
    handleModalClose();
    fetchUsers(pagination.page);
  };

  const handleDeleteSuccess = () => {
    setDeleteUser(null);
    fetchUsers(pagination.page);
  };

  const handleReset2FA = async (userId: string) => {
    try {
      const fingerprint = await getFingerprint();
      await apiClient.post(`/users/${userId}/reset-2fa`, undefined, {
        headers: { 'X-Fingerprint': fingerprint },
      });
      fetchUsers(pagination.page);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      }
    }
  };

  const handleUnlock = async (userId: string) => {
    try {
      const fingerprint = await getFingerprint();
      await apiClient.post(`/users/${userId}/unlock`, undefined, {
        headers: { 'X-Fingerprint': fingerprint },
      });
      fetchUsers(pagination.page);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      }
    }
  };

  return (
    <div className="p-6 overflow-auto h-full space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Управление на акаунти</h1>
          <p className="text-gray-500 mt-1">
            Създаване и управление на потребителски акаунти
          </p>
        </div>
        <Button onClick={handleCreateUser}>
          <Plus className="h-4 w-4 mr-2" />
          Нов потребител
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Filters */}
      <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2 sm:gap-3 sm:items-center">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Търсене по потребител или имейл..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 h-10 w-full"
          />
        </div>
        <div className="flex gap-2 items-center flex-wrap">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="all">Всички статуси</option>
            <option value="ACTIVE">Активен</option>
            <option value="INACTIVE">Неактивен</option>
            <option value="LOCKED">Заключен</option>
            <option value="PENDING">Изчакващ</option>
          </select>
          <Button type="submit" className="h-10 px-6">Търси</Button>
          {(search || statusFilter !== 'all') && (
            <Button type="button" variant="outline" className="h-10" onClick={() => { setSearch(''); setStatusFilter('all'); fetchUsers(1, '', 'all'); }}>
              <X className="h-4 w-4 mr-1" />
              Изчисти
            </Button>
          )}
        </div>
      </form>

      {/* Users Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden overflow-x-auto">
        <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-slate-50 to-white border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-slate-500" />
            <span className="font-semibold text-slate-800 text-sm">Потребители</span>
          </div>
          <span className="text-xs text-slate-500">
            Общо {pagination.total} потребител{pagination.total !== 1 ? 'и' : ''}
          </span>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/50">
                  <TableHead>Потребител</TableHead>
                  <TableHead>Имейл</TableHead>
                  <TableHead>Статус</TableHead>
                  <TableHead>Роли</TableHead>
                  <TableHead>2FA</TableHead>
                  <TableHead>Създаден</TableHead>
                  <TableHead className="text-right">Действия</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-slate-500 py-12">
                      Няма намерени потребители
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((user) => (
                    <TableRow key={user.id} className="hover:bg-slate-50/60">
                      <TableCell className="font-medium">{user.username || '—'}</TableCell>
                      <TableCell className="text-slate-600">{user.email}</TableCell>
                      <TableCell>
                        <Badge className={USER_STATUS_COLORS[user.status]}>
                          {USER_STATUS_LABELS[user.status]}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {user.roles.length === 0 ? (
                            <span className="text-slate-400 text-sm">Няма роли</span>
                          ) : (
                            user.roles.map((role) => (
                              <Badge key={role.id} variant="outline" className="text-xs">
                                {role.name}
                              </Badge>
                            ))
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {user.totpEnabled ? (
                          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                            <Shield className="h-3 w-3 mr-1" />
                            Активна
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-slate-50 text-slate-500">
                            <ShieldOff className="h-3 w-3 mr-1" />
                            Неактивна
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-slate-500 text-sm">
                        {new Date(user.createdAt).toLocaleDateString('bg-BG')}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditUser(user)}
                            title="Редактирай"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          {user.status === 'LOCKED' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleUnlock(user.id)}
                              title="Отключи"
                            >
                              <Unlock className="h-4 w-4" />
                            </Button>
                          )}
                          {user.totpEnabled && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleReset2FA(user.id)}
                              title="Нулирай 2FA"
                            >
                              <ShieldOff className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteUser(user)}
                            title="Деактивирай"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>

            {/* Pagination */}
            <Pagination page={pagination.page} totalPages={pagination.totalPages} onPageChange={fetchUsers} className="px-4 py-3 border-t border-slate-100" />
          </>
        )}
      </div>

      {/* User Create/Edit Modal */}
      <UserModal
        open={isModalOpen}
        onClose={handleModalClose}
        onSuccess={handleModalSuccess}
        user={editingUser}
        roles={roles}
      />

      {/* Delete Confirmation Dialog */}
      <DeleteUserDialog
        user={deleteUser}
        onClose={() => setDeleteUser(null)}
        onSuccess={handleDeleteSuccess}
      />
    </div>
  );
}
