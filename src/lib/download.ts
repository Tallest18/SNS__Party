/** Saves a file the API made (CSV) to the user's device. */
export function saveFile({ blob, filename }: { blob: Blob; filename: string }): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  // Give the browser time to start the download before the data is freed.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
