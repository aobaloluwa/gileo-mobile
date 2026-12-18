import { Platform } from 'react-native';
import {
  clearAuthSession,
  getStoredAccessToken,
  getStoredRefreshToken,
  storeAuthSession,
} from './tokenStorage';

const configuredBaseUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
export const API_BASE_URL = (configuredBaseUrl || 'https://gileo.onrender.com/api/v1').replace(/\/$/, '');


let isRefreshingToken = false;

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
  isRetry = false,
): Promise<T> {
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  let response: Response;

  const authHeader: Record<string, string> = {};
  if (!options.headers || !('Authorization' in (options.headers as Record<string, string>))) {
    try {
      const token = await getStoredAccessToken();
      if (token) {
        authHeader['Authorization'] = `Bearer ${token}`;
      }
    } catch {}
  }

  try {
    response = await fetch(`${API_BASE_URL}${normalizedEndpoint}`, {
      ...options,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...authHeader,
        ...options.headers,
      },
    });
  } catch {
    throw new Error(
      `Unable to reach GILEO API (${API_BASE_URL}). Ensure your backend server is running.`,
    );
  }

  // Handle 401 Unauthorized by attempting automatic refresh
  if (response.status === 401 && !isRetry && !endpoint.includes('/auth/')) {
    if (!isRefreshingToken) {
      isRefreshingToken = true;
      try {
        const storedRefresh = await getStoredRefreshToken();
        if (storedRefresh) {
          const refreshRes = await fetch(`${API_BASE_URL}/auth/refresh`, {
            method: 'POST',
            headers: {
              Accept: 'application/json',
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ refreshToken: storedRefresh }),
          });

          const refreshData = await refreshRes.json().catch(() => null);
          if (refreshRes.ok && refreshData?.accessToken && refreshData?.refreshToken) {
            await storeAuthSession({
              accessToken: refreshData.accessToken,
              refreshToken: refreshData.refreshToken,
              user: refreshData.user || null,
            });
            isRefreshingToken = false;
            // Retry original request with new token
            return apiRequest<T>(endpoint, options, true);
          }
        }
      } catch {
        // Fall through to clear session
      } finally {
        isRefreshingToken = false;
      }
    }

    // Token refresh failed or no refresh token exists -> clear stale session
    await clearAuthSession();
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message = data?.message ?? data?.error;
    throw new Error(
      Array.isArray(message)
        ? message.join(', ')
        : typeof message === 'string' && message.trim()
          ? message
          : response.status === 401
            ? 'Your session has expired. Please log in again.'
            : 'Something went wrong. Please try again.',
    );
  }

  return data as T;
}

export async function uploadImageApi(
  uri: string,
): Promise<{ url: string; publicId?: string }> {
  if (uri.startsWith('data:image/') || uri.startsWith('http://') || uri.startsWith('https://')) {
    return { url: uri };
  }

  const token = await getStoredAccessToken();
  const formData = new FormData();

  const filename = uri.split('/').pop() || `photo_${Date.now()}.jpg`;
  const match = /\.(\w+)$/.exec(filename);
  const ext = match ? match[1].toLowerCase() : 'jpg';
  const type = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';

  const normalizedUri = Platform.OS === 'ios' && !uri.startsWith('file://') && !uri.startsWith('content://')
    ? `file://${uri}`
    : uri;

  const fileToUpload = {
    uri: normalizedUri,
    name: filename,
    type,
  } as any;

  formData.append('file', fileToUpload);

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/admin/upload/cloudinary`, {
      method: 'POST',
      headers,
      body: formData,
    });
  } catch {
    throw new Error(`Unable to connect to upload server at ${API_BASE_URL}.`);
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message = data?.message ?? data?.error ?? 'Image upload failed';
    throw new Error(Array.isArray(message) ? message.join(', ') : String(message));
  }

  return data as { url: string; publicId?: string };
}

export async function uploadMediaApi(
  uri: string,
  fileType: 'image' | 'video' | 'document',
  customName?: string,
): Promise<{ url: string; publicId?: string }> {
  if (uri.startsWith('data:') || uri.startsWith('http://') || uri.startsWith('https://')) {
    return { url: uri };
  }

  const token = await getStoredAccessToken();
  const formData = new FormData();

  const filename = customName || uri.split('/').pop() || `file_${Date.now()}`;
  const match = /\.(\w+)$/.exec(filename);
  const ext = match ? match[1].toLowerCase() : (fileType === 'image' ? 'jpg' : fileType === 'video' ? 'mp4' : 'pdf');

  let mimeType = 'application/octet-stream';
  if (fileType === 'image') {
    mimeType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
  } else if (fileType === 'video') {
    mimeType = ext === 'mov' ? 'video/quicktime' : 'video/mp4';
  } else if (fileType === 'document') {
    mimeType = ext === 'pdf' ? 'application/pdf' : 'application/msword';
  }

  const normalizedUri = Platform.OS === 'ios' && !uri.startsWith('file://') && !uri.startsWith('content://')
    ? `file://${uri}`
    : uri;

  const fileToUpload = {
    uri: normalizedUri,
    name: filename,
    type: mimeType,
  } as any;

  formData.append('file', fileToUpload);

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/admin/upload/cloudinary`, {
      method: 'POST',
      headers,
      body: formData,
    });
  } catch {
    throw new Error(`Unable to connect to upload server at ${API_BASE_URL}.`);
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message = data?.message ?? data?.error ?? 'Media upload failed';
    throw new Error(Array.isArray(message) ? message.join(', ') : String(message));
  }

  return data as { url: string; publicId?: string };
}
