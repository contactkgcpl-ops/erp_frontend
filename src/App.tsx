import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { CRMPage } from './pages/CRMPage';
import { SettingsPage } from './pages/SettingsPage';
import { UsersRolesPage } from './pages/UsersRolesPage';
import { PurchasePage } from './pages/PurchasePage';
import { InventoryPage } from './pages/InventoryPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { TasksPage } from './pages/TasksPage';
import { SessionsPage } from './pages/SessionsPage';
import { ClientProjectsPage } from './pages/ClientProjectsPage';
import { ClientDashboardPage } from './pages/ClientDashboardPage';
import { ClientMyProjectsPage } from './pages/ClientMyProjectsPage';
import { ClientProjectDetailPage } from './pages/ClientProjectDetailPage';
import { ClientDocumentLockerPage } from './pages/ClientDocumentLockerPage';
import { OrdersPage } from './modules/orders/OrdersPage';
import { OrderDetailPage } from './modules/orders/OrderDetailPage';
import { OrderAnalyticsPage } from './modules/orders/OrderAnalyticsPage';
import { PublicQuotationConfirmPage } from './pages/PublicQuotationConfirmPage';
import { Loader2 } from 'lucide-react';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1
    }
  }
});

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

const PermissionRoute: React.FC<{ module: string; action?: string; children: React.ReactNode }> = ({
  module,
  action = 'VIEW',
  children
}) => {
  const { hasPermission } = useAuth();
  if (!hasPermission(module, action)) {
    return (
      <div className="p-10 text-center bg-white border border-slate-200 max-w-lg mx-auto mt-10">
        <h3 className="text-base font-bold text-rose-700">Access Restricted</h3>
        <p className="text-xs text-slate-500 mt-1">
          You do not have permission ({module}:{action}) to view this section. Please contact your Super Administrator.
        </p>
      </div>
    );
  }
  return <>{children}</>;
};

const StaffOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isClient } = useAuth();
  if (isClient) {
    return <Navigate to="/client/dashboard" replace />;
  }
  return <>{children}</>;
};

const ClientOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isClient } = useAuth();
  if (!isClient) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
};

