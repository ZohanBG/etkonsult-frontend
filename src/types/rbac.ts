export interface Role {
  id: string;
  name: string;
  description: string | null;
  permissions: string[];
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    users: number;
  };
}

export interface CreateRoleRequest {
  name: string;
  description?: string;
  permissions: string[];
}

export interface UpdateRoleRequest {
  name?: string;
  description?: string;
  permissions?: string[];
}

export interface PermissionInfo {
  key: string;
  value: string;
  group: string;
}

export type PermissionType = 'api' | 'page';

export interface PermissionLabel {
  label: string;
  description: string;
  type: PermissionType;
  apiEndpoint?: string;
}

export interface AvailablePermissions {
  permissions: PermissionInfo[];
  labels: Record<string, PermissionLabel>;
}

// Permission constants matching backend
export const PERMISSIONS = {
  VEHICLE_CREATE: 'vehicle:create',
  VEHICLE_READ: 'vehicle:read',
  VEHICLE_UPDATE: 'vehicle:update',
  VEHICLE_DELETE: 'vehicle:delete',
  VEHICLE_EXPORT: 'vehicle:export',
  OWNER_CREATE: 'owner:create',
  OWNER_READ: 'owner:read',
  OWNER_UPDATE: 'owner:update',
  OWNER_DELETE: 'owner:delete',
  USER_CREATE: 'user:create',
  USER_READ: 'user:read',
  USER_UPDATE: 'user:update',
  USER_DELETE: 'user:delete',
  USER_RESET_2FA: 'user:reset_2fa',
  ROLE_CREATE: 'role:create',
  ROLE_READ: 'role:read',
  ROLE_UPDATE: 'role:update',
  ROLE_DELETE: 'role:delete',
  AUDIT_READ: 'audit:read',
  AUDIT_EXPORT: 'audit:export',
  SETTINGS_READ: 'settings:read',
  SETTINGS_UPDATE: 'settings:update',
  REQUEST_CREATE: 'request:create',
  REQUEST_READ_OWN: 'request:read_own',
  REQUEST_READ_ALL: 'request:read_all',
  REQUEST_UPDATE_STATUS: 'request:update_status',
  REQUEST_RESPOND_OFFER: 'request:respond_offer',
  REQUEST_UPLOAD_DOCUMENT: 'request:upload_document',
  MENU_HOME: 'menu:home',
  MENU_VEHICLE_INSERT: 'menu:vehicle_insert',
  MENU_VEHICLE_LIST: 'menu:vehicle_list',
  MENU_ROLES: 'menu:roles',
  MENU_ACCOUNTS: 'menu:accounts',
  MENU_AUDIT_LOGS: 'menu:audit_logs',
  MENU_SETTINGS: 'menu:settings',
  MENU_REQUEST_CREATE: 'menu:request_create',
  MENU_MY_REQUESTS: 'menu:my_requests',
  MENU_ALL_REQUESTS: 'menu:all_requests',
  INSURANCE_READ: 'insurance:read',
  INSURANCE_MANAGE: 'insurance:manage',
  INSURANCE_AGENT_VIEW: 'insurance:agent_view',
  MENU_INSURANCE: 'menu:insurance',
  MENU_INSURANCE_MANAGE: 'menu:insurance_manage',
  MENU_INSURANCE_AGENTS: 'menu:insurance_agents',
  RESOURCE_READ: 'resource:read',
  RESOURCE_MANAGE: 'resource:manage',
  MENU_RESOURCES: 'menu:resources',
  MENU_NOTIFICATIONS: 'menu:notifications',
  CLIENT_DOCUMENTS_READ: 'client_documents:read',
  CLIENT_DOCUMENTS_MANAGE: 'client_documents:manage',
  MENU_CLIENT_DOCUMENTS: 'menu:client_documents',
  VEHICLE_DOCUMENTS_MANAGE: 'vehicle_documents:manage',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];
