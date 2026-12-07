"use client";

import { useId, useRef, useState } from "react";
import { uploadFile } from "@/services/auth";
import { button, errorText, fieldLabel, hint, input } from "./fieldStyles";

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT = "image/png,image/jpeg,image/webp,image/gif,image/svg+xml";

/** Image picker: upload to the existing /uploads endpoint, or paste a URL. Value is the image URL. */
export function ImageFieldInput({
  label,
  value,
  onChange,
  readOnly,
}: {
  label: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  readOnly?: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const urlId = useId();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Choose an image file.");
    if (file.size > MAX_BYTES) return setError("Images must be 5 MB or smaller.");
    setError(null);
    setUploading(true);
    try {
      onChange(await uploadFile(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div>
      <div style={fieldLabel}>{label}</div>
      <div
        style={{
          aspectRatio: "16 / 9",
          border: "1px dashed #d4d4d8",
          borderRadius: 6,
          background: "#fafafa",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 8,
        }}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <span style={{ fontSize: 12, color: "#a1a1aa" }}>No image</span>
        )}
      </div>
      <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
        <button type="button" style={button} disabled={readOnly || uploading} onClick={() => fileRef.current?.click()}>
          {uploading ? "Uploading…" : value ? "Replace" : "Upload image"}
        </button>
        {value ? (
          <button type="button" style={button} disabled={readOnly} onClick={() => onChange(undefined)}>
            Remove
          </button>
        ) : null}
        <input ref={fileRef} type="file" accept={ACCEPT} hidden onChange={e => upload(e.target.files?.[0])} />
      </div>
      <label htmlFor={urlId} style={{ ...hint, display: "block", marginTop: 0, marginBottom: 4 }}>
        …or paste an image URL
      </label>
      <input
        id={urlId}
        type="url"
        style={input}
        value={value ?? ""}
        placeholder="https://"
        readOnly={readOnly}
        onChange={e => onChange(e.target.value || undefined)}
      />
      {error ? (
        <p role="alert" style={errorText}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
