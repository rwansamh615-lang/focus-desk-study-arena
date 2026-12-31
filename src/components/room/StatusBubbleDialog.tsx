import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { STATUS_NOTE_MAX } from "@/lib/status-note";

const SUGGESTIONS = ["براجع الفصل الثاني", "استراحة 5 دقائق", "هقوم أشرب مية وجاية", "مركّز حاليًا", "ذاكر معي"];

interface StatusBubbleDialogProps {
  open: boolean;
  current: string;
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (note: string | null) => void;
}

/** Lets a seated student set or clear the short status bubble above their desk. */
export function StatusBubbleDialog({ open, current, saving, onOpenChange, onSave }: StatusBubbleDialogProps) {
  const [value, setValue] = useState(current);
  useEffect(() => {
    if (open) setValue(current);
  }, [open, current]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const note = value.trim().slice(0, STATUS_NOTE_MAX);
    onSave(note.length > 0 ? note : null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>فقاعة الحالة</DialogTitle>
            <DialogDescription>رسالة قصيرة تظهر فوق مكتبك لكل من في الغرفة.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="statusNote">ماذا تكتب فوق مكتبك؟</Label>
            <Input
              id="statusNote"
              value={value}
              maxLength={STATUS_NOTE_MAX}
              autoFocus
              onChange={(e) => setValue(e.target.value)}
              placeholder="مثال: استراحة 5 دقائق"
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
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={saving || current === ""}
              onClick={() => onSave(null)}
            >
              امسح الفقاعة
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "جارٍ الحفظ…" : "احفظ الحالة"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
