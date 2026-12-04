// Drizzle table definitions. Mirrors design/schema.sql one-to-one.
// Every household-owned table carries household_id: always filter by the signed-in user's household.
import { sql } from "drizzle-orm";
import {
  pgTable, uuid, text, timestamp, date, integer, boolean, jsonb, time, numeric, unique, index, check,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().defaultRandom();
const householdId = () => uuid("household_id").notNull().references(() => household.id);
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();
const tripId = () => uuid("trip_id").notNull().references(() => trip.id, { onDelete: "cascade" });

export const household = pgTable("household", {
  id: id(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const appUser = pgTable("app_user", {
  id: id(),
  householdId: householdId(),
  email: text("email").notNull().unique(),
  name: text("name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const trip = pgTable("trip", {
  id: id(),
  householdId: householdId(),
  title: text("title").notNull(),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  homeAirport: text("home_airport"),
  currencyHome: text("currency_home").notNull().default("GBP"),
  currencyTrip: text("currency_trip").notNull().default("USD"),
  updatedAt: updatedAt(),
});

export const traveller = pgTable("traveller", {
  id: id(),
  householdId: householdId(),
  tripId: tripId(),
  name: text("name").notNull(),
  isAdult: boolean("is_adult").notNull().default(true),
  heightCm: integer("height_cm"),
  diningBand: text("dining_band", { enum: ["adult", "child", "under3"] }).notNull().default("adult"),
  updatedAt: updatedAt(),
}, (t) => [check("traveller_dining_band_check", sql`${t.diningBand} in ('adult','child','under3')`)]);

export const flight = pgTable("flight", {
  id: id(),
  householdId: householdId(),
  tripId: tripId(),
  airline: text("airline"),
  flightNo: text("flight_no"),
  depAirport: text("dep_airport").notNull(),
  arrAirport: text("arr_airport").notNull(),
  schedDepUtc: timestamp("sched_dep_utc", { withTimezone: true }).notNull(),
  schedArrUtc: timestamp("sched_arr_utc", { withTimezone: true }).notNull(),
  depTz: text("dep_tz").notNull().default("Europe/London"),
  arrTz: text("arr_tz").notNull().default("America/New_York"),
  bookingRef: text("booking_ref"),
  seats: text("seats"),
  baggage: text("baggage"),
  statusCache: jsonb("status_cache"),
  statusFetchedAt: timestamp("status_fetched_at", { withTimezone: true }),
  updatedAt: updatedAt(),
});

export const stay = pgTable("stay", {
  id: id(),
  householdId: householdId(),
  tripId: tripId(),
  kind: text("kind", { enum: ["disney_resort", "villa", "hotel"] }).notNull(),
  name: text("name").notNull(),
  address: text("address"),
  checkIn: date("check_in").notNull(),
  checkOut: date("check_out").notNull(),
  bookingRef: text("booking_ref"),
  notes: text("notes"),
  perkEarlyEntry: boolean("perk_early_entry").notNull().default(false),
  perkLl7day: boolean("perk_ll_7day").notNull().default(false),
  perkAdr60plus10: boolean("perk_adr_60plus10").notNull().default(false),
  photoBlobUrl: text("photo_blob_url"),
  updatedAt: updatedAt(),
});

export const ticket = pgTable("ticket", {
  id: id(),
  householdId: householdId(),
  travellerId: uuid("traveller_id").notNull().references(() => traveller.id, { onDelete: "cascade" }),
  product: text("product").notNull(),
  firstUseDate: date("first_use_date"),
  validDays: integer("valid_days").notNull().default(18),
  parkDays: integer("park_days").notNull().default(14),
  bookingRef: text("booking_ref"),
  updatedAt: updatedAt(),
});

export const transport = pgTable("transport", {
  id: id(),
  householdId: householdId(),
  tripId: tripId(),
  kind: text("kind", { enum: ["car_hire", "transfer", "parking"] }).notNull(),
  provider: text("provider"),
  pickupAt: timestamp("pickup_at", { withTimezone: true }),
  dropoffAt: timestamp("dropoff_at", { withTimezone: true }),
  bookingRef: text("booking_ref"),
  notes: text("notes"),
  updatedAt: updatedAt(),
});

export const park = pgTable("park", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  extId: text("ext_id"),
  colorToken: text("color_token").notNull(),
});

export const attraction = pgTable("attraction", {
  id: id(),
  parkId: text("park_id").notNull().references(() => park.id),
  extId: text("ext_id"),
  name: text("name").notNull(),
  land: text("land"),
  kind: text("kind", { enum: ["ride", "show", "meet", "other"] }).notNull().default("ride"),
  minHeightCm: integer("min_height_cm"),
  llType: text("ll_type", { enum: ["none", "multi", "single"] }).notNull().default("none"),
  riderSwitch: boolean("rider_switch").notNull().default(false),
  indoor: boolean("indoor").notNull().default(false),
  lastVerified: date("last_verified"),
});

export const parkDay = pgTable("park_day", {
  id: id(),
  householdId: householdId(),
  tripId: tripId(),
  day: date("day").notNull(),
  parkId: text("park_id").references(() => park.id),
  secondParkId: text("second_park_id").references(() => park.id),
  opensAt: time("opens_at"),
  closesAt: time("closes_at"),
  earlyEntryAt: time("early_entry_at"),
  crowdScore: integer("crowd_score"),
  transportMode: text("transport_mode", { enum: ["bus", "boat", "car", "walk", "skyliner", "monorail"] }),
  weatherCache: jsonb("weather_cache"),
  notes: text("notes"),
  updatedAt: updatedAt(),
}, (t) => [unique().on(t.tripId, t.day), index().on(t.tripId, t.day)]);

export const ridePref = pgTable("ride_pref", {
  id: id(),
  householdId: householdId(),
  tripId: tripId(),
  attractionId: uuid("attraction_id").notNull().references(() => attraction.id),
  priority: text("priority", { enum: ["must", "nice", "skip"] }).notNull(),
}, (t) => [unique().on(t.tripId, t.attractionId)]);

export const planStep = pgTable("plan_step", {
  id: id(),
  householdId: householdId(),
  parkDayId: uuid("park_day_id").notNull().references(() => parkDay.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  kind: text("kind", { enum: ["ride", "meal", "break", "show", "travel"] }).notNull(),
  attractionId: uuid("attraction_id").references(() => attraction.id),
  title: text("title"),
  targetTime: time("target_time"),
  llWindowStart: time("ll_window_start"),
  llWindowEnd: time("ll_window_end"),
  status: text("status", { enum: ["planned", "done", "skipped"] }).notNull().default("planned"),
  actualWaitMin: integer("actual_wait_min"),
  updatedAt: updatedAt(),
}, (t) => [index().on(t.parkDayId, t.position)]);

export const reservation = pgTable("reservation", {
  id: id(),
  householdId: householdId(),
  tripId: tripId(),
  kind: text("kind", { enum: ["dining", "lightning_lane", "party", "experience"] }).notNull(),
  venue: text("venue").notNull(),
  attractionId: uuid("attraction_id").references(() => attraction.id),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  partySize: integer("party_size"),
  confirmation: text("confirmation"),
  costUsd: numeric("cost_usd", { precision: 10, scale: 2 }),
  cancelBy: timestamp("cancel_by", { withTimezone: true }),
  notes: text("notes"),
  updatedAt: updatedAt(),
});

export const diningPlan = pgTable("dining_plan", {
  id: id(),
  householdId: householdId(),
  stayId: uuid("stay_id").notNull().references(() => stay.id, { onDelete: "cascade" }),
  planType: text("plan_type").notNull().default("quick_service"),
  nights: integer("nights").notNull(),
  qsPerNight: integer("qs_per_night").notNull().default(2),
  snackPerNight: integer("snack_per_night").notNull().default(1),
  priceAdultUsd: numeric("price_adult_usd", { precision: 10, scale: 2 }),
  priceChildUsd: numeric("price_child_usd", { precision: 10, scale: 2 }),
  expiresOn: date("expires_on").notNull(),
});

export const restaurant = pgTable("restaurant", {
  id: id(),
  name: text("name").notNull(),
  parkId: text("park_id").references(() => park.id),
  location: text("location"),
  serviceType: text("service_type", { enum: ["quick_service", "table_service", "snack", "lounge"] }).notNull(),
  acceptsPlan: boolean("accepts_plan").notNull().default(true),
  hasKidsMenu: boolean("has_kids_menu").notNull().default(true),
  mobileOrder: boolean("mobile_order").notNull().default(false),
  lastVerified: date("last_verified"),
});

export const menuItem = pgTable("menu_item", {
  id: id(),
  restaurantId: uuid("restaurant_id").notNull().references(() => restaurant.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  priceUsd: numeric("price_usd", { precision: 10, scale: 2 }),
  creditType: text("credit_type", { enum: ["qs", "snack"] }),
  kids: boolean("kids").notNull().default(false),
});

export const meal = pgTable("meal", {
  id: id(),
  householdId: householdId(),
  tripId: tripId(),
  parkDayId: uuid("park_day_id").references(() => parkDay.id),
  restaurantId: uuid("restaurant_id").references(() => restaurant.id),
  title: text("title"),
  eatenAt: timestamp("eaten_at", { withTimezone: true }).notNull().defaultNow(),
  cashValueUsd: numeric("cash_value_usd", { precision: 10, scale: 2 }),
  notes: text("notes"),
  photoBlobUrl: text("photo_blob_url"),
  updatedAt: updatedAt(),
});

// Ledger: +granted at check-in, -used per meal. Balance = sum(delta).
export const creditEntry = pgTable("credit_entry", {
  id: id(),
  householdId: householdId(),
  diningPlanId: uuid("dining_plan_id").notNull().references(() => diningPlan.id, { onDelete: "cascade" }),
  band: text("band", { enum: ["adult", "child", "any"] }).notNull(),
  creditType: text("credit_type", { enum: ["qs", "snack", "mug"] }).notNull(),
  delta: integer("delta").notNull(),
  mealId: uuid("meal_id").references(() => meal.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index().on(t.diningPlanId)]);

export const deadline = pgTable("deadline", {
  id: id(),
  householdId: householdId(),
  tripId: tripId(),
  title: text("title").notNull(),
  rule: text("rule"),
  dueAtUtc: timestamp("due_at_utc", { withTimezone: true }).notNull(),
  done: boolean("done").notNull().default(false),
  reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
  updatedAt: updatedAt(),
}, (t) => [index().on(t.tripId, t.dueAtUtc)]);

export const budgetItem = pgTable("budget_item", {
  id: id(),
  householdId: householdId(),
  tripId: tripId(),
  category: text("category").notNull(),
  title: text("title").notNull(),
  amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").notNull(),
  fxRate: numeric("fx_rate", { precision: 10, scale: 6 }),
  paid: boolean("paid").notNull().default(false),
  paidBy: uuid("paid_by").references(() => appUser.id),
  updatedAt: updatedAt(),
});

export const document = pgTable("document", {
  id: id(),
  householdId: householdId(),
  tripId: tripId(),
  travellerId: uuid("traveller_id").references(() => traveller.id),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  blobUrl: text("blob_url"),
  expiresOn: date("expires_on"),
  offlinePinned: boolean("offline_pinned").notNull().default(true),
  updatedAt: updatedAt(),
});

export const packingItem = pgTable("packing_item", {
  id: id(),
  householdId: householdId(),
  tripId: tripId(),
  travellerId: uuid("traveller_id").references(() => traveller.id),
  list: text("list").notNull(),
  title: text("title").notNull(),
  packed: boolean("packed").notNull().default(false),
  updatedAt: updatedAt(),
});

export const memory = pgTable("memory", {
  id: id(),
  householdId: householdId(),
  parkDayId: uuid("park_day_id").references(() => parkDay.id),
  blobUrl: text("blob_url").notNull(),
  caption: text("caption"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const parkEvent = pgTable("park_event", {
  id: id(),
  parkId: text("park_id").references(() => park.id),
  attractionId: uuid("attraction_id").references(() => attraction.id),
  kind: text("kind", { enum: ["refurb", "party", "festival", "closure"] }).notNull(),
  title: text("title").notNull(),
  startsOn: date("starts_on").notNull(),
  endsOn: date("ends_on"),
  lastVerified: date("last_verified"),
});

export const pushSubscription = pgTable("push_subscription", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => appUser.id, { onDelete: "cascade" }),
  subscription: jsonb("subscription").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
