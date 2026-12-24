import { useState } from "react";
import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Eye, EyeOff } from "lucide-react";
import { field, panel, primary, quiet } from "../lib/adda";
import { BackButton } from "./BackButton";

export function AuthFlow({ onBack }: { onBack: () => void }) {
  const { signIn } = useAuthActions();
  const [flow, setFlow] = useState<"signIn" | "signUp" | "recover">("signIn");
  const recover = useMutation(api.users.recoverAccount);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState("");

  return (
    <main className="godhuli-enter godhuli-auth">
      <div className={`${panel} godhuli-section-stack`}>
        <div className="godhuli-section-stack">
          <div className="godhuli-section-heading">
            <BackButton label="Back to Addas" onClick={onBack} />
            <img className="godhuli-mark" src={`${import.meta.env.BASE_URL}godhuli-mark.png`} alt="" width={42} height={42} />
          </div>
          <h1 className="godhuli-page-title">{flow === "signIn" ? "Sign in to Godhuli" : flow === "recover" ? "Recover your account" : "Create a Godhuli account"}</h1>
        </div>
        <form key={flow} className="space-y-4" onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setBusy(true);
          setError("");
          setNotice("");
          try {
            if (flow === "recover") {
              const ok = await recover({ username: String(data.get("username")), password: String(data.get("password")),
                code: String(data.get("recoveryCode")) });
              if (!ok) { setError("Could not reset your password. Check your username and recovery code."); return; }
              setFlow("signIn");
              setShowPassword(false);
              setNotice("Password updated. Sign in with your new password.");
              return;
            }
            const setupCode = String(data.get("setupCode") ?? "").trim();
            await signIn("password", { flow, username: String(data.get("username")), password: String(data.get("password")),
              ...(setupCode ? { setupCode } : {}) });
          } catch {
            setError(flow === "recover" ? "Could not reset your password. Try again."
              : flow === "signIn" ? "Could not sign in. Check your username and password and try again."
              : "Could not create the account. If you were invited, check the username and setup code.");
          } finally {
            setBusy(false);
          }
        }}>
          <label className="block">Username
            <input className={field} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false}
              required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]{3,24}" title="3 to 24 letters, numbers, or underscores" />
          </label>
          <div>
            <label htmlFor="godhuli-password">{flow === "recover" ? "New password" : "Password"}</label>
            <div className="relative">
            <input className={`${field} godhuli-password`} id="godhuli-password" name="password" type={showPassword ? "text" : "password"} autoComplete={flow === "signIn" ? "current-password" : "new-password"}
              required minLength={8} maxLength={128} />
            <button className="godhuli-password-toggle godhuli-icon-button" type="button"
              aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}>
              {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
            </button>
            </div>
          </div>
          {flow === "signUp" && <details className="godhuli-auth-invite">
            <summary>Have an invite code?</summary>
            <p className="godhuli-muted text-sm">Use the setup code only if you received an invitation from Godhuli.</p>
            <label className="block">Setup code
              <input name="setupCode" className={field} maxLength={64} autoComplete="off" autoCapitalize="none" spellCheck={false} />
            </label>
          </details>}
          {flow === "recover" && <div>
            <label className="block">Recovery code
              <input name="recoveryCode" className={field} required maxLength={36} autoComplete="off" spellCheck={false} aria-describedby="godhuli-recovery-help" />
            </label>
            <p id="godhuli-recovery-help" className="godhuli-muted text-sm">Enter the one-time code you saved from Profile to reset your password.</p>
          </div>}
          {flow === "signUp" && <p className="text-sm text-slate-300">Use at least 8 characters. You can set up an optional recovery code in Profile.</p>}
          {notice && <p role="status" className="godhuli-muted">{notice}</p>}
          {error && <p role="alert" className="text-rose-300">{error}</p>}
          <button className={`${primary} w-full`} disabled={busy}>{busy ? "Please wait…" : flow === "recover" ? "Reset password" : flow === "signIn" ? "Sign in" : "Create account"}</button>
        </form>
        <div className="flex flex-wrap gap-2">
          <button className={quiet} type="button" disabled={busy} onClick={() => {
            setError("");
            setShowPassword(false);
            setFlow(flow === "signIn" ? "signUp" : "signIn");
          }}>{flow === "signIn" ? "Create an account" : "Back to sign in"}</button>
          {flow === "signIn" && <button className={quiet} type="button" onClick={() => { setError(""); setNotice(""); setShowPassword(false); setFlow("recover"); }}>Forgot password?</button>}
        </div>
      </div>
    </main>
  );
}
