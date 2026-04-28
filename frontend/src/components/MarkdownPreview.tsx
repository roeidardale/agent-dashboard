import { useRef, useState, useEffect, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Components } from "react-markdown";

interface MarkdownPreviewProps {
  content: string;
  className?: string;
  maxHeight?: number;
}

const headingStyle = (level: number): React.CSSProperties => ({
  color: "var(--text)",
  fontWeight: 600,
  marginTop: level === 1 ? 0 : "1.2em",
  marginBottom: "0.5em",
  lineHeight: 1.3,
  fontSize:
    level === 1 ? "1.4rem" :
    level === 2 ? "1.2rem" :
    level === 3 ? "1.1rem" :
    "1rem",
});

const markdownComponents: Components = {
  h1: ({ children }) => <h1 style={headingStyle(1)}>{children}</h1>,
  h2: ({ children }) => <h2 style={headingStyle(2)}>{children}</h2>,
  h3: ({ children }) => <h3 style={headingStyle(3)}>{children}</h3>,
  h4: ({ children }) => <h4 style={headingStyle(4)}>{children}</h4>,
  h5: ({ children }) => <h5 style={headingStyle(5)}>{children}</h5>,
  h6: ({ children }) => <h6 style={headingStyle(6)}>{children}</h6>,

  p: ({ children }) => (
    <p style={{ color: "var(--text)", lineHeight: 1.7, margin: "0.6em 0" }}>{children}</p>
  ),

  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      style={{ color: "var(--accent-hermes)", textDecoration: "none" }}
      className="hover:underline"
    >
      {children}
    </a>
  ),

  code: ({ children, className }) => {
    const isBlock = className != null;
    if (isBlock) {
      return (
        <code
          className={className}
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "0.875em",
          }}
        >
          {children}
        </code>
      );
    }
    return (
      <code
        style={{
          background: "var(--card-hover)",
          color: "var(--text)",
          padding: "2px 6px",
          borderRadius: "4px",
          fontFamily: "var(--font-mono)",
          fontSize: "0.875em",
          border: "1px solid var(--border)",
        }}
      >
        {children}
      </code>
    );
  },

  pre: ({ children }) => (
    <pre
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: "8px",
        padding: "12px",
        overflowX: "auto",
        fontFamily: "var(--font-mono)",
        fontSize: "0.875em",
        lineHeight: 1.5,
        margin: "1em 0",
      }}
    >
      {children}
    </pre>
  ),

  blockquote: ({ children }) => (
    <blockquote
      style={{
        borderLeft: "3px solid var(--border-bright)",
        paddingLeft: "1em",
        margin: "1em 0",
        color: "var(--text-2)",
        fontStyle: "italic",
      }}
    >
      {children}
    </blockquote>
  ),

  ul: ({ children }) => (
    <ul style={{ paddingLeft: "1.4em", margin: "0.6em 0", color: "var(--text)" }}>{children}</ul>
  ),

  ol: ({ children }) => (
    <ol style={{ paddingLeft: "1.4em", margin: "0.6em 0", color: "var(--text)" }}>{children}</ol>
  ),

  li: ({ children }) => (
    <li style={{ margin: "0.25em 0", lineHeight: 1.6 }}>{children}</li>
  ),

  hr: () => (
    <hr style={{ border: "none", borderTop: "1px solid var(--border)", margin: "1.2em 0" }} />
  ),

  table: ({ children }) => (
    <table
      style={{
        width: "100%",
        borderCollapse: "collapse",
        margin: "1em 0",
        fontSize: "0.875em",
      }}
    >
      {children}
    </table>
  ),

  thead: ({ children }) => (
    <thead style={{ background: "var(--surface)" }}>{children}</thead>
  ),

  th: ({ children }) => (
    <th
      style={{
        border: "1px solid var(--border)",
        padding: "8px 12px",
        textAlign: "left",
        color: "var(--text)",
        fontWeight: 600,
      }}
    >
      {children}
    </th>
  ),

  td: ({ children }) => (
    <td
      style={{
        border: "1px solid var(--border)",
        padding: "8px 12px",
        color: "var(--text-2)",
      }}
    >
      {children}
    </td>
  ),

  img: ({ src, alt }) => (
    <img
      src={src}
      alt={alt}
      style={{ maxWidth: "100%", borderRadius: "8px", margin: "0.5em 0" }}
      loading="lazy"
    />
  ),
};

export function MarkdownPreview({ content, className = "", maxHeight }: MarkdownPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!maxHeight || !containerRef.current) return;
    const el = containerRef.current;
    setIsOverflowing(el.scrollHeight > maxHeight + 1);
  }, [content, maxHeight]);

  const toggle = useCallback(() => setExpanded((v) => !v), []);

  const wrapperStyle: React.CSSProperties = {};
  if (maxHeight && !expanded) {
    wrapperStyle.maxHeight = maxHeight;
    wrapperStyle.overflow = "hidden";
  }

  return (
    <div className={`relative ${className}`}>
      <div ref={containerRef} className="markdown-body" style={wrapperStyle}>
        <ReactMarkdown components={markdownComponents} remarkPlugins={[remarkGfm]}>
          {content}
        </ReactMarkdown>
      </div>

      {maxHeight && isOverflowing && !expanded && (
        <div
          className="absolute bottom-0 left-0 right-0 h-16 pointer-events-none"
          style={{
            background: "linear-gradient(to bottom, transparent, var(--card))",
          }}
        />
      )}

      {maxHeight && isOverflowing && (
        <button
          onClick={toggle}
          className="mt-2 text-xs font-medium transition-colors duration-150 hover:underline"
          style={{ color: "var(--accent-hermes)" }}
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}
