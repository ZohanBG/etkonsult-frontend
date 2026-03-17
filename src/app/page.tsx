'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Hand } from 'lucide-react';
import { Car, Users, FileText, Shield } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { PERMISSIONS } from '@/types/rbac';
import { apiClient } from '@/lib/api-client';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

interface Stats {
  vehicles: number;
  owners: number;
  users: number;
  auditLogs: number;
}

interface MonthEntry {
  year: number;
  month: number;
  count: number;
}

interface ChartsData {
  years: { current: number; previous: number };
  policies: MonthEntry[];
  requests: MonthEntry[];
}

// Bulgarian month abbreviations
const MONTHS_BG = ['Яну', 'Фев', 'Мар', 'Апр', 'Май', 'Юни', 'Юли', 'Авг', 'Сеп', 'Окт', 'Ное', 'Дек'];

function buildChartData(
  entries: MonthEntry[],
  currentYear: number,
  prevYear: number,
): { month: string; [key: string]: number | string }[] {
  // Build lookup: year-month → count
  const lookup: Record<string, number> = {};
  for (const e of entries) {
    lookup[`${e.year}-${e.month}`] = e.count;
  }

  // 12 points, one per month
  return Array.from({ length: 12 }, (_, i) => {
    const m = i + 1;
    return {
      month: MONTHS_BG[i],
      [String(prevYear)]: lookup[`${prevYear}-${m}`] ?? 0,
      [String(currentYear)]: lookup[`${currentYear}-${m}`] ?? 0,
    };
  });
}

function MonthlyChart({
  title,
  data,
  currentYear,
  prevYear,
  color,
}: {
  title: string;
  data: { month: string; [key: string]: number | string }[];
  currentYear: number;
  prevYear: number;
  color: string;
}) {
  const prevColor = color === '#2563eb' ? '#93c5fd' : '#86efac';
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold text-slate-700">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={data} margin={{ top: 4, right: 16, left: -8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
            <YAxis tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
            <Tooltip
              contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}
              formatter={(value: number | undefined) => [value ?? 0, '']}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line
              type="monotone"
              dataKey={String(prevYear)}
              stroke={prevColor}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
            />
            <Line
              type="monotone"
              dataKey={String(currentYear)}
              stroke={color}
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

export default function Home() {
  const { hasPermission, user } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [charts, setCharts] = useState<ChartsData | null>(null);

  const canViewVehicles = hasPermission(PERMISSIONS.MENU_VEHICLE_LIST);
  const canViewOwners = hasPermission(PERMISSIONS.MENU_VEHICLE_LIST);
  const canViewUsers = hasPermission(PERMISSIONS.USER_READ);
  const canViewAudit = hasPermission(PERMISSIONS.AUDIT_READ);

  const hasAnyStats = canViewVehicles || canViewOwners || canViewUsers || canViewAudit;

  useEffect(() => {
    if (hasAnyStats) {
      apiClient.get<Stats>('/stats').then(setStats).catch(() => {});
    }
  }, [hasAnyStats]);

  useEffect(() => {
    apiClient.get<ChartsData>('/stats/charts').then(setCharts).catch(() => {});
  }, []);

  const currentYear = charts?.years.current ?? new Date().getFullYear();
  const prevYear = charts?.years.previous ?? currentYear - 1;

  const policyChartData = charts
    ? buildChartData(charts.policies, currentYear, prevYear)
    : buildChartData([], currentYear, prevYear);

  const requestChartData = charts
    ? buildChartData(charts.requests, currentYear, prevYear)
    : buildChartData([], currentYear, prevYear);

  const hasPolicyData = charts && charts.policies.length > 0;
  const hasRequestData = charts && charts.requests.length > 0;

  return (
    <div className="p-6 overflow-auto h-full space-y-6">
      {/* Welcome Section */}
      <div className="flex items-center gap-4 mb-2">
        <Hand className="h-12 w-12 text-amber-500" />
        <div>
          <h1 className="text-4xl font-bold text-slate-900">
            Здравей, {user?.email?.split('@')[0] || 'Потребител'}!
          </h1>
          <p className="mt-1 text-slate-600">
            Добре дошъл в системата за управление
          </p>
        </div>
      </div>

      {/* Quick Stats */}
      {hasAnyStats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {canViewVehicles && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Общо МПС</CardTitle>
                <Car className="h-4 w-4 text-slate-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.vehicles ?? '—'}</div>
                <p className="text-xs text-slate-500">регистрирани превозни средства</p>
              </CardContent>
            </Card>
          )}
          {canViewOwners && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Собственици</CardTitle>
                <Users className="h-4 w-4 text-slate-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.owners ?? '—'}</div>
                <p className="text-xs text-slate-500">регистрирани собственици</p>
              </CardContent>
            </Card>
          )}
          {canViewUsers && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Потребители</CardTitle>
                <Shield className="h-4 w-4 text-slate-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.users ?? '—'}</div>
                <p className="text-xs text-slate-500">активни акаунти</p>
              </CardContent>
            </Card>
          )}
          {canViewAudit && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">Действия</CardTitle>
                <FileText className="h-4 w-4 text-slate-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.auditLogs ?? '—'}</div>
                <p className="text-xs text-slate-500">записани в лога</p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Charts */}
      {(hasPolicyData || hasRequestData) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {hasPolicyData && (
            <MonthlyChart
              title="Полици по месец"
              data={policyChartData}
              currentYear={currentYear}
              prevYear={prevYear}
              color="#2563eb"
            />
          )}
          {hasRequestData && (
            <MonthlyChart
              title="Заявки по месец"
              data={requestChartData}
              currentYear={currentYear}
              prevYear={prevYear}
              color="#16a34a"
            />
          )}
        </div>
      )}
    </div>
  );
}
