import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import AuthLoadingScreen from "./AuthLoadingScreen.jsx";
import SessionErrorScreen from "./SessionErrorScreen.jsx";

function ProtectedRoute({ children }) {
  const { authStatus } = useAuth();
  const location = useLocation();

  if (authStatus === "loading") {
    return <AuthLoadingScreen />;
  }

  if (authStatus === "error") {
    return <SessionErrorScreen />;
  }

  if (authStatus !== "authenticated") {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children ?? <Outlet />;
}

export default ProtectedRoute;
