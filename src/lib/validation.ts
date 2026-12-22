import { APP_CONFIG } from '../config/app';

export type ImageValidationError = 'type' | 'size' | null;

export function validateImageFile(file: File): ImageValidationError {
  if (!(APP_CONFIG.ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return 'type';
  }
  if (file.size > APP_CONFIG.MAX_IMAGE_SIZE_BYTES) {
    return 'size';
  }
  return null;
}
