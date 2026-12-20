// Types mirror the backend DTOs (Java records). Instants arrive as ISO-8601 strings, BigDecimals as numbers.
// The backend leaves null fields out of its JSON, so a field typed `X | null` may be missing (undefined):
// always test such fields with `== null` / `!= null` or `??`, never `=== null`.

export type Role = 'INDIVIDUAL_DONOR' | 'BUSINESS_DONOR' | 'NGO' | 'VOLUNTEER' | 'RECIPIENT' | 'ADMIN'
export type UserStatus = 'ACTIVE' | 'SUSPENDED'
export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED'

export const ROLES: Role[] = ['INDIVIDUAL_DONOR', 'BUSINESS_DONOR', 'NGO', 'VOLUNTEER', 'RECIPIENT', 'ADMIN']
export const isDonor = (r?: Role | null) => r === 'INDIVIDUAL_DONOR' || r === 'BUSINESS_DONOR'
export const isRequester = (r?: Role | null) => r === 'NGO' || r === 'RECIPIENT'
export const isOrgRole = (r?: Role | null) => r === 'NGO' || r === 'BUSINESS_DONOR'

export type Page<T> = { items: T[]; page: number; size: number; totalItems: number; totalPages: number }

export type User = {
  id: string
  email: string
  fullName: string
  phone: string | null
  role: Role
  status: UserStatus
  emailVerified: boolean
  city: string | null
  latitude: number | null
  longitude: number | null
  preferredLanguage: string | null
  createdAt: string
  organization: { id: string; name: string; type: string; verificationStatus: VerificationStatus } | null
}

// ---- donations

export const CATEGORIES = ['PREPARED_MEALS', 'FRUITS', 'VEGETABLES', 'BAKERY', 'PACKAGED_GROCERIES', 'DAIRY', 'OTHER'] as const
export type Category = (typeof CATEGORIES)[number]
export const FOOD_TYPES = ['PREPARED', 'PACKAGED', 'RAW_PRODUCE'] as const
export type FoodType = (typeof FOOD_TYPES)[number]
export const DIETS = ['VEG', 'NON_VEG', 'VEGAN'] as const
export type Diet = (typeof DIETS)[number]
export const UNITS = ['KG', 'SERVINGS', 'PACKETS', 'LITRES', 'ITEMS'] as const
export type Unit = (typeof UNITS)[number]
export const STORAGES = ['ROOM_TEMPERATURE', 'REFRIGERATED', 'FROZEN'] as const
export type Storage = (typeof STORAGES)[number]
export const ALLERGENS = ['GLUTEN', 'MILK', 'EGGS', 'PEANUTS', 'TREE_NUTS', 'SOY', 'FISH', 'SHELLFISH', 'SESAME', 'MUSTARD'] as const
export type DonationStatus = 'PENDING_REVIEW' | 'AVAILABLE' | 'FULLY_RESERVED' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED' | 'REJECTED'
export type Urgency = 'CRITICAL' | 'HIGH' | 'NORMAL'

export type SafetyCheck = { code: string; outcome: string; message: string; createdAt: string; humanReview: boolean }

export type MatchComponent = { name: string; points: number; max: number; explanation: string }
export type MatchResult = {
  donationId: string
  eligible: boolean
  score: number
  distanceKm: number | null
  urgency: Urgency
  breakdown: MatchComponent[]
  reason: string | null
}

export type Donation = {
  id: string
  title: string
  description: string | null
  category: Category
  foodType: FoodType
  diet: Diet
  quantity: number
  availableQuantity: number
  unit: Unit
  estimatedWeightKg: number | null
  preparedAt: string
  bestBefore: string | null
  collectBy: string
  storage: Storage
  allergens: string[]
  hygieneAttested: boolean
  city: string
  latitude: number
  longitude: number
  locationApproximate: boolean
  pickupAddress: string | null
  pickupInstructions: string | null
  directionsUrl: string | null
  household: boolean
  status: DonationStatus
  urgency: Urgency
  donorName: string
  donorVerified: boolean
  donorId: string | null
  imageUrls: string[]
  createdAt: string
  distanceKm: number | null
  reviewNotes: string | null
  possibleDuplicateOf: string | null
  safetyChecks: SafetyCheck[] | null
  match: MatchResult | null
  canEdit: boolean
  canReserve: boolean
}

