import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const SUGGESTIONS = ["GIT Module", "Anatomy", "Physiology", "Pharmacology", "Revision"];

interface SubjectDialogProps {
  open: boolean;
  current: string;
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (subject: string) => void;
}

export function SubjectDialog({ open, current, saving, onOpenChange, onSave }: SubjectDialogProps) {
  const [value, setValue] = useState(current);
  useEffect(() => {
    if (open) setValue(current);
  }, [open, current]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const subject = value.trim();
    if (subject) onSave(subject);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Change subject</DialogTitle>
            <DialogDescription>Everyone in the room sees this under your desk.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="subject">What are you studying?</Label>
            <Input
              id="subject"
              value={value}
              maxLength={60}
              autoFocus
              onChange={(e) => setValue(e.target.value)}
              placeholder="e.g. GIT Module"
            />
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setValue(s)}
                  className="cursor-pointer rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground hover:bg-accent"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={saving || !value.trim()}>
              {saving ? "Saving…" : "Save subject"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
