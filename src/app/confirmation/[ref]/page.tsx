import { Confirmation } from "@/components/Confirmation";
import { Shell } from "@/components/Shell";

export default async function Page({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  return (
    <Shell>
      <Confirmation bookingRef={ref} />
    </Shell>
  );
}
