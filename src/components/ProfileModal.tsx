import { useId, useState } from "react";
import { useMutation } from "convex/react";
import { ChevronDown, Instagram } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { Avatar, AvatarSelector } from "./AvatarSelector";
import { InstagramChip } from "./InstagramChip";
import { field, message, primary, quiet } from "../lib/adda";
import type { Member } from "../lib/adda";
import { toast } from "sonner";
import { normalizeInstagramHandle } from "../../shared/adda";
import { GodhuliDialog } from "./GodhuliDialog";

export function ProfileModal({ user, setup = false, onClose, onDeleted, onSaved }: {
  user: Member; setup?: boolean; onClose?: () => void; onDeleted?: () => void; onSaved?: () => void;
}) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [avatar, setAvatar] = useState(user.avatar);
  const [choosingAvatar, setChoosingAvatar] = useState(setup);
  const pickerId = useId();
  const [instagramHandle, setInstagramHandle] = useState(user.instagramHandle ?? "");
  const instagramPreview = normalizeInstagramHandle(instagramHandle);
  const changed = displayName.trim() !== user.displayName || avatar !== user.avatar
    || instagramPreview !== (user.instagramHandle ?? "");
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
    <section className="godhuli-profile godhuli-section-stack" aria-labelledby="profile-title">
      <div className="godhuli-profile-banner">
        <div className="godhuli-profile-avatar" key={avatar}>
          <Avatar id={avatar} name={displayName} className="size-16 text-xl" />
        </div>
        <div className="min-w-0">
          <h1 id="profile-title" className="godhuli-page-title break-words">{setup ? "Set up your profile" : displayName.trim() || "Profile"}</h1>
          <button type="button" className="godhuli-profile-toggle" aria-expanded={choosingAvatar} aria-controls={pickerId}
            onClick={() => setChoosingAvatar(!choosingAvatar)}>
            {choosingAvatar ? "Hide avatars" : "Change avatar"}<ChevronDown size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div id={pickerId} hidden={!choosingAvatar}>
        {choosingAvatar && <AvatarSelector selectedAvatar={avatar} onSelect={setAvatar} name={displayName} />}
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
        {!setup && <div className="godhuli-profile-social">
          <label className="block"><span className="godhuli-profile-label"><Instagram size={16} aria-hidden="true" />Instagram <span className="godhuli-muted">Optional</span></span>
            <input className={field} placeholder="@yourhandle" value={instagramHandle}
              onChange={(event) => setInstagramHandle(event.target.value)} maxLength={31}
              autoCapitalize="none" spellCheck={false} aria-invalid={instagramPreview === null}
              aria-describedby={instagramPreview === null ? "instagram-visibility instagram-error" : "instagram-visibility"} />
          </label>
          <p id="instagram-visibility" className="text-sm text-slate-300">
            Use your own handle. It’s visible to hosts and approved guests in your Addas. Clear it to stop sharing.
          </p>
          {instagramPreview && <InstagramChip handle={instagramPreview} preview />}
          {instagramPreview === null && <p id="instagram-error" role="alert" className="text-sm text-rose-300">Use a handle like @your.handle.</p>}
        </div>}
        <div className="godhuli-actions">
          <button className={primary} disabled={busy || instagramPreview === null || (!setup && !changed)}>{busy ? "Saving…" : setup ? "Finish setup" : "Save profile"}</button>
          {setup && onClose && <button className={quiet} type="button" disabled={busy} onClick={onClose}>Sign out</button>}
        </div>
      </form>
      {!setup && <details className="godhuli-profile-settings">
        <summary>Account & security <ChevronDown size={16} aria-hidden="true" /></summary>
        <AccountSecurity admin={user.isAdmin} />
        <button className={`${quiet} text-rose-200`} type="button" disabled={busy} onClick={() => { setDeleteError(""); setConfirmDelete(true); }}>Delete account</button>
      </details>}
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
        <p>Save a one-time code so you can reset your password if you forget it. A new code replaces your previous one.</p>
        <label className="block">Current password<input className={field} type="password" required autoComplete="current-password"
          maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        {error && <p role="alert" className="text-rose-300">{error}</p>}
        <button className={primary} disabled={busy}>Generate code</button>
      </form>}
    </GodhuliDialog>}
  </div>;
}
