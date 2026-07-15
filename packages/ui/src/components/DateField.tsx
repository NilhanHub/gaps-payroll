"use client";

import { formatDate, usePayrollStore } from "@demo-payroll/store";
import * as Popover from "@radix-ui/react-popover";
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  isSameDay,
  isSameMonth,
  isToday,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { useEffect, useState } from "react";

interface DateFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  min?: string;
  max?: string;
  required?: boolean;
}

type WeekdayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

function pad(value: number) {
  return value.toString().padStart(2, "0");
}

function toIsoDate(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseIsoDate(value: string) {
  return parseISO(value);
}

function resolveWeekStartsOn(locale: string): WeekdayIndex {
  try {
    const localeInfo = new Intl.Locale(locale);
    const firstDay = (localeInfo as Intl.Locale & {
      weekInfo?: { firstDay?: number };
    }).weekInfo?.firstDay;
    if (firstDay === 7) {
      return 0;
    }

    if (typeof firstDay === "number" && firstDay >= 1 && firstDay <= 6) {
      return firstDay as WeekdayIndex;
    }
  } catch {
    // Fall back to a Sunday week start when Intl.Locale weekInfo is unavailable.
  }

  return 0;
}

function formatMonthLabel(date: Date, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${toIsoDate(date)}T12:00:00Z`));
}

function formatWeekdayLabel(date: Date, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(`${toIsoDate(date)}T12:00:00Z`));
}

function formatAccessibleDate(isoValue: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    weekday: "long",
    month: "long",
    day: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${isoValue}T12:00:00Z`));
}

export function DateField({ id, label, value, onChange, min, max, required }: DateFieldProps) {
  const organizationSettings = usePayrollStore((state) => state.organizationSettings);
  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState<Date>(() => {
    if (value) {
      return parseIsoDate(value);
    }

    return new Date();
  });

  const labelId = `${id}-label`;
  const valueId = `${id}-value`;
  const weekStartsOn = resolveWeekStartsOn(organizationSettings.locale);
  const selectedDate = value ? parseIsoDate(value) : null;

  useEffect(() => {
    if (!open) {
      return;
    }

    if (value) {
      setViewMonth(parseIsoDate(value));
      return;
    }

    setViewMonth(new Date());
  }, [open, value]);

  const monthStart = startOfMonth(viewMonth);
  const gridStart = startOfWeek(monthStart, { weekStartsOn });
  const gridEnd = endOfWeek(endOfMonth(viewMonth), { weekStartsOn });
  const calendarDays = eachDayOfInterval({ start: gridStart, end: gridEnd });
  const weekdayBase = startOfWeek(new Date(2026, 0, 4), { weekStartsOn });
  const weekdayLabels = Array.from({ length: 7 }, (_, index) => addDays(weekdayBase, index));
  const displayValue = value ? formatDate(value, organizationSettings) : "Select date";

  return (
    <div className="form-group date-field">
      <label id={labelId} className="form-label" htmlFor={id}>
        {label}
      </label>
      <input id={id} name={id} type="hidden" value={value} required={required} readOnly />
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <button
            type="button"
            className="date-field-trigger"
            aria-labelledby={`${labelId} ${valueId}`}
            aria-haspopup="dialog"
            aria-expanded={open}
            data-empty={value ? "false" : "true"}
          >
            <span id={valueId} className="date-field-value">
              {displayValue}
            </span>
            <span className="date-field-icon" aria-hidden="true">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                <title>Calendar</title>
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            </span>
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            side="bottom"
            align="start"
            sideOffset={10}
            collisionPadding={12}
            className="date-picker-popover"
          >
            <div className="date-picker-header">
              <div className="date-picker-heading">
                <span className="date-picker-label">Choose date</span>
                <h3 className="date-picker-month">{formatMonthLabel(viewMonth, organizationSettings.locale)}</h3>
              </div>
              <div className="date-picker-nav">
                <button
                  type="button"
                  className="date-picker-nav-button"
                  aria-label="Previous month"
                  onClick={() => setViewMonth((current) => addMonths(current, -1))}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                    <title>Previous month</title>
                    <path d="m15 18-6-6 6-6" />
                  </svg>
                </button>
                <button
                  type="button"
                  className="date-picker-nav-button"
                  aria-label="Next month"
                  onClick={() => setViewMonth((current) => addMonths(current, 1))}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                    <title>Next month</title>
                    <path d="m9 18 6-6-6-6" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="date-picker-weekdays" aria-hidden="true">
              {weekdayLabels.map((weekday) => (
                <span key={weekday.toISOString()} className="date-picker-weekday">
                  {formatWeekdayLabel(weekday, organizationSettings.locale)}
                </span>
              ))}
            </div>

            <div className="date-picker-grid">
              {calendarDays.map((day) => {
                const isoValue = toIsoDate(day);
                const disabled = Boolean((min && isoValue < min) || (max && isoValue > max));
                const isSelected = selectedDate ? isSameDay(day, selectedDate) : false;
                const outsideMonth = !isSameMonth(day, monthStart);
                const classes = [
                  "date-picker-day",
                  isSelected ? "is-selected" : "",
                  isToday(day) ? "is-today" : "",
                  outsideMonth ? "is-outside" : "",
                ].filter(Boolean).join(" ");

                return (
                  <button
                    key={isoValue}
                    type="button"
                    className={classes}
                    aria-label={formatAccessibleDate(isoValue, organizationSettings.locale)}
                    aria-pressed={isSelected}
                    disabled={disabled}
                    onClick={() => {
                      onChange(isoValue);
                      setViewMonth(day);
                      setOpen(false);
                    }}
                  >
                    {day.getDate()}
                  </button>
                );
              })}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
