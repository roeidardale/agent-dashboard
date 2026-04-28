import { useEffect, useCallback } from "react";
import type { SkillDetail } from "../types";
import { MarkdownPreview } from "./MarkdownPreview";

interface SkillPreviewModalProps {
  skill: SkillDetail | null;
  onClose: () => void;
}

export function SkillPreviewModal({ skill, onClose }: SkillPreviewModalProps) {
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    },
    [onClose]
  );

  useEffect(() => {
    if (!skill) return;
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [skill, handleKeyDown]);

  if (!skill) return null;

  return (
    <div
      className="fixed inset-0 flex items-center justify-center"
      style={{
        background: "rgba(0,0,0,0.6)",
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        className="modal-enter relative w-full rounded-xl overflow-hidden flex flex-col"
        style={{
          maxWidth: 720,
          maxHeight: "85vh",
          background: "var(--card)",
          border: "1px solid var(--border)",
          margin: "16px",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-3.5 flex-shrink-0"
          style={{
            borderBottom: "1px solid var(--border)",
            background: "var(--surface)",
          }}
        >
          <div className="min-w-0">
            <h2
              className="text-base font-semibold truncate"
              style={{ color: "var(--text)" }}
            >
              {skill.name}
            </h2>
            <p
              className="text-xs mt-0.5 truncate"
              style={{ color: "var(--text-3)", fontFamily: "var(--font-mono)" }}
            >
              {skill.category}
            </p>
          </div>

          <button
            onClick={onClose}
            className="flex items-center justify-center flex-shrink-0 rounded-lg transition-colors duration-150 ml-3"
            style={{
              width: 32,
              height: 32,
              color: "var(--text-2)",
              background: "transparent",
            }}
            onMouseEnter={(e) =>
              ((e.currentTarget.style.background = "var(--card-hover)"),
              (e.currentTarget.style.color = "var(--text)"))
            }
            onMouseLeave={(e) =>
              ((e.currentTarget.style.background = "transparent"),
              (e.currentTarget.style.color = "var(--text-2)"))
            }
            aria-label="Close"
          >
            <span className="text-xl leading-none">&times;</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <MarkdownPreview content={skill.content} />
        </div>

        {/* Footer (optional path hint) */}
        {skill.path && (
          <div
            className="flex-shrink-0 px-5 py-2 truncate"
            style={{
              borderTop: "1px solid var(--border)",
              color: "var(--text-3)",
              fontSize: "11px",
              fontFamily: "var(--font-mono)",
              background: "color-mix(in srgb, var(--surface) 50%, transparent)",
            }}
          >
            {skill.path}
          </div>
        )}
      </div>

      <style>{`
        @keyframes modalIn {
          from { opacity: 0; transform: scale(0.96); }
          to   { opacity: 1; transform: scale(1); }
        }
        .modal-enter {
          animation: modalIn 0.18s ease-out both;
        }
      `}</style>
    </div>
  );
}
