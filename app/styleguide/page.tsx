import type { Metadata } from "next";
import { CalendarDays, Check, Plus, Scissors, Trash2 } from "lucide-react";

import { Badge, Dot } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { SectionHeading } from "@/components/ui/section";
import { Skeleton } from "@/components/ui/skeleton";
import { StyleguideInteractive } from "./interactive";

export const metadata: Metadata = {
  title: "Design system",
  robots: { index: false, follow: false },
};

/**
 * Swatch classes are written out in full because Tailwind scans source text —
 * an interpolated `bg-${token}` would never be generated.
 */
const SWATCHES: ReadonlyArray<readonly [string, string, string]> = [
  ["canvas", "bg-canvas", "Page ground"],
  ["canvas-sunk", "bg-canvas-sunk", "Wells, table headers"],
  ["surface", "bg-surface", "Cards, sheets"],
  ["sand", "bg-sand", "Soft fills, chips"],
  ["line", "bg-line", "Hairline"],
  ["line-strong", "bg-line-strong", "Input border"],
  ["ink", "bg-ink", "Primary text"],
  ["ink-soft", "bg-ink-soft", "Secondary text"],
  ["ink-muted", "bg-ink-muted", "Tertiary, captions"],
  ["accent", "bg-accent", "Primary action"],
  ["accent-hover", "bg-accent-hover", "Hover"],
  ["accent-press", "bg-accent-press", "Pressed"],
  ["accent-soft", "bg-accent-soft", "Tinted ground"],
  ["sage", "bg-sage", "Confirmed"],
  ["slate", "bg-slate", "Completed"],
  ["amber", "bg-amber", "Attention"],
  ["rose", "bg-rose", "Cancelled"],
];

function Swatch({
  token,
  swatchClass,
  note,
}: {
  token: string;
  swatchClass: string;
  note: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div
        className={`size-11 shrink-0 rounded-md border border-line ${swatchClass}`}
      />
      <div className="min-w-0">
        <p className="truncate font-mono text-xs text-ink">{token}</p>
        <p className="truncate text-xs text-ink-muted">{note}</p>
      </div>
    </div>
  );
}

function Block({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={className}>
      <h2 className="text-overline mb-4 text-ink-muted">{title}</h2>
      {children}
    </section>
  );
}

