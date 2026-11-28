import { useKioskCopy } from "@/components/kiosk/copy";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useMemo, useState } from "react";

/** Sentinel value for the "Other" choice in the candy and drink lists. */
export const KIOSK_OTHER = "__other__";

/**
 * A kiosk dropdown whose open list is capped at about half the screen, scrolls
 * on its own, flips above the field when there is no room below, and can carry
 * a sticky search box that filters the options as the person types.
 */
export function KioskSelect({
  id,
  value,
  onValueChange,
  placeholder,
  options,
  otherLabel,
  searchable = false,
  searchPlaceholder,
  invalid,
  ocid,
}: {
  id: string;
  value: string;
  onValueChange: (next: string) => void;
  placeholder: string;
  options: readonly string[];
  otherLabel?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  invalid?: boolean;
  ocid: string;
}) {
  const t = useKioskCopy();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const needle = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      needle
        ? options.filter((option) => option.toLowerCase().includes(needle))
        : options,
    [options, needle],
  );

  return (
    <Select
      value={value || undefined}
      onValueChange={onValueChange}
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <SelectTrigger
        id={id}
        data-ocid={ocid}
        aria-invalid={invalid}
        className="touch-target w-full"
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent
        autoHeightViewport
        className="max-h-[50vh] w-[var(--radix-select-trigger-width)] min-w-[var(--radix-select-trigger-width)] overscroll-contain [touch-action:pan-y]"
        onPointerDownOutside={(event) => {
          const target = event.target as HTMLElement | null;
          if (target?.closest("[data-kiosk-select-search]")) {
            event.preventDefault();
          }
        }}
      >
        {searchable && (
          <div
            data-kiosk-select-search=""
            className="sticky top-0 z-10 border-b border-border bg-popover p-2"
          >
            <Input
              type="search"
              value={query}
              placeholder={searchPlaceholder ?? t("field.searchPlaceholder")}
              aria-label={searchPlaceholder ?? t("field.searchPlaceholder")}
              autoComplete="off"
              data-ocid={`${ocid}.search_input`}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.preventDefault();
              }}
              className="touch-target"
            />
          </div>
        )}
        {filtered.map((option) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
        {searchable && filtered.length === 0 && (
          <p
            data-ocid={`${ocid}.empty_state`}
            className="px-2 py-3 text-sm text-muted-foreground"
          >
            {t("field.noMatches")}
          </p>
        )}
        {otherLabel && (
          <SelectItem
            value={KIOSK_OTHER}
            className={cn(
              "mt-1 border-t border-border pt-2 font-medium",
              filtered.length === 0 && "mt-0",
            )}
          >
            {otherLabel}
          </SelectItem>
        )}
      </SelectContent>
    </Select>
  );
}
