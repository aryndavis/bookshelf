// The camera view for scanning a book's barcode. Everything happens on this device: the camera picture is read in
// the page and never sent anywhere. Barcodes are read by ZXing (WebAssembly), served by this site, so it works the
// same in every browser, including Safari, which has no built-in barcode reader.
import { useEffect, useRef, useState } from 'react'
import { BarcodeDetector, prepareZXingModule } from 'barcode-detector/ponyfill'
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import { isbnFromBarcode } from '../lib/barcode'

// Load the reader from this site, never from a CDN.
prepareZXingModule({ overrides: { locateFile: (path, prefix) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) } })

/** How often the camera picture is checked for a barcode. */
const SCAN_EVERY_MS = 200

export default function BarcodeScanner({ onScan, onClose }: { onScan: (isbn: string) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const hasCamera = Boolean(navigator.mediaDevices?.getUserMedia)
  const [message, setMessage] = useState(hasCamera ? 'Starting the camera…' : 'This browser can’t use the camera. Type the ISBN instead.')

  useEffect(() => {
    dialog.current?.showModal()
    if (!hasCamera) return
    let stream: MediaStream | null = null
    let timer = 0
    let stopped = false
    const detector = new BarcodeDetector({ formats: ['ean_13'] })

    const scan = async () => {
      if (stopped) return
      try {
        const found = video.current && video.current.readyState >= 2 ? await detector.detect(video.current) : []
        const isbn = found.map((code) => isbnFromBarcode(code.rawValue)).find(Boolean)
        if (isbn && !stopped) return onScan(isbn)
        if (found.length && !stopped) setMessage('That barcode isn’t a book’s. Try the one on the back cover.')
      } catch {
        // A frame that can't be read yet (the camera is still warming up); try the next one.
      }
      timer = window.setTimeout(scan, SCAN_EVERY_MS)
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then(async (camera) => {
        stream = camera
        if (stopped || !video.current) return
        video.current.srcObject = camera
        await video.current.play()
        setMessage('Point the camera at the barcode on the back cover.')
        scan()
      })
      .catch((error: Error) => {
        setMessage(
          error.name === 'NotAllowedError'
            ? 'Camera access is off. Allow it in your browser’s settings, or type the ISBN instead.'
            : 'No camera available. Type the ISBN instead.',
        )
      })

    return () => {
      stopped = true
      window.clearTimeout(timer)
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [hasCamera, onScan])

  return (
    // Escape closes a modal dialog by itself; onCancel keeps the page's state in step.
    <dialog ref={dialog} className="scanner" aria-label="Scan a barcode" onCancel={onClose}>
      <div className="scanner-view">
        <video ref={video} muted playsInline aria-hidden="true" />
        <span className="scanner-target" aria-hidden="true" />
      </div>
      <p className="hint" aria-live="polite">{message}</p>
      <button type="button" className="pixel-button secondary" onClick={onClose}>
        Cancel
      </button>
    </dialog>
  )
}
