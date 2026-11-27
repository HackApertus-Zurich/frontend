import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { backdrops } from "@/lib/backdrops";
import { useBackdrop } from "@/lib/use-backdrop";

export function BackdropSettings() {
  const { backdrop, choose } = useBackdrop();

  return (
    <section className="card mb-6" aria-labelledby="settings-backdrop-heading">
      <h2 id="settings-backdrop-heading">Platform background</h2>
      <div className="mt-4 grid gap-2 sm:grid-cols-3" role="group" aria-label="Platform background">
        {backdrops.map((option) => (
          <Button
            key={option.id}
            type="button"
            variant="glass"
            aria-pressed={backdrop.id === option.id}
            onClick={() => choose(option.id)}
            className="h-auto min-w-0 justify-between whitespace-normal rounded-2xl py-3 text-left"
          >
            <span>
              <span className="block">{option.label}</span>
              <span className="block text-xs font-normal text-muted-foreground">{option.hint}</span>
            </span>
            {backdrop.id === option.id && <Check aria-hidden="true" className="size-4 shrink-0" />}
          </Button>
        ))}
      </div>
    </section>
  );
}
