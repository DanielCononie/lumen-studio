"use client";

import * as React from "react";
import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

export function StyleguideInteractive() {
  const [bookable, setBookable] = React.useState(true);

  return (
    <section>
      <h3 className="text-overline mb-4 text-ink-muted">Overlays & toggles</h3>

      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="Service" htmlFor="sg-service" required>
          <Select defaultValue="cut">
            <SelectTrigger id="sg-service">
              <SelectValue placeholder="Choose a service" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="cut">Signature Cut & Finish</SelectItem>
              <SelectItem value="gloss">Gloss & Tone</SelectItem>
              <SelectItem value="balayage">Balayage</SelectItem>
              <SelectItem value="treatment">Bond Repair Treatment</SelectItem>
            </SelectContent>
          </Select>
        </Field>

        <div className="flex items-start gap-3 rounded-lg border border-line bg-surface p-4">
          <Switch
            id="sg-bookable"
            checked={bookable}
            onCheckedChange={setBookable}
          />
          <div className="-mt-0.5">
            <label
              htmlFor="sg-bookable"
              className="cursor-pointer text-sm font-medium text-ink"
            >
              Bookable online
            </label>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
              {bookable
                ? "Customers can book this service themselves."
                : "Hidden from the booking flow. Staff can still book it manually."}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-6">
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="secondary">
              <Trash2 /> Open confirmation dialog
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Cancel this appointment?</DialogTitle>
              <DialogDescription>
                Nadia Whitfield&rsquo;s Balayage on Thursday 14 September at
                10:00 will be released back to the calendar. This can&rsquo;t be
                undone.
              </DialogDescription>
            </DialogHeader>
            <DialogBody />
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="ghost">Keep appointment</Button>
              </DialogClose>
              <DialogClose asChild>
                <Button variant="danger">Cancel appointment</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </section>
  );
}
