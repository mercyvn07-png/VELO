import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LayoutShell } from './components/LayoutShell';
import { AppProvider, useApp } from './context/AppContext';
import { t } from './i18n/translations';
import {
  AdminDashboardPage,
  DemoSimulatorPage,
  DriverAppealReviewPage,
  NotificationsCentrePage,
  ReportModerationPage,
} from './pages/AdminAndUtilityPages';
import {
  CommunityDashboardPage,
  CommunityMapPage,
  CommunityReportFormPage,
  MyReportsPage,
  ReportTrackingPage,
} from './pages/CommunityPages';
import {
  EmergencyCardPage,
  EmergencyContactsPage,
  EmergencySosPage,
  EmergencyStatusPage,
} from './pages/EmergencyPages';
import { EmpowerHerPage } from './pages/EmpowerHerPage';
import { HomeDashboardPage } from './pages/HomeDashboardPage';
import { IntegrationAuditPage, ProtectionHubPage, TravelHubPage } from './pages/HubPages';
import {
  ActiveJourneyMapPage,
  JourneyAnomaliesPage,
  JourneyTimelinePage,
  SafeArrivalPage,
  SafeStopsPage,
} from './pages/JourneyGuardPages';
import { LegalAidFirPage, LegalAwarenessPage } from './pages/LegalAidPages';
import {
  FareCheckerPage,
  JourneyPlannerPage,
  SafePickupsPage,
  TransportComparisonPage,
  TravelBriefingPage,
} from './pages/PlannerPages';
import { LandingPage, LoginPage, OnboardingPage, SignupPage } from './pages/PublicAuthPages';
import {
  AddGuardianPage,
  GuardianDashboardPage,
  GuardianInvitationsPage,
  GuardianLiveJourneyPage,
  SafeCircleManagePage,
} from './pages/SafeCirclePages';
import {
  AccessibilitySettingsPage,
  LanguageSettingsPage,
  PersonalSafetyCentrePage,
  PrivacyDashboardPage,
  TravelHistoryPage,
  UserProfilePage,
} from './pages/SafetyCentreProfilePages';
import {
  DriverDetailsPage,
  DriverReputationPage,
  ManualVehicleEntryPage,
  PlateScannerPage,
} from './pages/VerifyTransportPages';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading, lang } = useApp();
  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-[var(--text-muted)]">{t(lang, 'loading_velo')}</div>;
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RequireRole({ roles, children }: { roles: Array<'passenger' | 'guardian' | 'admin'>; children: React.ReactNode }) {
  const { user } = useApp();
  if (!user || !roles.includes(user.role)) {
    return <Navigate to="/app/home" replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route
            path="/onboarding"
            element={
              <RequireAuth>
                <OnboardingPage />
              </RequireAuth>
            }
          />

          <Route
            path="/app"
            element={
              <RequireAuth>
                <LayoutShell />
              </RequireAuth>
            }
          >
            <Route index element={<Navigate to="/app/home" replace />} />
            <Route path="home" element={<HomeDashboardPage />} />

            {/* Clean 5-Section Hubs */}
            <Route path="travel" element={<TravelHubPage />} />
            <Route path="protection" element={<ProtectionHubPage />} />
            <Route path="empower" element={<EmpowerHerPage />} />
            <Route path="transparency" element={<IntegrationAuditPage />} />

            {/* LegalAid — Know Your Rights. Get Support. */}
            <Route path="legalaid" element={<LegalAidFirPage />} />
            <Route path="legalaid/awareness" element={<LegalAwarenessPage />} />

            {/* Module A: Smart Travel Planner & Mobility Scorecard */}
            <Route path="plan" element={<JourneyPlannerPage />} />
            <Route path="plan/compare" element={<TransportComparisonPage />} />
            <Route path="plan/fare-checker" element={<FareCheckerPage />} />
            <Route path="plan/briefing" element={<TravelBriefingPage />} />
            <Route path="plan/safe-pickups" element={<SafePickupsPage />} />

            {/* Module B: Verify Transport */}
            <Route path="verify" element={<PlateScannerPage />} />
            <Route path="verify/manual" element={<ManualVehicleEntryPage />} />
            <Route path="verify/driver/:driverId?" element={<DriverDetailsPage />} />
            <Route path="verify/reputation/:driverId?" element={<DriverReputationPage />} />

            {/* Module C: JourneyGuard */}
            <Route path="journey" element={<ActiveJourneyMapPage />} />
            <Route path="journey/timeline" element={<JourneyTimelinePage />} />
            <Route path="journey/anomalies" element={<JourneyAnomaliesPage />} />
            <Route path="journey/safe-stops" element={<SafeStopsPage />} />
            <Route path="journey/arrival" element={<SafeArrivalPage />} />

            {/* Module D: SafeCircle */}
            <Route path="safecircle" element={<SafeCircleManagePage />} />
            <Route path="safecircle/add" element={<AddGuardianPage />} />
            <Route path="safecircle/invitations" element={<GuardianInvitationsPage />} />

            {/* Module E: Smart Emergency SOS */}
            <Route path="sos" element={<EmergencySosPage />} />
            <Route path="sos/status" element={<EmergencyStatusPage />} />
            <Route path="sos/contacts" element={<EmergencyContactsPage />} />
            <Route path="sos/card" element={<EmergencyCardPage />} />

            {/* Module F: Community Intelligence */}
            <Route path="community" element={<CommunityDashboardPage />} />
            <Route path="community/map" element={<CommunityMapPage />} />
            <Route path="community/report" element={<CommunityReportFormPage />} />
            <Route path="community/my-reports" element={<MyReportsPage />} />
            <Route path="community/track/:trackingCode?" element={<ReportTrackingPage />} />

            {/* Module G & Profile */}
            <Route path="safety-centre" element={<PersonalSafetyCentrePage />} />
            <Route path="safety-centre/history" element={<TravelHistoryPage />} />
            <Route path="safety-centre/privacy" element={<PrivacyDashboardPage />} />
            <Route path="safety-centre/accessibility" element={<AccessibilitySettingsPage />} />
            <Route path="safety-centre/language" element={<LanguageSettingsPage />} />
            <Route path="profile" element={<UserProfilePage />} />

            {/* Utilities */}
            <Route path="notifications" element={<NotificationsCentrePage />} />
            <Route path="demo" element={<DemoSimulatorPage />} />
          </Route>

          {/* Separate Guardian Dashboard */}
          <Route
            path="/guardian"
            element={
              <RequireAuth>
                <RequireRole roles={['guardian', 'admin']}>
                  <LayoutShell />
                </RequireRole>
              </RequireAuth>
            }
          >
            <Route index element={<GuardianDashboardPage />} />
            <Route path="journey/:journeyId" element={<GuardianLiveJourneyPage />} />
          </Route>

          {/* Separate Admin & Moderation Dashboard */}
          <Route
            path="/admin"
            element={
              <RequireAuth>
                <RequireRole roles={['admin']}>
                  <LayoutShell />
                </RequireRole>
              </RequireAuth>
            }
          >
            <Route index element={<AdminDashboardPage />} />
            <Route path="moderation" element={<ReportModerationPage />} />
            <Route path="appeals" element={<DriverAppealReviewPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
