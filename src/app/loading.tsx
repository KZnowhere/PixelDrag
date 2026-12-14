import { Wordmark } from "@/game/presentation/ui/Wordmark";
export default function Loading() {
  return (
    <div className="loading" role="status" aria-busy="true">
      <Wordmark />
      Loading scene…
    </div>
  );
}
