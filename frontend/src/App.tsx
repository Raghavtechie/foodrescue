import { lazy, Suspense, useEffect, type ComponentType, type ReactNode } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { PublicLayout } from './components/PublicLayout'
import { ServerWaking } from './components/ServerWaking'
import { PageSpinner } from './components/ui'
import { useI18n } from './i18n'
import { useAuth } from './lib/auth'
import { useLiveNotifications } from './lib/notifications'
import { HomePage } from './pages/public/HomePage'
import { FoodSafetyPage } from './pages/public/FoodSafetyPage'
import { ImpactPage } from './pages/public/ImpactPage'
import { AboutPage, DonorsPage, HowItWorksPage, NgosPage, VolunteerPage } from './pages/public/InfoPages'
import { CreditsPage } from './pages/public/CreditsPage'
import { PrivacyPage, TermsPage } from './pages/public/LegalPages'
import { ContactPage, FaqPage } from './pages/public/SupportPages'
import { ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage } from './pages/auth/AccountPages'
import { LoginPage } from './pages/auth/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { RequireAuth } from './lib/auth'
import type { Role } from './lib/types'

// Pages that pull in Leaflet, and everything behind sign-in, load on demand: a first-time visitor on a phone
// only downloads the public site.
function named<M, K extends keyof M>(load: () => Promise<M>, key: K) {
  return lazy(async () => ({ default: (await load())[key] as ComponentType }))
}
const publicPages = () => import('./pages/public/lazy')
const FindFoodPage = named(publicPages, 'FindFoodPage')
const DonationDetailPage = named(publicPages, 'DonationDetailPage')
const MapPage = named(publicPages, 'MapPage')
const RegisterPage = named(publicPages, 'RegisterPage')
const memberPages = () => import('./pages/dashboard/lazy')
const DashboardLayout = named(memberPages, 'DashboardLayout')
const OverviewPage = named(memberPages, 'OverviewPage')
const MyListingsPage = named(memberPages, 'MyListingsPage')
const NewDonationPage = named(memberPages, 'NewDonationPage')
const ManageListingPage = named(memberPages, 'ManageListingPage')
const EditDonationPage = named(memberPages, 'EditDonationPage')
const ReservationsPage = named(memberPages, 'ReservationsPage')
const MyMissionsPage = named(memberPages, 'MyMissionsPage')
const MissionDetailPage = named(memberPages, 'MissionDetailPage')
const OpportunitiesPage = named(memberPages, 'OpportunitiesPage')
const VolunteerProfilePage = named(memberPages, 'VolunteerProfilePage')
const OrganizationPage = named(memberPages, 'OrganizationPage')
const NotificationsPage = named(memberPages, 'NotificationsPage')
const ComplaintsPage = named(memberPages, 'ComplaintsPage')
const ProfilePage = named(memberPages, 'ProfilePage')
const adminPages = () => import('./pages/admin/lazy')
const AdminQueuesPage = named(adminPages, 'AdminQueuesPage')
const AdminListingsPage = named(adminPages, 'AdminListingsPage')
const AdminOrganizationsPage = named(adminPages, 'AdminOrganizationsPage')
const AdminVolunteersPage = named(adminPages, 'AdminVolunteersPage')
const AdminUsersPage = named(adminPages, 'AdminUsersPage')
const AdminUserDetailPage = named(adminPages, 'AdminUserDetailPage')
const AdminComplaintsPage = named(adminPages, 'AdminComplaintsPage')
const AdminMissionsPage = named(adminPages, 'AdminMissionsPage')
const AdminAnalyticsPage = named(adminPages, 'AdminAnalyticsPage')
const AdminAuditPage = named(adminPages, 'AdminAuditPage')

const MEMBERS: Role[] = ['INDIVIDUAL_DONOR', 'BUSINESS_DONOR', 'NGO', 'VOLUNTEER', 'RECIPIENT']
const DONORS: Role[] = ['INDIVIDUAL_DONOR', 'BUSINESS_DONOR']
const REQUESTERS: Role[] = ['NGO', 'RECIPIENT']

/** Screens for some roles only; anyone else is sent to their own dashboard home. */
function Only({ roles, children }: { roles: Role[]; children: ReactNode }) {
  return <RequireAuth roles={roles}>{children}</RequireAuth>
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export default function App() {
  const { user } = useAuth()
  const { t } = useI18n()
  useLiveNotifications(!!user)
  useEffect(() => {
    document.title = `FoodRescue: ${t('brand.tagline')}`
  }, [t])

  return (
    <>
      <ScrollToTop />
      <ServerWaking />
      <Suspense fallback={<PageSpinner />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="donations" element={<FindFoodPage />} />
          <Route path="donations/:id" element={<DonationDetailPage />} />
          <Route path="map" element={<MapPage />} />
          <Route path="how-it-works" element={<HowItWorksPage />} />
          <Route path="donors" element={<DonorsPage />} />
          <Route path="ngos" element={<NgosPage />} />
          <Route path="volunteer" element={<VolunteerPage />} />
          <Route path="impact" element={<ImpactPage />} />
          <Route path="food-safety" element={<FoodSafetyPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="faq" element={<FaqPage />} />
          <Route path="contact" element={<ContactPage />} />
          <Route path="credits" element={<CreditsPage />} />
          <Route path="terms" element={<TermsPage />} />
          <Route path="privacy" element={<PrivacyPage />} />
          <Route path="*" element={<NotFoundPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route path="verify-email" element={<VerifyEmailPage />} />
        </Route>
        <Route path="admin" element={<RequireAuth roles={['ADMIN']}><DashboardLayout /></RequireAuth>}>
          <Route index element={<AdminQueuesPage />} />
          <Route path="listings" element={<AdminListingsPage />} />
          <Route path="organizations" element={<AdminOrganizationsPage />} />
          <Route path="volunteers" element={<AdminVolunteersPage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="users/:id" element={<AdminUserDetailPage />} />
          <Route path="complaints" element={<AdminComplaintsPage />} />
          <Route path="missions" element={<AdminMissionsPage />} />
          <Route path="missions/:id" element={<MissionDetailPage />} />
          <Route path="analytics" element={<AdminAnalyticsPage />} />
          <Route path="audit" element={<AdminAuditPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        <Route path="dashboard" element={<RequireAuth roles={MEMBERS}><DashboardLayout /></RequireAuth>}>
          <Route index element={<OverviewPage />} />
          <Route path="donations" element={<Only roles={DONORS}><MyListingsPage /></Only>} />
          <Route path="donations/new" element={<Only roles={DONORS}><NewDonationPage /></Only>} />
          <Route path="donations/:id" element={<Only roles={DONORS}><ManageListingPage /></Only>} />
          <Route path="donations/:id/edit" element={<Only roles={DONORS}><EditDonationPage /></Only>} />
          <Route path="reservations" element={<Only roles={REQUESTERS}><ReservationsPage /></Only>} />
          <Route path="missions" element={<Only roles={[...REQUESTERS, 'VOLUNTEER']}><MyMissionsPage /></Only>} />
          <Route path="missions/:id" element={<MissionDetailPage />} />
          <Route path="opportunities" element={<Only roles={['VOLUNTEER']}><OpportunitiesPage /></Only>} />
          <Route path="volunteer" element={<Only roles={['VOLUNTEER']}><VolunteerProfilePage /></Only>} />
          <Route path="organization" element={<Only roles={['NGO', 'BUSINESS_DONOR']}><OrganizationPage /></Only>} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="complaints" element={<ComplaintsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
      </Suspense>
    </>
  )
}
