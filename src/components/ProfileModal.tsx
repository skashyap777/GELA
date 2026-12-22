import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Avatar, AvatarSelector } from "./AvatarSelector";
import { InstagramChip } from "./InstagramChip";
import { field, message, panel, primary, quiet } from "../lib/adda";
import type { Member } from "../lib/adda";
import { toast } from "sonner";
import { normalizeInstagramHandle } from "../../shared/adda";
import { GodhuliDialog } from "./GodhuliDialog";

export function ProfileModal({ user, setup = false, onClose, onDeleted, onSaved }: {
  user: Member; setup?: boolean; onClose?: () => void; onDeleted?: () => void; onSaved?: () => void;
}) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [avatar, setAvatar] = useState(user.avatar);
  const [instagramHandle, setInstagramHandle] = useState(user.instagramHandle ?? "");
  const instagramPreview = normalizeInstagramHandle(instagramHandle);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const save = useMutation(api.users.updateProfile);
  const remove = useMutation(api.users.deleteAccount);

  async function deleteAccount() {
    setBusy(true);
    setDeleteError("");
    try { await remove({}); setConfirmDelete(false); onDeleted?.(); } catch (error) { setDeleteError(message(error)); }
    finally { setBusy(false); }
  }

  return (
    <section className={`${panel} godhuli-section-stack`} aria-labelledby="profile-title">
      <div className="godhuli-profile-banner flex flex-wrap items-center gap-3">
        <Avatar id={avatar} name={displayName} className="size-16 text-xl" />
        <div className="min-w-0">
          <h1 id="profile-title" className="godhuli-page-title break-words">{setup ? "Set up your profile" : displayName.trim() || "Your profile"}</h1>
          {setup && <p className="godhuli-muted text-sm">Choose the name and avatar other members will see.</p>}
        </div>
      </div>
      <form className="godhuli-section-stack" onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        try {
          await save({ displayName, avatar, instagramHandle });
          onSaved?.();
          toast.success(setup ? "Your profile is ready." : "Profile saved.");
        } catch (error) { toast.error(message(error)); }
        finally { setBusy(false); }
      }}>
        <label className="block">Display name<input className={field} required maxLength={48} value={displayName}
          autoComplete="nickname" placeholder="Name shown on Godhuli" onChange={(event) => setDisplayName(event.target.value)} /></label>
        <AvatarSelector selectedAvatar={avatar} onSelect={setAvatar} name={displayName} />
        {!setup && <div className="space-y-2">
          <label className="block">Instagram username (optional)
            <input className={field} placeholder="@yourhandle" value={instagramHandle}
              onChange={(event) => setInstagramHandle(event.target.value)} maxLength={31}
              autoCapitalize="none" spellCheck={false} aria-describedby="instagram-visibility" />
          </label>
          <p id="instagram-visibility" className="text-sm text-slate-300">
            Only share an account you own. The host and approved attendees of your Addas can see it. Clear the field to stop sharing.
          </p>
          {instagramPreview && <InstagramChip handle={instagramPreview} preview />}
        </div>}
        {instagramPreview === null && <p role="alert" className="text-sm text-rose-300">Enter an Instagram username such as @your.handle.</p>}
        <div className="godhuli-actions">
          <button className={primary} disabled={busy || instagramPreview === null}>{busy ? "Saving…" : setup ? "Finish setup" : "Save profile"}</button>
          {setup && onClose && <button className={quiet} type="button" disabled={busy} onClick={onClose}>Sign out</button>}
        </div>
      </form>
      {!setup && <div className="border-t border-white/10 pt-3">
        <AccountSecurity admin={user.isAdmin} />
        <button className={`${quiet} text-rose-200`} type="button" disabled={busy} onClick={() => { setDeleteError(""); setConfirmDelete(true); }}>Delete account</button>
      </div>}
      {confirmDelete && <GodhuliDialog title="Delete your account?" onClose={() => setConfirmDelete(false)}>
        <p className="godhuli-muted">This permanently deletes your profile and removes the Addas you hosted.</p>
        {deleteError && <p role="alert" className="mt-2 text-sm text-rose-300">{deleteError}</p>}
        <div className="godhuli-actions godhuli-dialog-actions">
          <button className={quiet} type="button" onClick={() => setConfirmDelete(false)}>Keep account</button>
          <button className="godhuli-button godhuli-danger" type="button" disabled={busy} onClick={() => void deleteAccount()}>{busy ? "Deleting…" : "Delete account"}</button>
        </div>
      </GodhuliDialog>}
    </section>
  );
}

function AccountSecurity({ admin }: { admin: boolean }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const generate = useMutation(api.users.createRecoveryCode);
  const signOutOthers = useMutation(api.users.signOutOtherDevices);

  function close() {
    if (busy) return;
    setOpen(false);
    setPassword("");
    setError("");
    setCode("");
  }

  return <div className="godhuli-actions mb-2">
    {!admin && <button type="button" className={quiet} onClick={() => setOpen(true)}>Set up recovery code</button>}
    <button type="button" className={quiet} onClick={async () => {
      try { await signOutOthers({}); toast.success("Signed out on other devices."); }
      catch (failure) { toast.error(message(failure)); }
    }}>Sign out other devices</button>
    {open && <GodhuliDialog title="Account recovery" onClose={close}>
      {code ? <div className="space-y-3">
        <p>Keep this one-time code somewhere private. Godhuli shows it only here.</p>
        <label className="block">Recovery code<input className={field} readOnly value={code} onFocus={(event) => event.target.select()} /></label>
        <button className={quiet} onClick={close}>Done</button>
      </div> : <form className="space-y-3" onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
          const result = await generate({ password });
          if (result.error) setError(result.error);
          else if (result.code) { setCode(result.code); setPassword(""); }
        } catch (failure) { setError(message(failure)); }
        finally { setBusy(false); }
      }}>
        <p>Generate a one-time recovery code. This replaces any previous code.</p>
        <label className="block">Current password<input className={field} type="password" required autoComplete="current-password"
          maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        {error && <p role="alert" className="text-rose-300">{error}</p>}
        <button className={primary} disabled={busy}>Generate code</button>
      </form>}
    </GodhuliDialog>}
  </div>;
}
