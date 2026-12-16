import { Capacitor } from '@capacitor/core';
import { Camera, CameraDirection, CameraResultType, CameraSource } from '@capacitor/camera';
import { Geolocation } from '@capacitor/geolocation';

/**
 * Compresses large leaf photographs on mobile before uploading to the AI backend.
 * Keeps small test/sample files (< 250 KB) untouched to preserve crisp edges.
 */
export async function compressImageFile(file, maxDimension = 1280, quality = 0.84) {
  if (!file || !file.type?.startsWith('image/') || file.size < 250 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob || blob.size >= file.size) {
              resolve(file);
              return;
            }
            const cleanName = (file.name || 'leaf-scan').replace(/\.[^.]+$/, '') + '.jpg';
            resolve(new File([blob], cleanName, { type: 'image/jpeg', lastModified: Date.now() }));
          },
          'image/jpeg',
          quality
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

function dataUrlToFile(dataUrl, filename) {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+)/i);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], filename, { type: mime, lastModified: Date.now() });
}

/**
 * Captures or selects a crop photo via Capacitor Camera on native Android,
 * compressing oversized photos cleanly before returning a standard File.
 */
export async function captureNativeLeafPhoto(mode = 'camera') {
  if (!Capacitor.isNativePlatform()) return null;

  const permStatus = await Camera.requestPermissions({
    permissions: mode === 'camera' ? ['camera'] : ['photos'],
  });
  const granted =
    mode === 'camera' ? permStatus.camera === 'granted' : permStatus.photos !== 'denied';
  if (!granted) {
    throw new Error('Camera/gallery permission denied. Enable it in Android App Settings.');
  }

  const photo = await Camera.getPhoto({
    quality: 85,
    width: 1280,
    allowEditing: false,
    resultType: CameraResultType.DataUrl,
    source: mode === 'camera' ? CameraSource.Camera : CameraSource.Photos,
    direction: CameraDirection.Rear,
  });

  if (!photo?.dataUrl) {
    throw new Error('No image captured.');
  }

  const rawFile = dataUrlToFile(
    photo.dataUrl,
    `agroguard-leaf-${Date.now()}.${photo.format || 'jpg'}`
  );
  return compressImageFile(rawFile);
}

/**
 * Retrieves GPS coordinates via Capacitor Geolocation on native Android,
 * or falls back cleanly to browser Geolocation on web.
 */
export async function getDeviceCoordinates() {
  if (Capacitor.isNativePlatform()) {
    const perms = await Geolocation.checkPermissions();
    if (perms.location !== 'granted' && perms.coarseLocation !== 'granted') {
      const requested = await Geolocation.requestPermissions();
      if (requested.location !== 'granted' && requested.coarseLocation !== 'granted') {
        const err = new Error('Location permission denied');
        err.reason = 'denied';
        throw err;
      }
    }
    const pos = await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: 10000,
    });
    return {
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
    };
  }

  if (!navigator.geolocation) {
    const err = new Error('Geolocation not supported');
    err.reason = 'unsupported';
    throw err;
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        }),
      (geoErr) => {
        const err = new Error(geoErr.message || 'Location unavailable');
        err.reason =
          geoErr.code === 1
            ? 'denied'
            : geoErr.code === 3
              ? 'timeout'
              : 'unavailable';
        reject(err);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  });
}
