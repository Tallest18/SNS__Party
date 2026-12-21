/**
 * Reads QR codes from the back camera. Uses the browser's built-in BarcodeDetector where it exists
 * (Android Chrome), otherwise jsQR (iPhone, desktop), loaded only when needed.
 */

export interface QrReader {
  stop(): void;
}

export class CameraError extends Error {
  constructor(
    public readonly kind: 'denied' | 'missing' | 'unsupported' | 'other',
    message: string,
  ) {
    super(message);
    this.name = 'CameraError';
  }
}

type Decode = (video: HTMLVideoElement) => Promise<string | null>;

interface NativeDetector {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}
interface NativeDetectorClass {
  new (options: { formats: string[] }): NativeDetector;
  getSupportedFormats(): Promise<string[]>;
}

async function nativeDecoder(): Promise<Decode | null> {
  const Detector = (globalThis as { BarcodeDetector?: NativeDetectorClass }).BarcodeDetector;
  if (!Detector) return null;
  try {
    if (!(await Detector.getSupportedFormats()).includes('qr_code')) return null;
    const detector = new Detector({ formats: ['qr_code'] });
    return async (video) => (await detector.detect(video))[0]?.rawValue ?? null;
  } catch {
    return null;
  }
}

/** Largest side we hand to jsQR: enough for a phone held at arm's length, fast on old phones. */
const MAX_SCAN_SIDE = 720;

async function jsQrDecoder(): Promise<Decode> {
  const { default: jsQR } = await import('jsqr');
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new CameraError('unsupported', 'This browser cannot read QR codes.');
  return async (video) => {
    const { videoWidth: width, videoHeight: height } = video;
    if (!width || !height) return null;
    const scale = Math.min(1, MAX_SCAN_SIDE / Math.max(width, height));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(image.data, image.width, image.height, { inversionAttempts: 'attemptBoth' })?.data ?? null;
  };
}

function cameraError(error: unknown): CameraError {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return new CameraError(
      'denied',
      'Camera access is blocked. Allow the camera for this site, then try again.',
    );
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return new CameraError('missing', 'No camera found on this device.');
  }
  if (error instanceof CameraError) return error;
  return new CameraError('other', 'The camera could not start. Close other camera apps and try again.');
}

/**
 * Starts the camera in `video` and calls `onCode` with each QR it reads. The caller decides what to
 * do with repeats (the same QR stays in view for several frames).
 */
export async function startQrReader(
  video: HTMLVideoElement,
  onCode: (text: string) => void,
  options: { intervalMs?: number } = {},
): Promise<QrReader> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new CameraError(
      'unsupported',
      'This browser cannot use the camera. Open the scanner in Chrome or Safari.',
    );
  }
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
    });
  } catch (error) {
    throw cameraError(error);
  }

  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    for (const track of stream.getTracks()) track.stop();
    video.srcObject = null;
  };

  try {
    video.srcObject = stream;
    video.muted = true;
    video.setAttribute('playsinline', 'true');
    await video.play();
    const decode = (await nativeDecoder()) ?? (await jsQrDecoder());
    const interval = options.intervalMs ?? 150;
    const tick = async () => {
      if (stopped) return;
      try {
        if (video.readyState >= 2) {
          const text = await decode(video);
          if (text && !stopped) onCode(text);
        }
      } catch {
        // A bad frame: try the next one.
      }
      if (!stopped) timer = setTimeout(tick, interval);
    };
    void tick();
  } catch (error) {
    stop();
    throw cameraError(error);
  }
  return { stop };
}

/**
 * A guest's QR stays in front of the camera for a while after a green VALID. Act on a code once,
 * then again only after it has been OUT of view for `windowMs` (call this for every frame read,
 * even while a result is showing), so a ticket that was just let in doesn't flash "ALREADY USED".
 */
export function createRepeatFilter(windowMs = 4000) {
  let last: { text: string; at: number } | null = null;
  return (text: string, now = Date.now()): boolean => {
    const repeat = last !== null && last.text === text && now - last.at < windowMs;
    last = { text, at: now };
    return !repeat;
  };
}
