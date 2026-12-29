import { Navigate, Route, Routes } from "react-router-dom";
import DesignPreviewPage from "./pages/DesignPreviewPage.jsx";

function App() {
  return (
    <Routes>
      <Route path="/" element={<DesignPreviewPage />} />
      <Route path="/design-preview" element={<DesignPreviewPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
