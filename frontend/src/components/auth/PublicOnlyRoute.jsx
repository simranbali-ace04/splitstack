import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { getSafeRedirectPath } from "../../utils/getSafeRedirectPath.js";
import AuthLoadingScreen from "./AuthLoadingScreen.jsx";
import SessionErrorScreen from "./SessionErrorScreen.jsx";

function PublicOnlyRoute({ children }) {
  const { authStatus } = useAuth();
  const location = useLocation();

  if (authStatus === "loading") {
    return <AuthLoadingScreen />;
  }

  if (authStatus === "error") {
    return <SessionErrorScreen />;
  }

  if (authStatus === "authenticated") {
    return <Navigate to={getSafeRedirectPath(location.state?.from)} replace />;
  }

  return children ?? <Outlet />;
}

export default PublicOnlyRoute;
