import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  LayoutDashboard,
  Layers,
  BookOpen,
  List,
  Palette,
  Plus,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useNotebook } from "@/lib/use-notebook";
import { useBackdrop } from "@/lib/use-backdrop";
import { backdrops } from "@/lib/backdrops";
import { apertusLive } from "@/lib/apertus";

import AddRuling from "@/team/views/AddRuling";
import "@/team/styles.css";

import { isJudgmentUrl } from "@/data/historical";

const tabs = [
  { to: "/", name: "Dashboard", icon: LayoutDashboard },
  { to: "/go", name: "Go", icon: Layers },
  { to: "/study", name: "Study", icon: BookOpen },
  { to: "/list", name: "List", icon: List },
] as const;
export function Toolbar() {
  const nb = useNotebook();
  const bd = useBackdrop();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [bdOpen, setBdOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [teamIntakeMessage, setTeamIntakeMessage] = useState("");
  const [intakeError, setIntakeError] = useState("");
  const list = nb.cases.filter((c) => (c.id + c.title).toLowerCase().includes(q.toLowerCase()));
  return (
    <header className="app-header">
      <Link to="/" className="relative w-fit self-center pr-6 text-2xl font-bold tracking-tight">
        iudicatum
        <span className="text-accent" aria-hidden="true">
          .
        </span>
        <img
          src="/suva-wordmark.png"
          alt="Suva"
          width={374}
          height={150}
          className="pointer-events-none absolute -bottom-3.5 right-0 w-14 -rotate-12"
          style={{ filter: "url(#suva-wordmark-transparency)" }}
        />
        <svg aria-hidden="true" width="0" height="0" className="absolute">
          <filter id="suva-wordmark-transparency" colorInterpolationFilters="sRGB">
            {/* Use the blue channel to recover the orange ink's opacity against white. */}
            <feColorMatrix
              type="matrix"
              values="0 0 0 0 .95  0 0 0 0 .45  0 0 0 0 .15  0 0 -1.18 0 1.18"
            />
            <feComposite in2="SourceGraphic" operator="in" />
          </filter>
        </svg>
      </Link>
      <nav aria-label="Main navigation" className="main-nav">
        {tabs.map((tab) => (
          <Button key={tab.to} asChild variant="ghost" className="nav-item">
            <Link
              to={tab.to}
              activeOptions={{ exact: true, includeSearch: false }}
              activeProps={{ className: "nav-active" }}
            >
              <tab.icon />
              <span>{tab.name}</span>
            </Link>
          </Button>
        ))}
      </nav>
      <div className="flex shrink-0 items-center justify-end gap-2">
        <Popover open={bdOpen} onOpenChange={setBdOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Choose backdrop"
              title="Choose backdrop"
            >
              <Palette />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="glass-dialog w-[min(20rem,90vw)] rounded-2xl p-2">
            <p className="eyebrow px-2 pb-1 pt-1">Backdrop</p>
            <ul>
              {backdrops.map((b) => (
                <li key={b.id}>
                  <Button
                    variant="ghost"
                    className="h-auto w-full justify-between gap-3 whitespace-normal py-2.5 text-left"
                    onClick={() => {
                      bd.choose(b.id);
                      setBdOpen(false);
                    }}
                  >
                    <span>
                      <span className="block text-sm">{b.label}</span>
                      <span className="block text-xs text-muted-foreground">{b.hint}</span>
                    </span>
                    {bd.backdrop.id === b.id && <Check className="size-4 shrink-0" />}
                  </Button>
                </li>
              ))}
            </ul>
          </PopoverContent>
        </Popover>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Switch case" title="Switch case">
              <ChevronDown />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="glass-dialog w-[min(28rem,90vw)] rounded-2xl p-3">
            <div className="flex items-center gap-2 border-b pb-2">
              <Search className="size-4" />
              <input
                aria-label="Search cases"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search cases"
                className="min-w-0 flex-1 bg-transparent outline-hidden"
              />
            </div>
            <ul className="max-h-80 overflow-auto pt-2">
              {list.map((c) => (
                <li key={c.id}>
                  <Button
                    variant="ghost"
                    className="h-auto w-full justify-start whitespace-normal py-3 text-left"
                    onClick={() => {
                      nb.select(c.id);
                      setOpen(false);
                      void navigate({ to: "/study" });
                    }}
                  >
                    <span>
                      <span className="block font-mono text-xs text-muted-foreground">{c.id}</span>
                      {c.title}
                    </span>
                  </Button>
                </li>
              ))}
              {!list.length && <li className="py-4 text-sm">No matching cases</li>}
            </ul>
          </PopoverContent>
        </Popover>
        <Button
          onClick={() => {
            setIntakeError("");
            setTeamIntakeMessage("");
            setAddOpen(true);
          }}
          size="icon"
          className="round-command"
          aria-label="Add judgment"
          title="Add judgment"
        >
          <Plus />
        </Button>
      </div>
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="glass-dialog h-[min(37rem,85dvh)] content-start overflow-y-auto rounded-2xl p-6 sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Add judgment</DialogTitle>
            <DialogDescription>
              Import and score a Federal Supreme Court judgment. You can also request a German and
              French summary.
            </DialogDescription>
          </DialogHeader>
          <div className="team-workspace team-intake-popup">
            <AddRuling
              embedded
              notify={setTeamIntakeMessage}
              onOpen={(caseId: string) => {
                setAddOpen(false);
                void navigate({ to: "/study", search: { caseId } });
              }}
            />
            {teamIntakeMessage && (
              <p className="mt-2 text-sm" role="status">
                {teamIntakeMessage}
              </p>
            )}
          </div>
          <details className="border-t pt-3">
            <summary className="cursor-pointer text-sm">Save a link to this device</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const candidate = url.trim();
                if (!isJudgmentUrl(candidate)) {
                  setIntakeError("Enter an HTTP or HTTPS judgment URL from bger.ch.");
                  return;
                }
                const normalized = new URL(candidate).href;
                if (
                  nb.cases.some(
                    (c) => c.url && URL.canParse(c.url) && new URL(c.url).href === normalized,
                  )
                ) {
                  setIntakeError("This judgment is already in the library or intake queue.");
                  return;
                }
                nb.addCase({
                  id: `NEW-${nb.cases.length + 1}`,
                  title: normalized,
                  url: normalized,
                  status: "awaiting",
                  summaries: { de: [""], fr: [""] },
                  sources: { de: [[]], fr: [[]] },
                });
                setUrl("");
                setAddOpen(false);
                void navigate({ to: "/list" });
              }}
              className="mt-3 flex gap-2"
            >
              <input
                type="url"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.bger.ch/…"
                aria-label="Judgment URL"
                className="soft-control min-w-0 flex-1 rounded-full px-4 py-2"
              />
              <Button type="submit" className="round-command" size="icon" aria-label="Add">
                <ArrowUpRight />
              </Button>
            </form>
            {intakeError && (
              <p role="alert" className="text-sm">
                {intakeError}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              New judgments are awaiting processing. {apertusLive ? "Apertus live" : "Demo mode"} ·
              Saved on this device.
            </p>
          </details>
        </DialogContent>
      </Dialog>
    </header>
  );
}
