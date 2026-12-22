import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { button, message, panel, primary } from "../lib/adda";

export function JoinRequestsModal({ postId, full, signupsOpen }: { postId: Id<"posts">; full: boolean; signupsOpen: boolean }) {
  const requests = useQuery(api.joinRequests.getPendingRequests, { postId });
  const respond = useMutation(api.joinRequests.respondToJoinRequest);
  return (
    <section className={`${panel} space-y-2`} aria-label="Join requests">
      <h3 className="font-semibold">Join requests and waitlist</h3>
      {!signupsOpen && <p className="godhuli-muted text-sm">Signups are closed. You can still approve existing requests when there’s space.</p>}
      {requests === undefined && <p role="status">Loading requests…</p>}
      {requests?.length === 0 && <p className="text-sm text-slate-300">No requests to review.</p>}
      {requests?.map((request) => (
        <div className="godhuli-request-row" key={request.id}>
          <p className="min-w-0 break-words">{request.requester?.displayName ?? "Member"}{request.status === "waitlisted" ? " · Waitlisted" : ""}</p>
          <div className="godhuli-actions">
            <button className={primary} disabled={full} onClick={() => void respond({ requestId: request.id, response: "approved" }).catch((error) => toast.error(message(error)))}>Approve</button>
            <button className={button} onClick={() => void respond({ requestId: request.id, response: "rejected" }).catch((error) => toast.error(message(error)))}>Decline</button>
          </div>
        </div>
      ))}
    </section>
  );
}
