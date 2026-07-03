import { GameNav } from "@/components/game-nav";

export default function GameLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <GameNav />
      <div className="flex-1">{children}</div>
    </div>
  );
}
