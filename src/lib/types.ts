export type CabinClass = "economy" | "premium_economy" | "business" | "first";
export type FlightStatus = "scheduled" | "boarding" | "departed" | "cancelled";
export type TicketStatus = "pending_payment" | "confirmed" | "checked_in" | "cancelled";
export type PaymentMethod = "free" | "gamepass" | "devproduct" | "miles" | "voucher" | "sandbox";

export const CABINS: CabinClass[] = ["first", "business", "premium_economy", "economy"];
export const CABIN_LABEL: Record<CabinClass, string> = {
  first: "First Class",
  business: "Business Class",
  premium_economy: "Premium Economy",
  economy: "Economy Class",
};

export interface Flight {
  id: string;
  flight_number: string;
  origin_code: string;
  origin_city: string;
  destination_code: string;
  destination_city: string;
  departure_time: string;
  arrival_time: string;
  aircraft: string;
  gate: string;
  terminal: string;
  economy_price_robux: number;
  premium_economy_price_robux: number;
  business_price_robux: number;
  first_price_robux: number;
  economy_miles_price: number;
  premium_economy_miles_price: number;
  business_miles_price: number;
  first_miles_price: number;
  miles_earned_economy: number;
  miles_earned_premium_economy: number;
  miles_earned_business: number;
  miles_earned_first: number;
  business_gamepass_id: number | null;
  first_gamepass_id: number | null;
  business_devproduct_id: number | null;
  first_devproduct_id: number | null;
  status: FlightStatus;
  total_seats: number;
  source: "manual" | "auto" | "import";
  booking_opens_at: string | null;
  cabins_offered: CabinClass[];
  created_at: string;
}

/** A flight as sent to the browser: live status, duration and seats left per cabin. */
export interface FlightView extends Flight {
  effective_status: FlightStatus;
  /** Booking is open only on the day of the flight, until departure. */
  bookable: boolean;
  opens_at: string;
  duration_minutes: number;
  availability: Record<CabinClass, number>;
}

export interface Ticket {
  id: string;
  booking_ref: string;
  flight_id: string;
  roblox_user_id: number;
  roblox_username: string;
  cabin_class: CabinClass;
  seat_number: string;
  status: TicketStatus;
  robux_paid: number;
  miles_used: number;
  miles_awarded: number;
  payment_method: PaymentMethod;
  payment_reference: string | null;
  voucher_code: string | null;
  extras: Record<string, boolean>;
  fare_name: string;
  checked_in: boolean;
  passport_verified: boolean;
  checked_in_at: string | null;
  created_at: string;
}

export interface TicketWithFlight extends Ticket {
  flight: FlightView;
}

export interface RobloxLink {
  id: string;
  roblox_user_id: number;
  username: string;
  display_name: string;
  avatar_url: string | null;
  verification_code: string;
  verified: boolean;
  verified_at: string | null;
}

export interface LinkedSession {
  robloxUserId: number;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  verified: boolean;
}

export interface Account {
  balance: number;
  lifetime_earned: number;
  tier: "Silver" | "Gold" | "Platinum" | "Diamond";
}

export interface MilesTx {
  id: string;
  delta: number;
  reason: string;
  source: "website" | "roblox_game" | "admin";
  booking_ref: string | null;
  balance_after: number | null;
  created_at: string;
}

export interface CheckInLog {
  id: string;
  ticket_id: string | null;
  booking_ref: string | null;
  roblox_user_id: number;
  roblox_username: string | null;
  agent_name: string;
  result: string;
  notes: string | null;
  created_at: string;
}

export interface Voucher {
  code: string;
  max_cabin: CabinClass;
  max_uses: number;
  used_count: number;
  expires_at: string | null;
  active: boolean;
  note: string | null;
}

export interface Pass {
  key: "premium_economy" | "business" | "first" | "investor" | "investor_lite";
  label: string;
  description: string;
  price_robux: number;
  gamepass_id: number | null;
  cabin: CabinClass | null;
  monthly_points: number;
  lounge: boolean;
  sort: number;
  active: boolean;
}

export interface Airport {
  code: string;
  city: string;
}

export interface DaySummary {
  date: string; // YYYY-MM-DD (UTC)
  hasFlights: boolean;
  soldOut: boolean;
  notOpen: boolean;
  fromRobux: number | null;
}

export const TIER_THRESHOLDS: { tier: Account["tier"]; from: number }[] = [
  { tier: "Silver", from: 0 },
  { tier: "Gold", from: 2000 },
  { tier: "Platinum", from: 5000 },
  { tier: "Diamond", from: 10000 },
];