export default function StyleguidePage() {
  return (
    <main id="main" className="mx-auto w-full max-w-5xl px-6 py-16 sm:px-8 lg:py-24">
      <header className="mb-14">
        <p className="text-overline mb-3 text-accent">Lumen Studio</p>
        <h1 className="text-display max-w-xl text-ink">
          The visual system
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-soft">
          Every surface in the product — customer booking and studio dashboard
          alike — is built from these tokens. Warm neutrals, one accent, a
          serif for voice and a grotesque for work.
        </p>
        <div className="rule mt-10" />
      </header>

      <div className="space-y-16">
        {/* ---------------------------------------------------------- type */}
        <Block title="Typography">
          <div className="space-y-6">
            <div>
              <p className="text-display text-ink">Dimensional colour</p>
              <p className="mt-1.5 font-mono text-[0.6875rem] text-ink-muted">
                text-display · Fraunces 500 · -0.028em
              </p>
            </div>
            <div>
              <p className="text-title text-ink">Choose your service</p>
              <p className="mt-1.5 font-mono text-[0.6875rem] text-ink-muted">
                text-title · Fraunces 500
              </p>
            </div>
            <div>
              <p className="text-heading text-ink">Thursday, 14 September</p>
              <p className="mt-1.5 font-mono text-[0.6875rem] text-ink-muted">
                text-heading · Fraunces 500
              </p>
            </div>
            <div>
              <p className="max-w-xl text-[0.9375rem] leading-relaxed text-ink-soft">
                A precision dry cut shaped to how your hair actually moves,
                finished with a light styling. Best booked every eight to ten
                weeks.
              </p>
              <p className="mt-1.5 font-mono text-[0.6875rem] text-ink-muted">
                body · Inter Tight 400
              </p>
            </div>
            <div>
              <p className="tnum text-heading text-ink">
                09:30 · 11:15 · 14:00 · $185.00
              </p>
              <p className="mt-1.5 font-mono text-[0.6875rem] text-ink-muted">
                .tnum · tabular figures — times and money never reflow
              </p>
            </div>
          </div>
        </Block>

        {/* --------------------------------------------------------- color */}
        <Block title="Palette">
          <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            {SWATCHES.map(([token, swatchClass, note]) => (
              <Swatch
                key={token}
                token={token}
                swatchClass={swatchClass}
                note={note}
              />
            ))}
          </div>
        </Block>

        {/* ------------------------------------------------------- buttons */}
        <Block title="Buttons">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <Button>
                <Check /> Confirm booking
              </Button>
              <Button variant="secondary">
                <CalendarDays /> Reschedule
              </Button>
              <Button variant="subtle">
                <Plus /> New service
              </Button>
              <Button variant="ghost">Cancel</Button>
              <Button variant="danger">
                <Trash2 /> Cancel appointment
              </Button>
              <Button variant="link">View all appointments</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm">Small</Button>
              <Button size="md">Medium</Button>
              <Button size="lg">Large</Button>
              <Button size="icon" variant="secondary" aria-label="Add">
                <Plus />
              </Button>
              <Button disabled>Disabled</Button>
            </div>
          </div>
        </Block>

        {/* -------------------------------------------------------- badges */}
        <Block title="Status">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge tone="confirmed">
              <Dot /> Confirmed
            </Badge>
            <Badge tone="completed">
              <Dot /> Completed
            </Badge>
            <Badge tone="pending">
              <Dot /> No-show
            </Badge>
            <Badge tone="cancelled">
              <Dot /> Cancelled
            </Badge>
            <Badge tone="accent">
              <Scissors className="size-3" /> Colour
            </Badge>
            <Badge>Walk-in</Badge>
          </div>
        </Block>

        {/* --------------------------------------------------------- forms */}
        <Block title="Form controls">
          <div className="grid gap-6 sm:grid-cols-2">
            <Field label="First name" htmlFor="sg-first" required>
              <Input id="sg-first" placeholder="Nadia" />
            </Field>
            <Field
              label="Phone"
              htmlFor="sg-phone"
              hint="We only use this if we need to reach you about this visit."
            >
              <Input id="sg-phone" type="tel" placeholder="(904) 304-6171" />
            </Field>
            <Field
              label="Email"
              htmlFor="sg-email"
              error="Enter a valid email address."
              required
            >
              <Input
                id="sg-email"
                defaultValue="nadia@"
                aria-invalid
                aria-describedby="sg-email-error"
              />
            </Field>
            <Field label="Disabled" htmlFor="sg-disabled">
              <Input id="sg-disabled" defaultValue="Locked" disabled />
            </Field>
            <Field
              label="Notes for your stylist"
              htmlFor="sg-notes"
              className="sm:col-span-2"
            >
              <Textarea
                id="sg-notes"
                placeholder="Anything we should know before your visit?"
              />
            </Field>
          </div>
        </Block>

        {/* --------------------------------------------- client components */}
        <StyleguideInteractive />

        {/* --------------------------------------------------------- cards */}
        <Block title="Cards & elevation">
          <div className="grid gap-5 md:grid-cols-2">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Signature Cut & Finish</CardTitle>
                  <CardDescription>60 min · $95</CardDescription>
                </div>
                <Badge tone="accent">Popular</Badge>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-ink-soft">
                  A precision cut shaped to how your hair actually moves,
                  finished with a light blow-dry.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Loading state</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                <Skeleton className="h-3.5 w-4/5" />
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-2/3" />
              </CardContent>
            </Card>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-4">
            {[
              ["shadow-xs", "shadow-xs"],
              ["shadow-sm", "shadow-sm"],
              ["shadow-md", "shadow-md"],
              ["shadow-lg", "shadow-lg"],
            ].map(([name, cls]) => (
              <div
                key={name}
                className={`rounded-lg border border-line bg-surface p-4 ${cls}`}
              >
                <p className="font-mono text-xs text-ink-muted">{name}</p>
              </div>
            ))}
          </div>
        </Block>

        {/* ------------------------------------------------------- heading */}
        <Block title="Section heading">
          <SectionHeading
            overline="This month"
            title="Appointments"
            description="Everything on the books, with the ability to search, filter and reschedule."
            action={
              <Button variant="secondary" size="sm">
                <Plus /> Add appointment
              </Button>
            }
          />
        </Block>
      </div>
    </main>
  );
}
