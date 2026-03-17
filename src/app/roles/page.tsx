'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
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
import { Loader2, Plus, Pencil, Trash2, Shield, Users, AlertCircle } from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { getFingerprint } from '@/lib/fingerprint';
import type { Role, AvailablePermissions } from '@/types/rbac';
import { RoleModal } from '@/components/roles/RoleModal';
import { DeleteRoleDialog } from '@/components/roles/DeleteRoleDialog';

export default function RolesPage() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [availablePermissions, setAvailablePermissions] = useState<AvailablePermissions | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [deleteRole, setDeleteRole] = useState<Role | null>(null);

  const fetchRoles = useCallback(async () => {
    try {
      const fingerprint = await getFingerprint();
      const [rolesData, permissionsData] = await Promise.all([
        apiClient.get<Role[]>('/roles', {
          headers: { 'X-Fingerprint': fingerprint },
        }),
        apiClient.get<AvailablePermissions>('/roles/permissions', {
          headers: { 'X-Fingerprint': fingerprint },
        }),
      ]);
      setRoles(rolesData);
      setAvailablePermissions(permissionsData);
      setError(null);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Грешка при зареждане на ролите');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRoles();
  }, [fetchRoles]);

  const handleCreateRole = () => {
    setEditingRole(null);
    setIsModalOpen(true);
  };

  const handleEditRole = (role: Role) => {
    setEditingRole(role);
    setIsModalOpen(true);
  };

  const handleDeleteRole = (role: Role) => {
    setDeleteRole(role);
  };

  const handleModalClose = () => {
    setIsModalOpen(false);
    setEditingRole(null);
  };

  const handleModalSuccess = () => {
    handleModalClose();
    fetchRoles();
  };

  const handleDeleteSuccess = () => {
    setDeleteRole(null);
    fetchRoles();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="p-6 overflow-auto h-full space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Управление на роли</h1>
          <p className="text-gray-500 mt-1">
            Създаване и управление на роли и разрешения в системата
          </p>
        </div>
        <Button onClick={handleCreateRole}>
          <Plus className="h-4 w-4 mr-2" />
          Нова роля
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden overflow-x-auto">
        <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-slate-50 to-white border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-slate-500" />
            <span className="font-semibold text-slate-800 text-sm">Роли</span>
          </div>
          <span className="text-xs text-slate-500">
            Системните роли не могат да бъдат изтрити
          </span>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50/50">
              <TableHead>Име</TableHead>
              <TableHead>Описание</TableHead>
              <TableHead>Разрешения</TableHead>
              <TableHead>
                <div className="flex items-center gap-1">
                  <Users className="h-4 w-4" />
                  Потребители
                </div>
              </TableHead>
              <TableHead>Тип</TableHead>
              <TableHead className="text-right">Действия</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {roles.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-slate-500 py-12">
                  Няма създадени роли
                </TableCell>
              </TableRow>
            ) : (
              roles.map((role) => (
                <TableRow key={role.id} className="hover:bg-slate-50/60">
                  <TableCell className="font-medium">{role.name}</TableCell>
                  <TableCell className="text-slate-500 max-w-xs truncate">
                    {role.description || '-'}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {role.permissions.length} разрешения
                    </Badge>
                  </TableCell>
                  <TableCell className="text-slate-600">{role._count?.users ?? 0}</TableCell>
                  <TableCell>
                    {role.isSystem ? (
                      <Badge variant="outline" className="bg-slate-50 text-slate-600">Системна</Badge>
                    ) : (
                      <Badge className="bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-50">Потребителска</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEditRole(role)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteRole(role)}
                        disabled={role.isSystem}
                        className={role.isSystem ? 'opacity-50 cursor-not-allowed' : ''}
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
      </div>

      {/* Role Create/Edit Modal */}
      {availablePermissions && (
        <RoleModal
          open={isModalOpen}
          onClose={handleModalClose}
          onSuccess={handleModalSuccess}
          role={editingRole}
          availablePermissions={availablePermissions}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <DeleteRoleDialog
        role={deleteRole}
        onClose={() => setDeleteRole(null)}
        onSuccess={handleDeleteSuccess}
      />
    </div>
  );
}
