import { File, UploadTask, UploadType } from "expo-file-system";

export async function uploadToR2(
  presignedUrl: string,
  fileUri: string,
  mimeType: string,
  onProgress?: (progress: number) => void
): Promise<void> {
  const file = new File(fileUri);
  const task = new UploadTask(file, presignedUrl, {
    httpMethod: "PUT",
    uploadType: UploadType.BINARY_CONTENT,
    headers: { "Content-Type": mimeType },
    onProgress: onProgress
      ? (data) => {
          const ratio = data.totalBytes > 0 ? data.bytesSent / data.totalBytes : 0;
          onProgress(Math.min(ratio, 1));
        }
      : undefined,
  });

  const result = await task.uploadAsync();
  if (result.status < 200 || result.status >= 300) {
    throw new Error(`Upload failed: HTTP ${result.status}`);
  }
}
