import { useEffect, useRef, useState } from 'react';
import * as faceapi from '@vladmandic/face-api';

const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/';

export default function FaceCapture({ onCapture, onCancel, title = 'Face verification', description = 'Look at the camera and stay still.' }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [status, setStatus] = useState('Starting camera...');
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const startCamera = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera API unavailable');
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
        if (!active) return;
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
        if (!active) { stream.getTracks().forEach((track) => track.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setStatus('Camera ready');
      } catch (cameraError) {
        if (!active) return;
        if (cameraError.name === 'NotAllowedError') setError('Camera access was denied. Allow camera permission and try again.');
        else if (cameraError.message === 'Camera API unavailable') setError('Camera access requires a supported browser on localhost or HTTPS.');
        else setError('Could not load face models or start the camera. Check your connection and try again.');
      }
    };
    startCamera();
    return () => { active = false; streamRef.current?.getTracks().forEach((track) => track.stop()); };
  }, []);

  const captureFace = async () => {
    if (status !== 'Camera ready' || !videoRef.current) return;
    setCapturing(true);
    setError('');
    try {
      const result = await faceapi.detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.6 })).withFaceLandmarks().withFaceDescriptor();
      if (!result) { setError('No clear face detected. Move into good light and look directly at the camera.'); return; }
      const box = result.detection.box;
      if (box.width < 100 || box.height < 100) { setError('Move a little closer so the full face is easy to see.'); return; }
      await onCapture(Array.from(result.descriptor));
    } catch (captureError) {
      setError(captureError?.response?.data?.message || 'Face scanning failed. Please try again.');
    } finally { setCapturing(false); }
  };

  return (
    <div className="face-capture">
      <div className="face-capture-heading"><div><span className="eyebrow eyebrow-blue">BIOMETRIC SECURITY</span><h2>{title}</h2><p>{description}</p></div>{onCancel && <button type="button" className="face-close-button" onClick={onCancel} aria-label="Close face scanner">×</button>}</div>
      <div className="face-camera-shell"><video ref={videoRef} muted playsInline /><div className="face-guide" /></div>
      <div className="face-status"><span className={error ? 'face-status-dot error' : 'face-status-dot'} />{error || status}</div>
      <button type="button" className="primary-button face-capture-button" onClick={captureFace} disabled={capturing || status !== 'Camera ready'}>{capturing ? <span className="button-spinner" /> : null}{capturing ? 'Scanning...' : 'Capture face'}</button>
    </div>
  );
}
