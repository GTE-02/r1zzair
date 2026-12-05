import { BookingExperience } from "@/components/BookingExperience";
import { listFlights } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const flights = await listFlights();
  return <BookingExperience initialFlights={flights} />;
}
