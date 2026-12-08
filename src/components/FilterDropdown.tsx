"use client";

import { useEffect, useRef, useState } from "react";
import { C, sans, selectChevron } from "@/lib/tokens";

/* Multi-select dropdown with checkboxes; nothing selected means "all".
   Same component as the role and status filters of the user administration
   (src/app/admin/page.tsx), which still has its own copy. */

const selectStyle: React.CSSProperties = {
  fontFamily: sans,
  fontSize: 13,
  color: C.dark,
  backgroundColor: "transparent",
  border: `1px solid ${C.line}`,
  borderRadius: 2,
  padding: "6px 28px 6px 8px",
  cursor: "pointer",
  outline: "none",
  appearance: "none",
  minHeight: 36,
  backgroundImage: selectChevron(),
  backgroundRepeat: "no-repeat",
  backgroundPosition: "right 8px center",
};

export function FilterDropdown<V extends string>({
  options,
  selected,
  onChange,
  allLabel,
  ariaLabel,
  minWidth = 220,
}: {
  options: { value: V; label: string }[];
  selected: V[];
  onChange: (values: V[]) => void;
  allLabel: string;
  ariaLabel: string;
  minWidth?: number;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  function toggle(value: V) {
    onChange(
      selected.includes(value)
        ? selected.filter((v) => v !== value)
        : [...selected, value],
    );
  }

  const label =
    selected.length === 0
      ? allLabel
      : options
          .filter((o) => selected.includes(o.value))
          .map((o) => o.label)
          .join(", ");

  return (
    <div ref={containerRef} style={{ position: "relative", minWidth }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        style={{
          ...selectStyle,
          minHeight: 40,
          width: "100%",
          textAlign: "left",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </button>

      {open && (
        <div
          role="listbox"
          aria-multiselectable="true"
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            zIndex: 20,
            minWidth: "100%",
            backgroundColor: C.bg,
            border: `1px solid ${C.line}`,
            borderRadius: 4,
            boxShadow: "0 12px 32px rgba(25, 23, 24, 0.10)",
            padding: 4,
          }}
        >
          {options.map(({ value, label: optionLabel }) => {
            const checked = selected.includes(value);
            return (
              <label
                key={value}
                role="option"
                aria-selected={checked}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 12px",
                  fontFamily: sans,
                  fontSize: 13,
                  color: C.dark,
                  cursor: "pointer",
                  borderRadius: 2,
                  whiteSpace: "nowrap",
                }}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(value)}
                  style={{ cursor: "pointer", accentColor: C.purple }}
                />
                {optionLabel}
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
