import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import AuthLoadingScreen from "./AuthLoadingScreen.jsx";
import SessionErrorScreen from "./SessionErrorScreen.jsx";

function ProtectedRoute({ children }) {
  const { authStatus, user } = useAuth();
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

  return children ?? <Outlet key={user?._id || "authenticated"} />;
}

export default ProtectedRoute;
