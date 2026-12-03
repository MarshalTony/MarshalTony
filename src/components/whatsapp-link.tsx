import { MessageCircle } from "lucide-react";
import { waLink } from "@/lib/whatsapp";

/** Opens WhatsApp (app or web) with a chat to this number and the message already typed; the sender presses Send. */
export function WhatsAppLink({ phone, text, label = "WhatsApp", compact }: { phone: string | null | undefined; text?: string; label?: string; compact?: boolean }) {
  const href = waLink(phone, text);
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" data-no-progress title={`WhatsApp ${phone}`}
      className={compact
        ? "inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
        : "inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700"}>
      <MessageCircle className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />{label}
    </a>
  );
}
