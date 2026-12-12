import { Suspense } from "react";
import { FlightsView } from "@/components/FlightsView";
import { Shell } from "@/components/Shell";
import { Loader } from "@/components/ui";

export default function Page() {
  return (
    <Shell>
      <Suspense fallback={<Loader />}>
        <FlightsView />
      </Suspense>
    </Shell>
  );
}
