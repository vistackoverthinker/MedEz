import { useState } from "react";
import type { WhatsAppSharePayload } from "@medez/shared";
import { MessageCircle, Share2 } from "lucide-react";

interface WhatsAppShareButtonProps {
  whatsappShare: WhatsAppSharePayload;
  label?: string;
}

export function WhatsAppShareButton({ whatsappShare, label }: WhatsAppShareButtonProps) {
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleWhatsAppClick = async () => {
    setFeedback(null);
    if (whatsappShare.whatsappUrl) {
      window.open(whatsappShare.whatsappUrl, "_blank", "noopener,noreferrer");
      return;
    }

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "MedEz GST Invoice",
          text: whatsappShare.messageText
        });
        return;
      } catch {
        // User cancelled or share unsupported; fall back to clipboard
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(whatsappShare.messageText);
      setFeedback("Copied invoice summary (no WhatsApp phone on file)");
    }
  };

  const handleNativeShareOrCopy = async () => {
    setFeedback(null);
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "MedEz GST Invoice",
          text: whatsappShare.messageText
        });
        return;
      } catch {
        // Fall back to clipboard
      }
    }
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(whatsappShare.messageText);
      setFeedback("Copied message");
    }
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => void handleWhatsAppClick()}
        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
      >
        <MessageCircle className="h-3.5 w-3.5" />
        {label ??
          (whatsappShare.recipientPhone
            ? `Send via WhatsApp (${whatsappShare.recipientPhone})`
            : "Share Invoice")}
      </button>

      <button
        type="button"
        onClick={() => void handleNativeShareOrCopy()}
        title="Native Share or Copy Summary"
        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
      >
        <Share2 className="h-3.5 w-3.5" />
        Share / Copy
      </button>

      {feedback ? <span className="text-[11px] text-emerald-700">{feedback}</span> : null}
    </div>
  );
}
