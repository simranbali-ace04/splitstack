import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/auth/ProtectedRoute.jsx";
import PublicOnlyRoute from "./components/auth/PublicOnlyRoute.jsx";
import AppLayout from "./components/layout/AppLayout.jsx";
import ComingSoonPage from "./pages/ComingSoonPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import DesignPreviewPage from "./pages/DesignPreviewPage.jsx";
import LandingPage from "./pages/LandingPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";

function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/design-preview" element={<DesignPreviewPage />} />

      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route
            path="/groups"
            element={
              <ComingSoonPage
                title="Groups"
                description="Group management is planned for a later phase. Your current groups and balances are already summarised on the dashboard."
              />
            }
          />
          <Route
            path="/groups/new"
            element={
              <ComingSoonPage
                title="New group"
                description="Creating groups from the app is planned for a later phase. No group has been created or changed."
              />
            }
          />
          <Route
            path="/groups/:groupId"
            element={
              <ComingSoonPage
                title="Group details"
                description="Group details, expenses, and balances are planned for a later phase."
              />
            }
          />
          <Route
            path="/expenses"
            element={
              <ComingSoonPage
                title="Expenses"
                description="A cross-group expense view is planned for a later phase."
              />
            }
          />
          <Route
            path="/settlements"
            element={
              <ComingSoonPage
                title="Settlements"
                description="Settlement suggestions are shown as a count on the dashboard for now. A settlements archive is planned for a later phase."
              />
            }
          />
          <Route
            path="/activity"
            element={
              <ComingSoonPage
                title="Activity"
                description="Recent expense-derived activity is planned for a later phase."
              />
            }
          />
          <Route
            path="/profile"
            element={
              <ComingSoonPage
                title="Profile"
                description="Profile details are planned for a later phase. You can view your signed-in name and email in the sidebar."
              />
            }
          />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
