import { apiClient } from '@/lib/api-client';

export interface UploadResult {
    url: string;
    width: number;
    height: number;
}

/** Upload + optimize an image; `minWidth` rejects images that are too small. */
export async function uploadImage(
    file: File,
    minWidth?: number,
): Promise<UploadResult> {
    const fd = new FormData();
    fd.append('image', file);
    // Send minWidth whenever provided — including 0, which disables the check.
    const query = minWidth !== undefined ? `?minWidth=${minWidth}` : '';
    const { data } = await apiClient.post<UploadResult>(
        `/api/uploads/image${query}`,
        fd,
        { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return data;
}

export interface UploadedImage {
    url: string;
    name: string;
    /** File size in bytes. */
    size?: number;
    /** Content hash — identical uploads share it. */
    hash?: string;
    /** Used somewhere in the shop (banners, settings, orders…). */
    inUse?: boolean;
}

/** Delete uploads that aren't used; the server skips anything in use. */
export async function deleteUploadedImages(
    names: string[],
): Promise<{ deleted: string[]; skipped: string[]; freedBytes: number }> {
    const { data } = await apiClient.post<{
        data: { deleted: string[]; skipped: string[]; freedBytes: number };
    }>('/api/uploads/images/delete', { names });
    return data.data;
}

/** List previously uploaded images (most recent first) for re-use pickers. */
export async function listUploadedImages(): Promise<UploadedImage[]> {
    const { data } = await apiClient.get<{ data: UploadedImage[] }>(
        '/api/uploads/images',
    );
    return data.data;
}
