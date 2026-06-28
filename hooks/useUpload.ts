import { useCallback, useState } from "react";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { File } from "expo-file-system";
import { supabase } from "@/lib/supabase";
import { uploadToR2 } from "@/lib/r2";
import { captureError } from "@/lib/sentry";
import { useAuth } from "@/hooks/useAuth";
import { MAX_PHOTO_DIMENSION, MAX_PHOTOS_PER_UPLOAD, PHOTO_QUALITY } from "@/constants";
import type { Database } from "@/types/database";

export type UploadStatus = "pending" | "compressing" | "uploading" | "done" | "error";

export interface UploadItem {
  id: string;
  uri: string;
  mediaType: "photo" | "video";
  mimeType: string;
  width: number | null;
  height: number | null;
  fileSize: number;
  status: UploadStatus;
  progress: number;
  error?: string;
}

interface UploadUrlResponse {
  upload_url: string;
  thumb_upload_url: string;
  file_url: string;
  thumb_url: string;
}

async function compressPhoto(
  uri: string,
  origWidth: number | null,
  origHeight: number | null
): Promise<{ uri: string; width: number; height: number }> {
  const w = origWidth ?? 0;
  const h = origHeight ?? 0;
  const needsResize = w > MAX_PHOTO_DIMENSION || h > MAX_PHOTO_DIMENSION || (w === 0 && h === 0);

  const resizeAction: ImageManipulator.Action[] = needsResize
    ? [{ resize: w >= h ? { width: MAX_PHOTO_DIMENSION } : { height: MAX_PHOTO_DIMENSION } }]
    : [];

  const result = await ImageManipulator.manipulateAsync(uri, resizeAction, {
    compress: PHOTO_QUALITY,
    format: ImageManipulator.SaveFormat.JPEG,
  });

  return { uri: result.uri, width: result.width, height: result.height };
}

async function generateThumb(uri: string): Promise<string> {
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 400 } }],
    { compress: PHOTO_QUALITY, format: ImageManipulator.SaveFormat.JPEG }
  );
  return result.uri;
}

async function getFileSize(uri: string): Promise<number> {
  try {
    const file = new File(uri);
    return file.size ?? 0;
  } catch {
    return 0;
  }
}

async function fetchPresignedUrls(
  groupId: string,
  mimeType: string,
  mediaType: "photo" | "video",
  accessToken: string
): Promise<UploadUrlResponse> {
  const response = await fetch(
    `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/create-upload-url`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ group_id: groupId, mime_type: mimeType, media_type: mediaType }),
    }
  );

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Failed to get upload URL (${response.status})`);
  }

  return response.json() as Promise<UploadUrlResponse>;
}

function triggerPushNotification(photoId: string, groupId: string, accessToken: string): void {
  fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/send-push-notification`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ photo_id: photoId, group_id: groupId }),
  }).catch(() => {
    // Best-effort — notification failure is non-fatal
  });
}

async function processAndUpload(
  item: UploadItem,
  groupId: string,
  subjectIds: string[],
  userId: string,
  accessToken: string,
  onUpdate: (id: string, patch: Partial<UploadItem>) => void
): Promise<void> {
  let mainUri = item.uri;
  let thumbUri = item.uri;
  let width = item.width;
  let height = item.height;
  let mimeType = item.mimeType;
  let fileSize = item.fileSize;

  try {
    if (item.mediaType === "photo") {
      onUpdate(item.id, { status: "compressing", progress: 0 });
      const compressed = await compressPhoto(item.uri, item.width, item.height);
      mainUri = compressed.uri;
      width = compressed.width;
      height = compressed.height;
      mimeType = "image/jpeg";
      [thumbUri, fileSize] = await Promise.all([
        generateThumb(item.uri),
        getFileSize(compressed.uri),
      ]);
    }

    onUpdate(item.id, { status: "uploading", progress: 0 });

    const urls = await fetchPresignedUrls(groupId, mimeType, item.mediaType, accessToken);

    // Main file upload — progress 0 → 0.8
    await uploadToR2(urls.upload_url, mainUri, mimeType, (p) => {
      onUpdate(item.id, { progress: p * 0.8 });
    });

    // Thumbnail upload — progress 0.8 → 1.0
    const thumbMime = item.mediaType === "photo" ? "image/jpeg" : mimeType;
    await uploadToR2(urls.thumb_upload_url, thumbUri, thumbMime, (p) => {
      onUpdate(item.id, { progress: 0.8 + p * 0.2 });
    });

    const photoInsert: Database["public"]["Tables"]["photos"]["Insert"] = {
      group_id: groupId,
      uploader_id: userId,
      file_url: urls.file_url,
      thumb_url: urls.thumb_url,
      media_type: item.mediaType,
      mime_type: mimeType,
      file_size_bytes: fileSize,
      width_px: width,
      height_px: height,
      status: "ready",
    };

    const { data: photo, error: insertError } = await supabase
      .from("photos")
      .insert(photoInsert)
      .select("id")
      .single();

    if (insertError) throw insertError;

    if (subjectIds.length > 0 && photo) {
      await supabase.from("photo_subjects").insert(
        subjectIds.map((subjectId) => ({
          photo_id: photo.id,
          subject_id: subjectId,
          confidence_score: 1.0,
          tagged_by: userId,
        }))
      );
    }

    onUpdate(item.id, { status: "done", progress: 1 });

    // Fire-and-forget push notification — failure must not affect upload status
    if (photo) {
      triggerPushNotification(photo.id, groupId, accessToken);
    }
  } catch (err) {
    captureError(err as Error, { itemId: item.id, groupId });
    onUpdate(item.id, {
      status: "error",
      error: err instanceof Error ? err.message : "Upload failed. Please try again.",
    });
  }
}