export type DonationRequest = {
  title: string
  description: string | null
  category: Category
  foodType: FoodType
  diet: Diet
  quantity: number
  unit: Unit
  estimatedWeightKg: number | null
  preparedAt: string
  bestBefore: string | null
  collectBy: string
  storage: Storage
  allergens: string[]
  hygieneAttested: boolean
  pickupAddress: string
  city: string
  latitude: number
  longitude: number
  pickupInstructions: string | null
  confirmNotDuplicate: boolean
}

export type CreateResult = { donation: Donation; warnings: string[] }

// ---- reservations and missions

export type ReservationStatus = 'HELD' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED' | 'RELEASED'
export type Reservation = {
  id: string
  donationId: string
  donationTitle: string
  donationCity: string
  unit: Unit
  quantity: number
  status: ReservationStatus
  expiresAt: string
  collectBy: string
  note: string | null
  requesterId: string
  requesterName: string
  requesterRole: Role
  missionId: string | null
  missionStatus: MissionStatus | null
  createdAt: string
}
export type StatusEvent = { fromStatus: string | null; toStatus: string; note: string | null; createdAt: string }

export type MissionStatus = 'PENDING' | 'ASSIGNED' | 'PICKUP_STARTED' | 'COLLECTED' | 'DELIVERED' | 'CANCELLED' | 'FAILED'
export type MissionAction = 'CANCELLED' | 'ACCEPT' | 'DECLINE' | 'PICKUP_STARTED' | 'COLLECTED' | 'DELIVERED' | 'FAILED' | 'CONFIRM_RECEIPT'

export type Mission = {
  id: string
  status: MissionStatus
  selfPickup: boolean
  reservationId: string
  donationId: string
  donationTitle: string
  category: Category
  quantity: number
  unit: Unit
  collectBy: string
  urgency: Urgency
  donorName: string
  donorPhone: string | null
  pickupCity: string
  pickupAddress: string | null
  pickupLatitude: number
  pickupLongitude: number
  pickupApproximate: boolean
  pickupInstructions: string | null
  pickupDirectionsUrl: string | null
  coordinatorName: string
  coordinatorPhone: string | null
  volunteerId: string | null
  volunteerName: string | null
  volunteerPhone: string | null
  dropAddress: string | null
  dropLatitude: number | null
  dropLongitude: number | null
  dropDirectionsUrl: string | null
  notes: string | null
  failureReason: string | null
  assignedAt: string | null
  pickupStartedAt: string | null
  collectedAt: string | null
  deliveredAt: string | null
  deliveryConfirmedAt: string | null
  createdAt: string
  distanceKm: number | null
  allowedActions: MissionAction[]
  events: StatusEvent[] | null
}

export type VolunteerSuggestion = {
  volunteerId: string
  name: string
  vehicleType: string
  distanceKm: number
  score: number
  availableNow: boolean
  activeMissions: number
  reliability: number | null
  reasons: string[]
}

// ---- notifications

export type Notification = {
  id: number
  type: string
  title: string
  body: string
  link: string | null
  read: boolean
  createdAt: string
}

// ---- organizations and volunteers

export type Organization = {
  id: string
  type: 'NGO' | 'BUSINESS'
  name: string
  registrationNumber: string | null
  fssaiLicense: string | null
  address: string | null
  city: string | null
  latitude: number | null
  longitude: number | null
  description: string | null
  phone: string | null
  dailyCapacityKg: number | null
  serviceRadiusKm: number
  vegOnly: boolean
  acceptedCategories: string[]
  excludedAllergens: string[]
  beneficiariesServed: number | null
  verificationStatus: VerificationStatus
  createdAt: string
}

export const DOC_TYPES = ['REGISTRATION_CERTIFICATE', 'FSSAI_LICENCE', 'TAX_EXEMPTION_80G', 'ID_PROOF', 'ADDRESS_PROOF', 'OTHER'] as const
export type VerificationDocument = {
  id: string
  docType: string
  originalName: string
  contentType: string
  sizeBytes: number
  uploadedAt: string
  downloadUrl?: string
}

export type PublicNgo = {
  id: string
  name: string
  city: string | null
  latitude: number
  longitude: number
  description: string | null
  vegOnly: boolean
  distanceKm: number | null
}

export const VEHICLES = ['NONE', 'BICYCLE', 'TWO_WHEELER', 'CAR', 'VAN'] as const
// The backend stores and accepts three-letter day codes (VolunteerController.DAYS).
export const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const
export type VolunteerProfile = {
  userId: string
  fullName: string
  vehicleType: string
  availableDays: string[]
  availableFrom: string | null
  availableTo: string | null
  serviceRadiusKm: number
  bio: string | null
  verificationStatus: VerificationStatus
  acceptingMissions: boolean
  deliveredMissions: number
  failedMissions: number
}

