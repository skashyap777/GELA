import { ChevronLeft } from "lucide-react";

export function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" className="godhuli-icon-button godhuli-back-button" aria-label={label} onClick={onClick}>
    <ChevronLeft size={23} strokeWidth={1.8} aria-hidden="true" />
  </button>;
}
