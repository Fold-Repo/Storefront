"use client";

import React, { useRef, useState } from "react";
import { PhotoIcon, XMarkIcon, ArrowUpTrayIcon } from "@heroicons/react/24/outline";
import { ecommerceApi, UploadedImage } from "@/services/ecommerceApi";
import { cx } from "./ui";

const MAX_BYTES = 5 * 1024 * 1024;

interface ImageUploaderProps {
    value: UploadedImage[];
    onChange: (images: UploadedImage[]) => void;
    folder?: "products" | "categories" | "users";
    max?: number;
    onError?: (message: string) => void;
    /** Reports whether an upload is running, so forms can wait. */
    onUploadingChange?: (uploading: boolean) => void;
}

/**
 * Uploads images straight away (so the form only sends URLs) and shows them
 * as thumbnails. The first image is the main one; click another to make it main.
 */
export const ImageUploader: React.FC<ImageUploaderProps> = ({ value, onChange, folder = "products", max = 8, onError, onUploadingChange }) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const [uploading, setUploading] = useState(false);
    const [dragging, setDragging] = useState(false);

    const setBusy = (b: boolean) => {
        setUploading(b);
        onUploadingChange?.(b);
    };

    const addFiles = async (list: FileList | File[]) => {
        const files = Array.from(list).filter((f) => f.type.startsWith("image/"));
        const tooBig = files.filter((f) => f.size > MAX_BYTES);
        if (tooBig.length) onError?.(`${tooBig.map((f) => f.name).join(", ")} is over 5 MB`);
        const ok = files.filter((f) => f.size <= MAX_BYTES).slice(0, Math.max(0, max - value.length));
        if (!ok.length) return;
        setBusy(true);
        try {
            const uploaded = await ecommerceApi.uploadImages(ok, folder);
            onChange([...value, ...uploaded]);
        } catch (e) {
            console.error("Image upload failed", e);
            onError?.("Couldn't upload the image. Please try again.");
        } finally {
            setBusy(false);
            if (inputRef.current) inputRef.current.value = "";
        }
    };

    const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i));
    const makePrimary = (i: number) => {
        if (i === 0) return;
        const next = [...value];
        const [img] = next.splice(i, 1);
        onChange([img, ...next]);
    };

    return (
        <div className="space-y-3">
            {value.length > 0 && (
                <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                    {value.map((img, i) => (
                        <li key={img.public_id || img.url} className="group relative aspect-square overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={img.url} alt="" className="h-full w-full object-cover" />
                            {i === 0 ? (
                                <span className="absolute left-1.5 top-1.5 rounded bg-zinc-900/75 px-1.5 py-0.5 text-[10px] font-medium text-white">Main</span>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => makePrimary(i)}
                                    className="absolute left-1.5 top-1.5 rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700 opacity-0 shadow-sm transition-opacity group-hover:opacity-100 focus:opacity-100"
                                >
                                    Make main
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => remove(i)}
                                aria-label="Remove image"
                                className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1 text-zinc-600 shadow-sm hover:text-red-600"
                            >
                                <XMarkIcon className="h-3.5 w-3.5" />
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            {value.length < max && (
                <div
                    onDragOver={(e) => {
                        e.preventDefault();
                        setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e) => {
                        e.preventDefault();
                        setDragging(false);
                        if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
                    }}
                    onClick={() => !uploading && inputRef.current?.click()}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
                    className={cx(
                        "flex cursor-pointer items-center gap-4 rounded-xl border border-dashed px-5 py-5 transition-colors",
                        dragging ? "border-blue-400 bg-blue-50/60" : "border-zinc-300 bg-zinc-50/60 hover:border-zinc-400"
                    )}
                >
                    {uploading ? (
                        <span className="h-6 w-6 shrink-0 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" aria-hidden />
                    ) : value.length ? (
                        <ArrowUpTrayIcon className="h-6 w-6 shrink-0 text-zinc-400" />
                    ) : (
                        <PhotoIcon className="h-8 w-8 shrink-0 text-zinc-300" />
                    )}
                    <div className="text-sm">
                        <p className="font-medium text-zinc-900">{uploading ? "Uploading…" : value.length ? "Add more images" : "Upload images"}</p>
                        <p className="text-zinc-500">Drag and drop or click · PNG, JPG or WEBP up to 5 MB</p>
                    </div>
                    <input
                        ref={inputRef}
                        type="file"
                        accept="image/*"
                        multiple={max > 1}
                        className="sr-only"
                        onChange={(e) => e.target.files && addFiles(e.target.files)}
                    />
                </div>
            )}
        </div>
    );
};