export type NearbyVolunteer = {
  userId: string
  firstName: string
  vehicleType: string
  approxLatitude: number
  approxLongitude: number
  distanceKm: number
}

// ---- reviews and complaints

export type Review = {
  id: string
  missionId: string
  reviewerId: string
  reviewerName: string
  reviewerRole: Role
  subjectId: string
  rating: number
  comment: string | null
  createdAt: string
}
export type MissionReviews = { canReview: { userId: string; name: string; role: Role }[]; reviews: Review[] }
export type RatingSummary = { userId: string; count: number; average: number | null }

export const COMPLAINT_CATEGORIES = ['FOOD_SAFETY', 'MISREPRESENTATION', 'NO_SHOW', 'BEHAVIOUR', 'FRAUD', 'OTHER'] as const
export type ComplaintStatus = 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'DISMISSED'
export type Complaint = {
  id: string
  category: string
  description: string
  status: ComplaintStatus
  resolution: string | null
  donationId: string | null
  donationTitle: string | null
  subjectUserId: string | null
  subjectName: string | null
  reporterId: string
  reporterName: string
  createdAt: string
  resolvedAt: string | null
}

// ---- analytics

export type Totals = { deliveries: number; kg: number; meals: number; donors: number; recipients: number }
export type CategoryRow = { category: Category; deliveries: number; kg: number; meals: number }
export type WeekRow = { weekStart: string; deliveries: number; kg: number; meals: number }
export type ImpactSummary = { allTime: Totals; last30Days: Totals; byCategory: CategoryRow[]; weekly: WeekRow[] }
export type PublicImpact = {
  impact: ImpactSummary
  verifiedNgos: number
  activeVolunteers30Days: number
  methodology: string
  generatedAt: string
}
export type MyDashboard = {
  scope: 'DONOR' | 'RECIPIENT' | 'VOLUNTEER' | 'ALL'
  impact: ImpactSummary
  activity: Record<string, unknown>
  rating: RatingSummary | null
  methodology: string
}
export type AdminOverview = {
  impact: ImpactSummary
  usersByRole: Record<string, number>
  donationsByStatus: Record<string, number>
  missionsByStatus: Record<string, number>
  activeDonors30Days: number
  activeVolunteers30Days: number
  fulfilmentRate30Days: number | null
  expiryRate30Days: number | null
  avgMinutesAssignToCollect30Days: number | null
  methodology: string
}
export type OrganizationPerformance = {
  organizationId: string
  name: string
  type: string
  city: string | null
  verificationStatus: VerificationStatus
  reservations: number
  reservationsExpired: number
  reservationsCancelled: number
  holdExpiryRate: number | null
  deliveriesReceived: number
  kgReceived: number
  deliveriesDonated: number
  kgDonated: number
  averageRating: number | null
  ratingCount: number
}
export type DayForecast = { date: string; weekday: string; expectedKg: number; expectedMeals: number; kgByCategory: Record<string, number> }
export type Forecast = {
  available: boolean
  message: string | null
  daysOfHistory: number
  confidence: string | null
  nextSevenDays: DayForecast[]
  method: string
}

// ---- admin

export type QueueSummary = {
  organizationsPending: number
  volunteersPending: number
  donationsPendingReview: number
  complaintsOpen: number
  complaintsInReview: number
  usersSuspended: number
}
export type VolunteerAdmin = {
  userId: string
  fullName: string
  email: string
  city: string | null
  vehicleType: string
  serviceRadiusKm: number
  verificationStatus: VerificationStatus
  acceptingMissions: boolean
  userStatus: UserStatus
}
export type OrganizationAdmin = { organization: Organization; ownerId: string; ownerName: string; ownerEmail: string }
export type VerificationRecord = {
  subjectType: string
  subjectId: string
  decision: string
  reviewerId: string | null
  notes: string | null
  createdAt: string
}
export type UserDetail = {
  user: User
  organization: Organization | null
  volunteer: VolunteerAdmin | null
  documents: VerificationDocument[]
  verificationHistory: VerificationRecord[]
  rating: RatingSummary | null
  openComplaintsAboutUser: number
}
export type SuspendResult = { user: User; missionsReleased: number; missionsUnderway: number }
export type AuditEntry = {
  id: number
  actorId: string | null
  action: string
  entityType: string | null
  entityId: string | null
  details: string | null
  ipAddress: string | null
  createdAt: string
}
