// The camera view for scanning a book's barcode. Everything happens on this device: the camera picture is read in
// the page and never sent anywhere. Barcodes are read by ZXing (WebAssembly), served by this site, so it works the
// same in every browser, including Safari, which has no built-in barcode reader.
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { BarcodeDetector, prepareZXingModule } from 'barcode-detector/ponyfill'
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import { isbnFromBarcode } from '../lib/barcode'

// Load the reader from this site, never from a CDN.
prepareZXingModule({ overrides: { locateFile: (path, prefix) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) } })

/** How often the camera picture is checked for a barcode. */
const SCAN_EVERY_MS = 200
/** Failed reads in a row, once the camera is running, before the reader counts as broken rather than warming up. */
const BROKEN_AFTER = 15
/**
 * Without a size, phones (Safari on iPhone especially) send a 640×480 picture, where a book barcode's thin bars
 * blur together and never read. Asking for HD makes each bar several pixels wide.
 */
const CAMERA: MediaTrackConstraints = { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }

const NOT_A_BOOK = 'That barcode isn’t a book’s. Try the one on the back cover.'
const READY = 'Hold the barcode inside the box, about a hand’s length away, until it focuses.'

export default function BarcodeScanner({ onScan, onClose }: { onScan: (isbn: string) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const photoInput = useRef<HTMLInputElement>(null)
  const detector = useRef<BarcodeDetector | null>(null)
  /** Stops the live camera; set while it's running. Says whether the camera was live, so it can be started again. */
  const stopCamera = useRef<() => boolean>(() => false)
  /** Whether Take a photo turned off a live camera that should come back if the photo doesn't give an ISBN. */
  const resumeCamera = useRef(false)
  /** Set once the scanner closes, so a photo still being read doesn't fill in the form afterwards. */
  const closed = useRef(false)
  /** Counts camera starts; bumping it starts the live camera again. */
  const [cameraRun, setCameraRun] = useState(0)
  const hasCamera = Boolean(navigator.mediaDevices?.getUserMedia)
  const [message, setMessage] = useState(hasCamera ? 'Starting the camera…' : 'This browser can’t use the live camera. Take a photo of the barcode, or type the ISBN.')
  const [reading, setReading] = useState(false)

  detector.current ??= new BarcodeDetector({ formats: ['ean_13'] })

  useEffect(() => {
    closed.current = false
    dialog.current?.showModal()
    return () => {
      closed.current = true
    }
  }, [])

  /** Brings the live camera back after Take a photo, if it was running before. */
  const resume = () => {
    if (!resumeCamera.current || closed.current) return
    resumeCamera.current = false
    setCameraRun((run) => run + 1)
  }

  // Backing out of the phone's camera app fires cancel (not change) on the file input.
  useEffect(() => {
    const input = photoInput.current
    if (!input) return
    // No photo was taken, so any older photo's message no longer applies.
    const onCancel = () => {
      if (resumeCamera.current) setMessage(READY)
      resume()
    }
    input.addEventListener('cancel', onCancel)
    return () => input.removeEventListener('cancel', onCancel)
  })

  useEffect(() => {
    if (!hasCamera) return
    let stream: MediaStream | null = null
    let timer = 0
    let stopped = false
    /** Set when the camera couldn't start (say, access denied), so Take a photo won't try it again. */
    let failed = false
    let failures = 0

    const stop = () => {
      // A camera that's still starting counts as live: it should come back too.
      const wasLive = !stopped && !failed
      stopped = true
      window.clearTimeout(timer)
      stream?.getTracks().forEach((track) => track.stop())
      return wasLive
    }
    stopCamera.current = stop

    const scan = async () => {
      if (stopped) return
      const frame = video.current
      if (frame && frame.readyState >= 2) {
        try {
          const found = await detector.current!.detect(frame)
          const wasBroken = failures >= BROKEN_AFTER
          failures = 0
          const isbn = found.map((code) => isbnFromBarcode(code.rawValue)).find(Boolean)
          if (isbn && !stopped) return onScan(isbn)
          if (found.length && !stopped) setMessage(NOT_A_BOOK)
          else if (wasBroken && !stopped) setMessage(READY)
        } catch {
          // A frame can fail while the camera warms up. Many in a row means the reader itself isn't working.
          if (++failures === BROKEN_AFTER && !stopped) setMessage('The barcode reader couldn’t start. Take a photo of the barcode instead, or type the ISBN.')
        }
      }
      timer = window.setTimeout(scan, SCAN_EVERY_MS)
    }

    navigator.mediaDevices
      .getUserMedia({ video: CAMERA, audio: false })
      .then(async (camera) => {
        stream = camera
        if (stopped || !video.current) return stop()
        // Keep refocusing as the book moves, where the browser allows it (Chrome on Android; Safari focuses on its own).
        const [track] = camera.getVideoTracks()
        const focusModes = (track.getCapabilities?.() as { focusMode?: string[] } | undefined)?.focusMode
        if (focusModes?.includes('continuous')) await track.applyConstraints({ advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet] }).catch(() => {})
        // Take a photo (or closing) can stop the camera while it's starting; leave the message to that.
        if (stopped || !video.current) return
        video.current.srcObject = camera
        await video.current.play()
        if (stopped) return
        // A restart after a photo keeps the photo's message (what went wrong with it) on screen.
        if (cameraRun === 0) setMessage(READY)
        scan()
      })
      .catch((error: Error) => {
        failed = true
        if (stopped) return
        setMessage(
          error.name === 'NotAllowedError'
            ? 'Camera access is off. Take a photo of the barcode instead, or allow the camera in your browser’s settings.'
            : 'No live camera available. Take a photo of the barcode, or type the ISBN.',
        )
      })

    return () => {
      stop()
    }
  }, [hasCamera, onScan, cameraRun])

  /** Reads the barcode from a photo taken with the phone's own camera, which focuses better than the live view. */
  const readPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) {
      if (resumeCamera.current) setMessage(READY)
      return resume()
    }
    setReading(true)
    setMessage('Reading the photo…')
    try {
      const found = await detector.current!.detect(file)
      if (closed.current) return
      const isbn = found.map((code) => isbnFromBarcode(code.rawValue)).find(Boolean)
      if (isbn) return onScan(isbn)
      setMessage(found.length ? NOT_A_BOOK : 'No barcode found in that photo. Try again closer, with the barcode filling most of the picture.')
      resume()
    } catch {
      if (closed.current) return
      setMessage('That photo couldn’t be read. Try another, or type the ISBN.')
      resume()
    } finally {
      setReading(false)
    }
  }

  return (
    // Escape closes a modal dialog by itself; onCancel keeps the page's state in step.
    <dialog ref={dialog} className="scanner" aria-label="Scan a barcode" onCancel={onClose}>
      <div className="scanner-view">
        <video ref={video} muted playsInline aria-hidden="true" />
        <span className="scanner-target" aria-hidden="true" />
      </div>
      <p className="hint" aria-live="polite">
        {message}
      </p>
      <div className="scanner-buttons">
        <button
          type="button"
          className="pixel-button"
          disabled={reading}
          onClick={() => {
            // The phone's camera app needs the camera, so the live view lets go of it first.
            resumeCamera.current = stopCamera.current() || resumeCamera.current
            photoInput.current?.click()
          }}
        >
          Take a photo
        </button>
        <button type="button" className="pixel-button secondary" onClick={onClose}>
          Cancel
        </button>
      </div>
      <input ref={photoInput} type="file" accept="image/*" capture="environment" hidden onChange={readPhoto} />
    </dialog>
  )
}
