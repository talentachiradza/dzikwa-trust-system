import React from "react";
import { Route, Routes, BrowserRouter as Router, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import RequireRole from "@/components/RequireRole";
import ScrollToTop from "@/components/ScrollToTop";
import AppLayout from "@/components/layout/AppLayout";
import LoginPage from "@/pages/LoginPage";
import DashboardPage from "@/pages/DashboardPage";
import BeneficiariesPage from "@/pages/BeneficiariesPage";
import BeneficiaryDetailPage from "@/pages/BeneficiaryDetailPage";
import BeneficiaryFormPage from "@/pages/BeneficiaryFormPage";
import ProgrammePage from "@/pages/ProgrammePage";
import FinancePage from "@/pages/FinancePage";
import MonitoringEvaluationPage from "@/pages/MonitoringEvaluationPage";
import UsersPage from "@/pages/UsersPage";
import SponsorshipPage from "@/pages/SponsorshipPage";
import DonorDonationPage from "@/pages/DonorDonationPage";
import ProjectsPage from "@/pages/ProjectsPage";
import ReportsPage from "@/pages/ReportsPage";
import DocumentsPage from "@/pages/DocumentsPage";
import StaffPage from "@/pages/StaffPage";
import AttendancePage from "@/pages/AttendancePage";
import LeavePage from "@/pages/LeavePage";
import AssetsPage from "@/pages/AssetsPage";
import SpecialGrantsPage from "@/pages/SpecialGrantsPage";
import VisitorsVolunteersPage from "@/pages/VisitorsVolunteersPage";
import NotificationSettingsPage from "@/pages/NotificationSettingsPage";
import NotFoundPage from "@/pages/NotFoundPage";

function App() {
  return (
    <AuthProvider>
      <Router>
        <ScrollToTop />
        <Toaster position="top-right" richColors />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<DashboardPage />} />
            <Route path="/beneficiaries" element={<BeneficiariesPage />} />
            <Route
              path="/beneficiaries/new"
              element={
                <RequireRole roles={["admin", "executive", "programme_manager", "education_staff", "wellbeing_staff", "edu4talent_staff", "refosec_staff", "finance_staff", "me_staff"]}>
                  <BeneficiaryFormPage />
                </RequireRole>
              }
            />
            <Route path="/beneficiaries/:id" element={<BeneficiaryDetailPage />} />
            <Route
              path="/beneficiaries/:id/edit"
              element={
                <RequireRole roles={["admin", "executive", "programme_manager", "education_staff", "wellbeing_staff", "edu4talent_staff", "refosec_staff", "finance_staff", "me_staff"]}>
                  <BeneficiaryFormPage />
                </RequireRole>
              }
            />
            <Route path="/programmes/:programmeId" element={<ProgrammePage />} />
            {/* Legacy Edu4Talent top-level route now redirects into Education */}
            <Route path="/programmes/edu4talent" element={<Navigate to="/programmes/education" replace />} />
            <Route
              path="/special-grants"
              element={
                <RequireRole roles={["admin", "executive", "programme_manager", "finance_staff", "me_staff", "board"]}>
                  <SpecialGrantsPage />
                </RequireRole>
              }
            />
            <Route path="/visitors-volunteers" element={<VisitorsVolunteersPage />} />
            <Route
              path="/sponsorship"
              element={
                <RequireRole roles={["admin", "executive", "programme_manager", "edu4talent_staff", "finance_staff", "me_staff", "board"]}>
                  <SponsorshipPage />
                </RequireRole>
              }
            />
            <Route
              path="/donors"
              element={
                <RequireRole roles={["admin", "executive", "programme_manager", "finance_staff", "me_staff", "board"]}>
                  <DonorDonationPage />
                </RequireRole>
              }
            />
            <Route
              path="/projects"
              element={
                <RequireRole roles={["admin", "executive", "programme_manager", "education_staff", "wellbeing_staff", "edu4talent_staff", "refosec_staff", "me_staff", "board"]}>
                  <ProjectsPage />
                </RequireRole>
              }
            />
            <Route
              path="/finance"
              element={
                <RequireRole roles={["admin", "executive", "finance_staff"]}>
                  <FinancePage />
                </RequireRole>
              }
            />
            <Route
              path="/monitoring-evaluation"
              element={
                <RequireRole roles={[
                  "admin",
                  "executive",
                  "programme_manager",
                  "education_staff",
                  "wellbeing_staff",
                  "edu4talent_staff",
                  "refosec_staff",
                  "finance_staff",
                  "me_staff",
                  "board",
                ]}>
                  <MonitoringEvaluationPage />
                </RequireRole>
              }
            />
            <Route
              path="/reports"
              element={
                <RequireRole roles={["admin", "executive", "programme_manager", "me_staff", "finance_staff", "board"]}>
                  <ReportsPage />
                </RequireRole>
              }
            />
            <Route
              path="/documents"
              element={
                <RequireRole roles={["admin", "executive", "programme_manager", "education_staff", "wellbeing_staff", "edu4talent_staff", "refosec_staff", "finance_staff", "me_staff", "board"]}>
                  <DocumentsPage />
                </RequireRole>
              }
            />
            <Route
              path="/staff"
              element={
                <RequireRole roles={["admin", "executive", "programme_manager", "education_staff", "wellbeing_staff", "edu4talent_staff", "refosec_staff", "finance_staff", "me_staff", "board"]}>
                  <StaffPage />
                </RequireRole>
              }
            />
            <Route
              path="/attendance"
              element={
                <RequireRole roles={["admin", "executive", "programme_manager", "education_staff", "wellbeing_staff", "edu4talent_staff", "refosec_staff", "finance_staff", "me_staff", "board"]}>
                  <AttendancePage />
                </RequireRole>
              }
            />
            <Route
              path="/leave"
              element={
                <RequireRole roles={["admin", "executive", "programme_manager", "education_staff", "wellbeing_staff", "edu4talent_staff", "refosec_staff", "finance_staff", "me_staff", "board"]}>
                  <LeavePage />
                </RequireRole>
              }
            />
            <Route
              path="/assets"
              element={
                <RequireRole roles={["admin", "executive", "programme_manager", "finance_staff", "me_staff", "board"]}>
                  <AssetsPage />
                </RequireRole>
              }
            />
            <Route
              path="/users"
              element={
                <RequireRole roles={["admin"]}>
                  <UsersPage />
                </RequireRole>
              }
            />
            <Route
              path="/notifications/settings"
              element={
                <RequireRole roles={["admin"]}>
                  <NotificationSettingsPage />
                </RequireRole>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
