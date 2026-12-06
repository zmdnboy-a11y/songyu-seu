import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import "./styles.css";
import { AuthProvider } from "./lib/auth";
import { AppLayout, PublicLayout } from "./components/Layouts";
import Home from "./pages/Home";
import { About, Privacy, Terms } from "./pages/Legal";
import { DevInbox, Forgot, Login, Register } from "./pages/AuthPages";
import Dashboard from "./pages/Dashboard";
import Survey from "./pages/Survey";
import Results, { ResultLetter } from "./pages/Results";
import Pool from "./pages/Pool";
import Profile from "./pages/Profile";
import Feedback from "./pages/Feedback";
import { OrgHome, OrgRegistrations, OrgReports, OrgSessionDetail, OrgSessionForm, OrgUsage } from "./pages/org/OrgPages";

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot" element={<Forgot />} />
          <Route path="/dev/inbox" element={<DevInbox />} />
        </Route>
        <Route path="/app" element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="pool" element={<Pool />} />
          <Route path="survey" element={<Survey />} />
          <Route path="results" element={<Results />} />
          <Route path="results/:sessionId" element={<ResultLetter />} />
          <Route path="profile" element={<Profile />} />
          <Route path="feedback" element={<Feedback />} />
          <Route path="org" element={<OrgHome />} />
          <Route path="org/new" element={<OrgSessionForm />} />
          <Route path="org/sessions/:id" element={<OrgSessionDetail />} />
          <Route path="org/registrations" element={<OrgRegistrations />} />
          <Route path="org/usage" element={<OrgUsage />} />
          <Route path="org/reports" element={<OrgReports />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
