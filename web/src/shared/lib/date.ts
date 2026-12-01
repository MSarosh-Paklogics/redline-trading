import { format, formatDistanceToNow, isValid, parseISO } from "date-fns";

function toDate(value: string | Date): Date {
  return typeof value === "string" ? parseISO(value) : value;
}

export function formatDate(value: string | Date): string {
  const d = toDate(value);
  return isValid(d) ? format(d, "MMM d, yyyy") : String(value);
}

export function formatDateTime(value: string | Date): string {
  const d = toDate(value);
  return isValid(d) ? format(d, "MMM d, yyyy h:mm a") : String(value);
}

export function timeAgo(value: string | Date): string {
  const d = toDate(value);
  return isValid(d) ? formatDistanceToNow(d, { addSuffix: true }) : String(value);
}
