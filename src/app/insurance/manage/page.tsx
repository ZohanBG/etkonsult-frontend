'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FileSpreadsheet, Users } from 'lucide-react';
import { SpreadsheetManagement } from '@/components/insurance/SpreadsheetManagement';
import { AgentManagement } from '@/components/insurance/AgentManagement';

export default function InsuranceManagePage() {
  return (
    <div className="p-3 sm:p-6 overflow-auto h-full space-y-4 sm:space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Управление на падежи</h1>
        <p className="text-gray-500 mt-1">Конфигурация на таблици и агенти</p>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="spreadsheets" className="w-full">
        <TabsList className="grid w-full sm:max-w-md grid-cols-2">
          <TabsTrigger value="spreadsheets" className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4" />
            Управление на таблици
          </TabsTrigger>
          <TabsTrigger value="agents" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Управление на агенти
          </TabsTrigger>
        </TabsList>

        <TabsContent value="spreadsheets" className="mt-6">
          <SpreadsheetManagement />
        </TabsContent>

        <TabsContent value="agents" className="mt-6">
          <AgentManagement />
        </TabsContent>
      </Tabs>
    </div>
  );
}
