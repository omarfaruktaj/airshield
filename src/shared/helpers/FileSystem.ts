/**
 * File system helpers for import/export operations in AirShield.
 * Uses expo-document-picker and expo-file-system.
 */

import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { Result, ok, err, StorageError } from '@/domain/types/Result';

// ── Types ────────────────────────────────────────────────────────────

export interface PickedFile {
  uri: string;
  name: string;
  size?: number;
  mimeType?: string;
}

export interface SavedFile {
  uri: string;
  name: string;
}

// ── File Picking ─────────────────────────────────────────────────────

/**
 * Open a document picker for the user to select a file.
 *
 * @param options - Document picker options
 * @returns Result containing the picked file info or an error
 */
export async function pickFile(options?: {
  type?: string;
  multiple?: boolean;
}): Promise<Result<PickedFile[]>> {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: options?.type ?? '*/*',
      multiple: options?.multiple ?? false,
      copyToCacheDirectory: true,
    });

    if (result.canceled) {
      return ok([]);
    }

    const files: PickedFile[] = result.assets.map((asset) => ({
      uri: asset.uri,
      name: asset.name,
      size: asset.size,
      mimeType: asset.mimeType ?? undefined,
    }));

    return ok(files);
  } catch (error) {
    return err(error instanceof StorageError ? error : new StorageError(String(error)));
  }
}

/**
 * Pick a single file (convenience wrapper).
 */
export async function pickSingleFile(type?: string): Promise<Result<PickedFile | null>> {
  const result = await pickFile({ type, multiple: false });

  if (!result.ok) return result;

  const files = result.value;
  if (files.length === 0) return ok(null);

  return ok(files[0]!);
}

// ── File Reading ─────────────────────────────────────────────────────

/**
 * Read a file's contents as a string.
 *
 * @param uri - The file URI to read
 * @returns Result containing the file contents or an error
 */
export async function readFile(uri: string): Promise<Result<string>> {
  try {
    const content = await FileSystem.readAsStringAsync(uri);
    return ok(content);
  } catch (error) {
    return err(error instanceof StorageError ? error : new StorageError(String(error)));
  }
}

/**
 * Read a file's contents as JSON.
 *
 * @param uri - The file URI to read
 * @returns Result containing the parsed JSON or an error
 */
export async function readFileAsJson<T = unknown>(uri: string): Promise<Result<T>> {
  try {
    const contentResult = await readFile(uri);
    if (!contentResult.ok) return contentResult;

    const parsed = JSON.parse(contentResult.value) as T;
    return ok(parsed);
  } catch (error) {
    return err(error instanceof StorageError ? error : new StorageError(String(error)));
  }
}

// ── File Writing ─────────────────────────────────────────────────────

/**
 * Write content to a file.
 *
 * @param uri - The file URI to write to
 * @param content - The content to write
 * @returns Result indicating success or error
 */
export async function writeFile(uri: string, content: string): Promise<Result<void>> {
  try {
    await FileSystem.writeAsStringAsync(uri, content);
    return ok(undefined);
  } catch (error) {
    return err(error instanceof StorageError ? error : new StorageError(String(error)));
  }
}

/**
 * Write JSON data to a file.
 *
 * @param uri - The file URI to write to
 * @param data - The data to serialize and write
 * @returns Result indicating success or error
 */
export async function writeFileAsJson(uri: string, data: unknown): Promise<Result<void>> {
  try {
    const content = JSON.stringify(data, null, 2);
    return await writeFile(uri, content);
  } catch (error) {
    return err(error instanceof StorageError ? error : new StorageError(String(error)));
  }
}

// ── File Saving / Export ─────────────────────────────────────────────

/**
 * Save a file to the device's documents or downloads directory.
 * On platforms that support it, this will prompt the user to choose a save location.
 *
 * @param options - Save options
 * @returns Result with the saved file URI or an error
 */
export async function saveFile(options: {
  content: string;
  fileName: string;
  directory?: string | null;
}): Promise<Result<SavedFile>> {
  try {
    const dir = options.directory ?? (FileSystem as any).documentDirectory;
    if (!dir) {
      return err(new StorageError('No document directory available'));
    }

    // Ensure directory exists
    const dirInfo = await FileSystem.getInfoAsync(dir);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    }

    const uri = `${dir}${options.fileName}`;
    await FileSystem.writeAsStringAsync(uri, options.content);

    return ok({ uri, name: options.fileName });
  } catch (error) {
    return err(error instanceof StorageError ? error : new StorageError(String(error)));
  }
}

/**
 * Export data as a JSON file.
 */
export async function exportJsonFile(data: unknown, fileName: string): Promise<Result<SavedFile>> {
  const content = JSON.stringify(data, null, 2);
  return saveFile({ content, fileName });
}

// ── File Info ────────────────────────────────────────────────────────

/**
 * Check if a file exists at the given URI.
 */
export async function fileExists(uri: string): Promise<boolean> {
  try {
    const info = await FileSystem.getInfoAsync(uri);
    return info.exists;
  } catch {
    return false;
  }
}

/**
 * Delete a file at the given URI.
 */
export async function deleteFile(uri: string): Promise<Result<void>> {
  try {
    await FileSystem.deleteAsync(uri);
    return ok(undefined);
  } catch (error) {
    return err(error instanceof StorageError ? error : new StorageError(String(error)));
  }
}

/**
 * Get the file size in bytes.
 */
export async function getFileSize(uri: string): Promise<Result<number>> {
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists) {
      return err(new StorageError('File does not exist'));
    }
    const size = 'size' in info ? info.size : 0;
    return ok(size ?? 0);
  } catch (error) {
    return err(error instanceof StorageError ? error : new StorageError(String(error)));
  }
}
