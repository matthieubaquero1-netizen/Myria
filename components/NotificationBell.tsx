import Link from "next/link";

export default function NotificationBell() {
  return (
    <Link
      href="/dashboard/notifications"
      title="Notifications"
      className="glass-pill h-9 w-9 rounded-full flex items-center justify-center text-ink/65 hover:text-ink transition shrink-0"
    >
      <span aria-hidden>🔔</span>
      <span className="sr-only">Notifications</span>
    </Link>
  );
}
