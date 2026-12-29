import React from 'react';
import { HashRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { Login } from './pages/Login';
import { ProjectList } from './pages/ProjectList';
import { ProjectDetail } from './pages/ProjectDetail';
import { IndicatorDetail } from './pages/IndicatorDetail';
import { Settings } from './pages/Settings';
import { DataEntry } from './pages/DataEntry';
import { Register } from './pages/Register';
import { AdminUsers } from './pages/AdminUsers';
import { AdminInvitations } from './pages/AdminInvitations';
import { GoogleCallback } from './pages/GoogleCallback';
import { Layout } from './components/Layout';
import HomePage from './pages/HomePage';

// Kept legacy pages (not part of this overhaul)
import FinishedGoodsPage from './pages/inventory/FinishedGoodsPage';
import FinishedGoodDetailPage from './pages/inventory/FinishedGoodDetailPage';
import CreateArticlePage from './pages/inventory/CreateArticlePage';
import CustomersPage from './pages/inventory/CustomersPage';
import CustomerDetailPage from './pages/inventory/CustomerDetailPage';
import PurchaseDetailPage from './pages/inventory/PurchaseDetailPage';
import ExportCenterPage from './pages/ExportCenterPage';

// Module-based pages (inventory)
import MaterialListPage from './modules/inventory/pages/MaterialListPage';
import MaterialDetailPage from './modules/inventory/pages/MaterialDetailPage';
import MaterialCreatePage from './modules/inventory/pages/MaterialCreatePage';
import SupplierListPage from './modules/inventory/pages/SupplierListPage';
import SupplierCreatePage from './modules/inventory/pages/SupplierCreatePage';
import PurchaseListPage from './modules/inventory/pages/PurchaseListPage';
import PurchaseCreatePage from './modules/inventory/pages/PurchaseCreatePage';
import CategoryListPage from './modules/inventory/pages/CategoryListPage';
import StockAlertsPage from './modules/inventory/pages/StockAlertsPage';

// Module-based pages (sales)
import CustomerListPage from './modules/sales/pages/CustomerListPage';
import CustomerCreatePage from './modules/sales/pages/CustomerCreatePage';
import SalesOrderListPage from './modules/sales/pages/SalesOrderListPage';
import SalesOrderCreatePage from './modules/sales/pages/SalesOrderCreatePage';
import SalesOrderDetailPage from './modules/sales/pages/SalesOrderDetailPage';
import SalesInvoiceListPage from './modules/sales/pages/SalesInvoiceListPage';
import SalesInvoiceCreatePage from './modules/sales/pages/SalesInvoiceCreatePage';
import SalesInvoiceDetailPage from './modules/sales/pages/SalesInvoiceDetailPage';

// Module-based pages (manufacturing)
import BomListPage from './modules/manufacturing/pages/BomListPage';
import BomCreatePage from './modules/manufacturing/pages/BomCreatePage';
import WorkOrderListPage from './modules/manufacturing/pages/WorkOrderListPage';
import WorkOrderCreatePage from './modules/manufacturing/pages/WorkOrderCreatePage';
import WorkOrderDetailPage from './modules/manufacturing/pages/WorkOrderDetailPage';

// Module-based pages (finance)
import PaymentListPage from './modules/finance/pages/PaymentListPage';
import PaymentCreatePage from './modules/finance/pages/PaymentCreatePage';
import ExpenseListPage from './modules/finance/pages/ExpenseListPage';
import ExpenseCreatePage from './modules/finance/pages/ExpenseCreatePage';

import { PrivateRoute } from './components/PrivateRoute';
import { AdminOnlyRoute } from './components/AdminOnlyRoute';

const App: React.FC = () => {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/google-callback" element={<GoogleCallback />} />

        <Route element={<PrivateRoute><Layout><Outlet /></Layout></PrivateRoute>}>
          <Route path="/projects" element={<HomePage />} />
          <Route path="/projects/list" element={<ProjectList />} />
          <Route path="/projects/:id" element={<ProjectDetail />} />
          <Route path="/indicators/:id" element={<IndicatorDetail />} />

          {/* Inventory module */}
          <Route path="/inventory" element={<Navigate to="/inventory/materials" replace />} />
          <Route path="/inventory/materials" element={<MaterialListPage />} />
          <Route path="/inventory/materials/create" element={<MaterialCreatePage />} />
          <Route path="/inventory/materials/:id" element={<MaterialDetailPage />} />
          <Route path="/inventory/materials/entry" element={<Navigate to="/inventory/materials" replace />} />
          <Route path="/inventory/suppliers" element={<SupplierListPage />} />
          <Route path="/inventory/suppliers/create" element={<SupplierCreatePage />} />
          <Route path="/inventory/customers" element={<CustomersPage />} />
          <Route path="/inventory/customers/:id" element={<CustomerDetailPage />} />
          <Route path="/inventory/purchases" element={<PurchaseListPage />} />
          <Route path="/inventory/purchases/create" element={<PurchaseCreatePage />} />
          <Route path="/inventory/purchases/:id" element={<PurchaseDetailPage />} />
          <Route path="/inventory/alerts" element={<StockAlertsPage />} />
          <Route path="/inventory/categories" element={<CategoryListPage />} />
          <Route path="/inventory/boms/create" element={<Navigate to="/manufacturing/boms/create" replace />} />
          <Route path="/inventory/finished-goods" element={<FinishedGoodsPage />} />
          <Route path="/inventory/finished-goods/:id" element={<FinishedGoodDetailPage />} />
          <Route path="/inventory/finished-goods/create" element={<CreateArticlePage />} />
          <Route path="/inventory/production" element={<Navigate to="/manufacturing/work-orders" replace />} />
          <Route path="/inventory/production/:id" element={<Navigate to="/manufacturing/work-orders/:id" replace />} />

          {/* Sales module */}
          <Route path="/sales/customers" element={<CustomerListPage />} />
          <Route path="/sales/customers/create" element={<CustomerCreatePage />} />
          <Route path="/sales/orders" element={<SalesOrderListPage />} />
          <Route path="/sales/orders/create" element={<SalesOrderCreatePage />} />
          <Route path="/sales/orders/:id" element={<SalesOrderDetailPage />} />
          <Route path="/sales-orders" element={<Navigate to="/sales/orders" replace />} />
          <Route path="/sales/invoices" element={<SalesInvoiceListPage />} />
          <Route path="/sales/invoices/create" element={<SalesInvoiceCreatePage />} />
          <Route path="/sales/invoices/:id/edit" element={<SalesInvoiceCreatePage />} />
          <Route path="/sales/invoices/:id" element={<SalesInvoiceDetailPage />} />
          <Route path="/sales-invoices" element={<Navigate to="/sales/invoices" replace />} />

          {/* Manufacturing module */}
          <Route path="/manufacturing/boms" element={<BomListPage />} />
          <Route path="/manufacturing/boms/create" element={<BomCreatePage />} />
          <Route path="/manufacturing/work-orders" element={<WorkOrderListPage />} />
          <Route path="/manufacturing/work-orders/create" element={<WorkOrderCreatePage />} />
          <Route path="/manufacturing/work-orders/:id" element={<WorkOrderDetailPage />} />

          {/* Finance module */}
          <Route path="/finance/payments" element={<PaymentListPage />} />
          <Route path="/finance/payments/create" element={<PaymentCreatePage />} />
          <Route path="/finance/expenses" element={<ExpenseListPage />} />
          <Route path="/finance/expenses/create" element={<ExpenseCreatePage />} />
          <Route path="/payments" element={<Navigate to="/finance/payments" replace />} />
          <Route path="/expenses" element={<Navigate to="/finance/expenses" replace />} />

          <Route path="/exports" element={<ExportCenterPage />} />
          <Route path="/reports" element={<Navigate to="/reports" replace />} />
          <Route path="/data-entry" element={<DataEntry />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/admin" element={<Navigate to="/admin/users" replace />} />
          <Route path="/admin/users" element={<AdminOnlyRoute><AdminUsers /></AdminOnlyRoute>} />
          <Route path="/admin/invitations" element={<AdminOnlyRoute><AdminInvitations /></AdminOnlyRoute>} />
          <Route path="/indicators" element={<Navigate to="/projects" replace />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
};

export default App;
