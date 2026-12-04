// Field definitions for the simple trip records. One save/delete path enforces household scoping for all of them.
import { schema } from "@/db";

export type FieldType = "text" | "textarea" | "date" | "time" | "number" | "money" | "checkbox" | "select" | "zoned" | "traveller" | "attraction";
export type FieldDef = {
  name: string; label: string; type: FieldType; required?: boolean; placeholder?: string;
  options?: { value: string; label: string }[];
  /** For "zoned" fields: a fixed IANA zone, or the name of another field holding it. */
  tz?: string; tzField?: string;
  default?: string | number | boolean; half?: boolean;
};

export type EntityDef = {
  table: any; // a Drizzle table with id + householdId
  scope: "trip" | "traveller";
  label: string;
  fields: FieldDef[];
  back: string;
};

const PARK_TZ = "America/New_York";

export const ENTITIES = {
  traveller: {
    table: schema.traveller, scope: "trip", label: "traveller", back: "/trip/travellers",
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "isAdult", label: "Adult (18+)", type: "checkbox", default: true, half: true },
      { name: "heightCm", label: "Height (cm, measured in shoes)", type: "number", half: true },
      { name: "diningBand", label: "Dining plan band", type: "select", default: "adult", options: [
        { value: "adult", label: "Adult (10+)" }, { value: "child", label: "Child (3–9)" }, { value: "under3", label: "Under 3 (no credits)" }] },
    ],
  },
  flight: {
    table: schema.flight, scope: "trip", label: "flight", back: "/trip/flights",
    fields: [
      { name: "airline", label: "Airline", type: "text", half: true, placeholder: "Virgin Atlantic" },
      { name: "flightNo", label: "Flight number", type: "text", half: true, placeholder: "VS15" },
      { name: "depAirport", label: "From", type: "text", required: true, half: true, placeholder: "LGW" },
      { name: "arrAirport", label: "To", type: "text", required: true, half: true, placeholder: "MCO" },
      { name: "depTz", label: "Departure time zone", type: "select", default: "Europe/London", half: true, options: tzOptions() },
      { name: "arrTz", label: "Arrival time zone", type: "select", default: "America/New_York", half: true, options: tzOptions() },
      { name: "schedDepUtc", label: "Departs (local time)", type: "zoned", tzField: "depTz", required: true },
      { name: "schedArrUtc", label: "Arrives (local time)", type: "zoned", tzField: "arrTz", required: true },
      { name: "bookingRef", label: "Booking reference", type: "text", half: true },
      { name: "seats", label: "Seats", type: "text", half: true },
      { name: "baggage", label: "Baggage", type: "text", placeholder: "2 × 23kg hold each" },
    ],
  },
  stay: {
    table: schema.stay, scope: "trip", label: "stay", back: "/trip/stays",
    fields: [
      { name: "kind", label: "Type", type: "select", default: "disney_resort", options: [
        { value: "disney_resort", label: "Disney resort hotel" }, { value: "villa", label: "Villa" }, { value: "hotel", label: "Other hotel" }] },
      { name: "name", label: "Name", type: "text", required: true },
      { name: "address", label: "Address", type: "textarea" },
      { name: "checkIn", label: "Check in", type: "date", required: true, half: true },
      { name: "checkOut", label: "Check out", type: "date", required: true, half: true },
      { name: "bookingRef", label: "Booking reference", type: "text" },
      { name: "perkEarlyEntry", label: "Early Entry (30 min before opening)", type: "checkbox" },
      { name: "perkLl7day", label: "Book Lightning Lane 7 days before check-in", type: "checkbox" },
      { name: "perkAdr60plus10", label: "Dining reservations 60 days + length of stay", type: "checkbox" },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
  },
  ticket: {
    table: schema.ticket, scope: "traveller", label: "ticket", back: "/trip/tickets",
    fields: [
      { name: "travellerId", label: "Traveller", type: "traveller", required: true },
      { name: "product", label: "Ticket", type: "text", required: true, placeholder: "14-Day Magic Ticket" },
      { name: "firstUseDate", label: "First use", type: "date", half: true },
      { name: "validDays", label: "Valid for (days)", type: "number", default: 18, half: true },
      { name: "parkDays", label: "Park days", type: "number", default: 14, half: true },
      { name: "bookingRef", label: "Booking reference", type: "text", half: true },
    ],
  },
  transport: {
    table: schema.transport, scope: "trip", label: "transport booking", back: "/trip/transport",
    fields: [
      { name: "kind", label: "Type", type: "select", default: "car_hire", options: [
        { value: "car_hire", label: "Car hire" }, { value: "transfer", label: "Transfer" }, { value: "parking", label: "Airport parking" }] },
      { name: "provider", label: "Provider", type: "text" },
      { name: "pickupAt", label: "Pick up", type: "zoned", tz: PARK_TZ, half: true },
      { name: "dropoffAt", label: "Drop off", type: "zoned", tz: PARK_TZ, half: true },
      { name: "bookingRef", label: "Booking reference", type: "text" },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
  },
  reservation: {
    table: schema.reservation, scope: "trip", label: "reservation", back: "/trip/reservations",
    fields: [
      { name: "kind", label: "Type", type: "select", default: "dining", options: [
        { value: "dining", label: "Dining" }, { value: "lightning_lane", label: "Lightning Lane" },
        { value: "party", label: "After-hours party" }, { value: "experience", label: "Experience" }] },
      { name: "venue", label: "Restaurant, ride or event", type: "text", required: true },
      { name: "attractionId", label: "Attraction (for Lightning Lane)", type: "attraction" },
      { name: "startsAt", label: "Starts (Orlando time)", type: "zoned", tz: PARK_TZ, required: true, half: true },
      { name: "endsAt", label: "Ends / return window closes", type: "zoned", tz: PARK_TZ, half: true },
      { name: "partySize", label: "Party size", type: "number", half: true },
      { name: "costUsd", label: "Cost (USD)", type: "money", half: true },
      { name: "confirmation", label: "Confirmation number", type: "text", half: true },
      { name: "cancelBy", label: "Cancel without charge by", type: "zoned", tz: PARK_TZ, half: true },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
  },
  budget: {
    table: schema.budgetItem, scope: "trip", label: "cost", back: "/trip/budget",
    fields: [
      { name: "category", label: "Category", type: "select", default: "Parks", options:
        ["Flights", "Stay", "Parks", "Dining", "Transport", "Insurance", "Shopping", "Other"].map((v) => ({ value: v, label: v })) },
      { name: "title", label: "What", type: "text", required: true },
      { name: "amount", label: "Amount", type: "money", required: true, half: true },
      { name: "currency", label: "Currency", type: "select", default: "GBP", half: true, options: ["GBP", "USD", "EUR"].map((v) => ({ value: v, label: v })) },
      { name: "paid", label: "Paid", type: "checkbox" },
    ],
  },
  packing: {
    table: schema.packingItem, scope: "trip", label: "item", back: "/trip/packing",
    fields: [
      { name: "title", label: "Item", type: "text", required: true },
      { name: "list", label: "List", type: "select", default: "Hand luggage", options:
        ["Hand luggage", "Suitcase", "Park bag", "Before we go"].map((v) => ({ value: v, label: v })) },
      { name: "travellerId", label: "Whose", type: "traveller" },
    ],
  },
  deadline: {
    table: schema.deadline, scope: "trip", label: "deadline", back: "/trip/deadlines",
    fields: [
      { name: "title", label: "What", type: "text", required: true },
      { name: "dueAtUtc", label: "Due (UK time)", type: "zoned", tz: "Europe/London", required: true },
    ],
  },
} satisfies Record<string, EntityDef>;

export type EntityName = keyof typeof ENTITIES;

function tzOptions() {
  return ["Europe/London", "America/New_York", "Europe/Dublin", "Europe/Paris", "America/Chicago", "America/Los_Angeles"].map((v) => ({ value: v, label: v.replace("_", " ") }));
}
