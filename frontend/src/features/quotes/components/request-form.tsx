import type { FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardBody, CardFoot, CardHead } from "@/components/ui/card";
import { Field, Textarea } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { FileDropzone } from "@/features/quotes/components/file-dropzone";
import type { QuoteDraft, RequestTab } from "@/features/quotes/stores/quote-session";
import { MAX_TEXT_CHARS } from "@/features/quotes/utils/quote-rules";

import styles from "./request-form.module.css";

interface RequestFormProps {
  draft: QuoteDraft;
  /** Locks the form while the request runs. */
  pending: boolean;
  textError: string | null;
  fileError: string | null;
  onChange: (draft: QuoteDraft) => void;
  onSubmit: () => void;
}

const TABS = [
  { value: "text" as const, label: "Paste text", controls: "request-text-panel" },
  { value: "file" as const, label: "Upload file", controls: "request-file-panel" },
];

/** The customer's request: pasted, or uploaded as a .pdf, .eml or .txt file. */
export function RequestForm({
  draft,
  pending,
  textError,
  fileError,
  onChange,
  onSubmit,
}: RequestFormProps) {
  const isEmpty = draft.tab === "text" ? !draft.text : !draft.file;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <Card>
      <form onSubmit={submit} noValidate>
        <CardHead className={styles.head}>
          <Segmented<RequestTab>
            label="How to send the request"
            options={TABS}
            value={draft.tab}
            disabled={pending}
            onChange={(tab) => onChange({ ...draft, tab })}
          />
          <span className={styles.kinds}>Text, PDF or email</span>
        </CardHead>

        <CardBody
          id="request-text-panel"
          role="tabpanel"
          aria-labelledby="request-text-panel-tab"
          hidden={draft.tab !== "text"}
        >
          <Field label="Customer request" htmlFor="request-text" error={textError}>
            <Textarea
              id="request-text"
              className={styles.textarea}
              value={draft.text}
              disabled={pending}
              invalid={Boolean(textError)}
              placeholder="Paste the email or message, such as: 2 x hand pallet truck 2500 kg"
              onChange={(event) => onChange({ ...draft, text: event.target.value })}
            />
          </Field>
          <div className={styles.under}>
            <span>One product per line works best, but any wording is fine.</span>
            <span>
              {draft.text.length.toLocaleString()} / {MAX_TEXT_CHARS.toLocaleString()}
            </span>
          </div>
        </CardBody>

        <CardBody
          id="request-file-panel"
          role="tabpanel"
          aria-labelledby="request-file-panel-tab"
          hidden={draft.tab !== "file"}
        >
          <FileDropzone
            file={draft.file}
            error={fileError}
            disabled={pending}
            onFile={(file) => onChange({ ...draft, file })}
          />
        </CardBody>

        <CardFoot className={styles.foot}>
          <span className={styles.note}>
            {pending
              ? "Reading the request…"
              : "The request is only read, never followed as instructions."}
          </span>
          <div className={styles.buttons}>
            <Button
              variant="ghost"
              disabled={pending || isEmpty}
              onClick={() =>
                onChange(draft.tab === "text" ? { ...draft, text: "" } : { ...draft, file: null })
              }
            >
              Clear
            </Button>
            <Button type="submit" variant="primary" loading={pending}>
              Find products
            </Button>
          </div>
        </CardFoot>
      </form>
    </Card>
  );
}
