import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { api } from "./app/api";
import { store, useAppSelector } from "./app/store";
import Layout from "./components/Layout";
import Toasts from "./components/Toasts";
import "./index.css";
import DashboardPage from "./pages/DashboardPage";
import LoginPage from "./pages/LoginPage";

const InventoryPage = lazy(() => import("./pages/InventoryPage"));
const OrdersPage = lazy(() => import("./pages/OrdersPage"));
const OrderPage = lazy(() => import("./pages/OrderPage"));
const ProductsPage = lazy(() => import("./pages/ProductsPage"));
const ProductPage = lazy(() => import("./pages/ProductPage"));
const CategoriesPage = lazy(() => import("./pages/CategoriesPage"));
const ReturnsPage = lazy(() => import("./pages/ReturnsPage"));
const CustomersPage = lazy(() => import("./pages/CustomersPage"));
const CustomerPage = lazy(() => import("./pages/CustomerPage"));
const NotificationsPage = lazy(() => import("./pages/NotificationsPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));

function App() {
  // Signs in again with the refresh cookie after a page reload.
  api.useRestoreQuery();
  const state = useAppSelector(({ session }) => session.state);
  if (state === "checking") return <p role="status" className="p-10 text-center text-umber">Loading…</p>;
  if (state === "out") return <LoginPage />;
  return (
    <Suspense>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<DashboardPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:id" element={<OrderPage />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="products/:id" element={<ProductPage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="returns/:id?" element={<ReturnsPage />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="customers/:id" element={<CustomerPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <App />
        <Toasts />
      </BrowserRouter>
    </Provider>
  </StrictMode>,
);