const HomeRedirectRoute: React.FC = () => {
  const { hasPermission, isClient } = useAuth();
  if (isClient) return <Navigate to="/client/dashboard" replace />;
  if (hasPermission('DASHBOARD', 'VIEW')) return <DashboardPage />;
  if (hasPermission('CRM', 'VIEW')) return <Navigate to="/leads" replace />;
  return <Navigate to="/tasks" replace />;
};

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/quotation-confirm/:token" element={<PublicQuotationConfirmPage />} />

            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<HomeRedirectRoute />} />
              <Route path="client/dashboard" element={<ClientOnlyRoute><ClientDashboardPage /></ClientOnlyRoute>} />
              <Route path="client/projects" element={<ClientOnlyRoute><ClientMyProjectsPage /></ClientOnlyRoute>} />
              <Route path="client/projects/:id" element={<ClientOnlyRoute><ClientProjectDetailPage /></ClientOnlyRoute>} />
              <Route path="client/documents" element={<ClientOnlyRoute><ClientDocumentLockerPage /></ClientOnlyRoute>} />
              <Route path="projects" element={<StaffOnlyRoute><PermissionRoute module="PROJECTS"><ClientProjectsPage /></PermissionRoute></StaffOnlyRoute>} />
              <Route path="crm" element={<StaffOnlyRoute><Navigate to="/leads" replace /></StaffOnlyRoute>} />
              <Route path="crm/leads" element={<StaffOnlyRoute><Navigate to="/leads" replace /></StaffOnlyRoute>} />
              <Route path="crm/follow-ups" element={<StaffOnlyRoute><Navigate to="/leads/follow-ups" replace /></StaffOnlyRoute>} />
              <Route path="crm/leads/:id" element={<StaffOnlyRoute><PermissionRoute module="CRM"><CRMPage /></PermissionRoute></StaffOnlyRoute>} />
              <Route path="leads" element={<StaffOnlyRoute><PermissionRoute module="CRM"><CRMPage /></PermissionRoute></StaffOnlyRoute>} />
              <Route path="leads/follow-ups" element={<StaffOnlyRoute><PermissionRoute module="CRM"><CRMPage /></PermissionRoute></StaffOnlyRoute>} />
              <Route path="leads/:id" element={<StaffOnlyRoute><PermissionRoute module="CRM"><CRMPage /></PermissionRoute></StaffOnlyRoute>} />
              <Route path="tasks" element={<TasksPage />} />
              <Route path="tasks/my-tasks" element={<TasksPage />} />
              <Route path="tasks/team-tasks" element={<StaffOnlyRoute><TasksPage /></StaffOnlyRoute>} />
              <Route path="tasks/:id" element={<TasksPage />} />
              <Route path="sessions" element={<StaffOnlyRoute><SessionsPage /></StaffOnlyRoute>} />
              <Route path="sessions/calendar" element={<StaffOnlyRoute><SessionsPage /></StaffOnlyRoute>} />
              <Route path="sessions/logs" element={<StaffOnlyRoute><SessionsPage /></StaffOnlyRoute>} />
              <Route path="sessions/my-history" element={<StaffOnlyRoute><SessionsPage /></StaffOnlyRoute>} />
              <Route path="sessions/live" element={<StaffOnlyRoute><SessionsPage /></StaffOnlyRoute>} />
              <Route path="sessions/hierarchy" element={<StaffOnlyRoute><SessionsPage /></StaffOnlyRoute>} />
              <Route path="orders" element={<StaffOnlyRoute><PermissionRoute module="ORDERS"><OrdersPage /></PermissionRoute></StaffOnlyRoute>} />
              <Route path="orders/analytics" element={<StaffOnlyRoute><PermissionRoute module="ORDERS"><OrderAnalyticsPage /></PermissionRoute></StaffOnlyRoute>} />
              <Route path="orders/dashboard" element={<StaffOnlyRoute><PermissionRoute module="ORDERS"><OrderAnalyticsPage /></PermissionRoute></StaffOnlyRoute>} />
              <Route path="orders/:id" element={<StaffOnlyRoute><PermissionRoute module="ORDERS"><OrderDetailPage /></PermissionRoute></StaffOnlyRoute>} />
              <Route path="sales" element={<StaffOnlyRoute><Navigate to="/orders" replace /></StaffOnlyRoute>} />
              <Route path="purchase" element={<StaffOnlyRoute><PermissionRoute module="PURCHASE"><PurchasePage /></PermissionRoute></StaffOnlyRoute>} />
              <Route path="purchase/:tab" element={<StaffOnlyRoute><PermissionRoute module="PURCHASE"><PurchasePage /></PermissionRoute></StaffOnlyRoute>} />
              <Route path="vendors" element={<StaffOnlyRoute><Navigate to="/purchase/vendors" replace /></StaffOnlyRoute>} />
              <Route path="suppliers" element={<StaffOnlyRoute><Navigate to="/purchase/vendors" replace /></StaffOnlyRoute>} />
              <Route path="inventory" element={<StaffOnlyRoute><PermissionRoute module="INVENTORY"><InventoryPage /></PermissionRoute></StaffOnlyRoute>} />
              <Route path="inventory/:tab" element={<StaffOnlyRoute><PermissionRoute module="INVENTORY"><InventoryPage /></PermissionRoute></StaffOnlyRoute>} />
              <Route path="inventory/:tab/:productId" element={<StaffOnlyRoute><PermissionRoute module="INVENTORY"><InventoryPage /></PermissionRoute></StaffOnlyRoute>} />
              <Route path="inventory/:tab/:productId/:mode" element={<StaffOnlyRoute><PermissionRoute module="INVENTORY"><InventoryPage /></PermissionRoute></StaffOnlyRoute>} />
              <Route path="expenses" element={<StaffOnlyRoute><PermissionRoute module="FINANCE"><ExpensesPage /></PermissionRoute></StaffOnlyRoute>} />
              <Route path="users-roles" element={<StaffOnlyRoute><PermissionRoute module="SETTINGS"><UsersRolesPage /></PermissionRoute></StaffOnlyRoute>} />
              <Route path="users-roles/roles" element={<StaffOnlyRoute><PermissionRoute module="SETTINGS"><UsersRolesPage /></PermissionRoute></StaffOnlyRoute>} />
              <Route path="users-roles/users" element={<StaffOnlyRoute><PermissionRoute module="SETTINGS"><UsersRolesPage /></PermissionRoute></StaffOnlyRoute>} />
              <Route path="users-roles/hierarchy" element={<StaffOnlyRoute><PermissionRoute module="SETTINGS"><UsersRolesPage /></PermissionRoute></StaffOnlyRoute>} />
              <Route path="settings" element={<StaffOnlyRoute><PermissionRoute module="SETTINGS"><SettingsPage /></PermissionRoute></StaffOnlyRoute>} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
};
