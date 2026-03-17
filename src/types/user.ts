export type UserStatus = 'PENDING' | 'ACTIVE' | 'INACTIVE' | 'LOCKED';

export interface UserRole {
  id: string;
  name: string;
}

export interface User {
  id: string;
  email: string;
  username: string | null;
  status: UserStatus;
  totpEnabled: boolean;
  failedAttempts: number;
  lockedUntil: string | null;
  createdAt: string;
  updatedAt: string;
  roles: UserRole[];
}

export interface CreateUserRequest {
  email: string;
  username: string;
  password: string;
  roleIds?: string[];
}

export interface UpdateUserRequest {
  email?: string;
  username?: string;
  password?: string;
  status?: UserStatus;
  roleIds?: string[];
}

export interface UsersResponse {
  data: User[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  PENDING: 'Изчакващ',
  ACTIVE: 'Активен',
  INACTIVE: 'Неактивен',
  LOCKED: 'Заключен',
};

export const USER_STATUS_COLORS: Record<UserStatus, string> = {
  PENDING: 'bg-yellow-100 text-yellow-800',
  ACTIVE: 'bg-green-100 text-green-800',
  INACTIVE: 'bg-gray-100 text-gray-800',
  LOCKED: 'bg-red-100 text-red-800',
};
