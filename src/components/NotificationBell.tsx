import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Bell } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { GodhuliDialog } from "./GodhuliDialog";
import { DeviceAlerts } from "./DeviceAlerts";

export function NotificationBell({ onOpen, onTonight, fromPush = false }: {
  onOpen: (id: string, tab?: "comments") => void; onTonight: () => void; fromPush?: boolean;
}) {
  const [open, setOpen] = useState(fromPush);
  const items = useQuery(api.notifications.list) ?? [];
  const mark = useMutation(api.notifications.markAsRead);
  const unread = items.filter((item) => !item.read).length;
  useEffect(() => { if (fromPush) setOpen(true); }, [fromPush]);
  return (
    <div>
      <button type="button" className="godhuli-icon-button" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Bell size={20} aria-hidden="true" />
        {!!unread && <span className="godhuli-unread" aria-hidden="true">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && <GodhuliDialog title="Notifications" onClose={() => setOpen(false)}>
        <DeviceAlerts />
        {items.length === 0 && <p className="text-sm text-slate-300">You’re all caught up.</p>}
        {items.map((item) => (
          <button type="button" key={item._id} className="godhuli-notification-row" onClick={() => {
            void mark({ id: item._id });
            if (item.type === "tonight_match") { onTonight(); setOpen(false); }
            else if (item.relatedPostId) { onOpen(item.relatedPostId, item.type === "new_comment" ? "comments" : undefined); setOpen(false); }
          }}>
            <span className={item.read ? "text-slate-300" : "font-semibold text-cyan-200"}>{item.title}</span>
            <span className="block text-slate-300">{item.message}</span>
          </button>
        ))}
      </GodhuliDialog>}
    </div>
  );
}
