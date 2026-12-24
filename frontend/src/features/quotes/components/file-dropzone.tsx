import { useId, useRef, useState, type DragEvent } from "react";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { FILE_TYPES, formatBytes } from "@/features/quotes/utils/quote-rules";

import styles from "./file-dropzone.module.css";

interface FileDropzoneProps {
  file: File | null;
  /** Why the file can't be used: from the browser's checks or the API. */
  error: string | null;
  disabled?: boolean;
  onFile: (file: File | null) => void;
}

/** Drop a file or browse for one. Once chosen, the file is shown with a Remove button. */
export function FileDropzone({ file, error, disabled, onFile }: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const messageId = useId();

  const browse = () => inputRef.current?.click();

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    const dropped = event.dataTransfer.files[0];
    if (dropped && !disabled) onFile(dropped);
  }

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept={FILE_TYPES.join(",")}
      hidden
      aria-label="Request file"
      aria-describedby={messageId}
      onChange={(event) => {
        const chosen = event.target.files?.[0];
        if (chosen) onFile(chosen);
        event.target.value = ""; // so choosing the same file again still counts
      }}
    />
  );

  if (file && !error) {
    const type = file.name.split(".").pop()?.toLowerCase() ?? "";
    return (
      <div className={styles.chip}>
        <div
          className={`${styles.chipIcon} ${type === "eml" ? styles.eml : type === "txt" ? styles.txt : ""}`}
          aria-hidden="true"
        >
          {type.toUpperCase()}
        </div>
        <div className={styles.chipText}>
          <div className={styles.chipName}>{file.name}</div>
          <div className={styles.chipMeta} id={messageId}>
            {formatBytes(file.size)}
          </div>
        </div>
        <Button variant="ghost" size="sm" disabled={disabled} onClick={() => onFile(null)}>
          Remove
        </Button>
        {input}
      </div>
    );
  }

  return (
    <div
      className={[styles.dropzone, dragging && styles.dragging, error && styles.invalid]
        .filter(Boolean)
        .join(" ")}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <div className={styles.icon} aria-hidden="true">
        <Icon name={error ? "exclamation" : "upload"} />
      </div>
      {error && file ? (
        <>
          <strong>
            {file.name} · {formatBytes(file.size)}
          </strong>
          <span className={styles.error} id={messageId} role="alert">
            {error}
          </span>
          <button type="button" className={styles.browse} onClick={browse} disabled={disabled}>
            Choose another file
          </button>
        </>
      ) : (
        <>
          <strong>
            Drop a file here, or{" "}
            <button type="button" className={styles.browse} onClick={browse} disabled={disabled}>
              browse
            </button>
          </strong>
          {error ? (
            <span className={styles.error} id={messageId} role="alert">
              {error}
            </span>
          ) : (
            <span className={styles.hint} id={messageId}>
              .pdf, .eml or .txt, up to 5 MB. PDFs attached to an email are read too.
            </span>
          )}
        </>
      )}
      {input}
    </div>
  );
}