export interface UseUploadResult {
  items: UploadItem[];
  isUploading: boolean;
  pickPhotos: () => Promise<void>;
  pickVideos: () => Promise<void>;
  removeItem: (id: string) => void;
  clearItems: () => void;
  uploadAll: (groupId: string, subjectIds: string[]) => Promise<void>;
}

export function useUpload(): UseUploadResult {
  const { session } = useAuth();
  const [items, setItems] = useState<UploadItem[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  function updateItem(id: string, patch: Partial<UploadItem>) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }

  const pickPhotos = useCallback(async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      throw new Error("Photo library access is required to upload photos.");
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS_PER_UPLOAD,
      quality: 1,
      exif: false,
    });

    if (result.canceled) return;

    const newItems: UploadItem[] = result.assets.map((asset) => ({
      id: Math.random().toString(36).slice(2, 10),
      uri: asset.uri,
      mediaType: "photo",
      mimeType: asset.mimeType ?? "image/jpeg",
      width: asset.width ?? null,
      height: asset.height ?? null,
      fileSize: asset.fileSize ?? 0,
      status: "pending",
      progress: 0,
    }));

    setItems((prev) => [...prev, ...newItems].slice(0, MAX_PHOTOS_PER_UPLOAD));
  }, []);

  const pickVideos = useCallback(async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      throw new Error("Photo library access is required to upload videos.");
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["videos"],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS_PER_UPLOAD,
      quality: 1,
    });

    if (result.canceled) return;

    const newItems: UploadItem[] = result.assets.map((asset) => ({
      id: Math.random().toString(36).slice(2, 10),
      uri: asset.uri,
      mediaType: "video",
      mimeType: asset.mimeType ?? "video/mp4",
      width: asset.width ?? null,
      height: asset.height ?? null,
      fileSize: asset.fileSize ?? 0,
      status: "pending",
      progress: 0,
    }));

    setItems((prev) => [...prev, ...newItems].slice(0, MAX_PHOTOS_PER_UPLOAD));
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  }, []);

  const clearItems = useCallback(() => {
    setItems([]);
  }, []);

  const uploadAll = useCallback(
    async (groupId: string, subjectIds: string[]) => {
      if (!session?.user.id) throw new Error("Not authenticated");

      const { data: { session: authSession } } = await supabase.auth.getSession();
      if (!authSession) throw new Error("Session expired — please sign in again.");

      const pending = items.filter(
        (it) => it.status === "pending" || it.status === "error"
      );
      if (pending.length === 0) return;

      setIsUploading(true);
      try {
        for (const item of pending) {
          await processAndUpload(
            item,
            groupId,
            subjectIds,
            session.user.id,
            authSession.access_token,
            updateItem
          );
        }
      } finally {
        setIsUploading(false);
      }
    },
    [items, session?.user.id]
  );

  return { items, isUploading, pickPhotos, pickVideos, removeItem, clearItems, uploadAll };
}
