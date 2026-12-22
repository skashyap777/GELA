import { motion, useReducedMotion } from "framer-motion";
import { Instagram } from "lucide-react";

const chip = "inline-flex max-w-full items-center gap-2 rounded-full bg-gradient-to-r from-fuchsia-900 via-pink-800 to-orange-800 px-3 py-1.5 text-sm font-semibold text-white";

export function InstagramChip({ handle, preview = false }: { handle: string; preview?: boolean }) {
  const reducedMotion = useReducedMotion();
  const label = <><Instagram size={16} className="shrink-0" aria-hidden="true" /><span className="break-all">@{handle}</span></>;

  if (preview) return <span className={chip}>{label}</span>;

  return (
    <motion.a
      className={`${chip} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pink-200`}
      href={`https://www.instagram.com/${encodeURIComponent(handle)}/`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`@${handle} on Instagram (opens in a new tab)`}
      initial={reducedMotion ? false : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={reducedMotion ? undefined : { y: -2 }}
      transition={{ duration: 0.18 }}
    >
      {label}
    </motion.a>
  );
}
