import React, { useEffect, useRef, useState } from 'react';
import { FaceDetection, Results } from '@mediapipe/face_detection';
import { Camera } from '@mediapipe/camera_utils';
import { AlertTriangle, CheckCircle, Eye } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface CameraViewProps {
  onDistanceUpdate: (distance: number) => void;
  safeThreshold: number;
}

export default function CameraView({ onDistanceUpdate, safeThreshold }: CameraViewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [isTooClose, setIsTooClose] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const safeThresholdRef = useRef(safeThreshold);

  // Update ref when prop changes
  useEffect(() => {
    safeThresholdRef.current = safeThreshold;
  }, [safeThreshold]);

  // Heuristic for distance estimation
  // Average face width in pixels at 30cm is roughly 1/3 of the frame width on many webcams
  // We'll use the bounding box width as a proxy.
  const estimateDistance = (width: number) => {
    // This is a rough approximation: Distance (cm) = K / width_ratio
    // Let's assume at 30cm, the face takes up ~25% of the frame width.
    // K = 30 * 0.25 = 7.5
    const K = 12; // Adjusted constant for better realism
    const estimated = K / width;
    return Math.round(estimated * 10) / 10;
  };

  useEffect(() => {
    if (!videoRef.current || !canvasRef.current) return;

    let isMounted = true;

    const faceDetection = new FaceDetection({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_detection/${file}`,
    });

    faceDetection.setOptions({
      model: 'short',
      minDetectionConfidence: 0.5,
    });

    faceDetection.onResults((results: Results) => {
      if (!isMounted) return;
      
      let currentDist: number | null = null;
      if (results.detections.length > 0) {
        const detection = results.detections[0];
        const boundingBox = detection.boundingBox;
        
        // boundingBox.width is a ratio (0 to 1)
        currentDist = estimateDistance(boundingBox.width);
        setDistance(currentDist);
        onDistanceUpdate(currentDist);
        setIsTooClose(currentDist < safeThresholdRef.current);
      } else {
        setDistance(null);
        setIsTooClose(false);
      }

      // Draw results on canvas
      if (canvasRef.current) {
        const canvasCtx = canvasRef.current.getContext('2d')!;
        canvasCtx.save();
        canvasCtx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        
        if (results.detections.length > 0 && currentDist !== null) {
          const detection = results.detections[0];
          const { xCenter, yCenter, width, height } = detection.boundingBox;
          const x = (xCenter - width / 2) * canvasRef.current.width;
          const y = (yCenter - height / 2) * canvasRef.current.height;
          const w = width * canvasRef.current.width;
          const h = height * canvasRef.current.height;

          canvasCtx.strokeStyle = currentDist < safeThresholdRef.current ? '#ef4444' : '#22c55e';
          canvasCtx.lineWidth = 3;
          canvasCtx.strokeRect(x, y, w, h);
        }
        canvasCtx.restore();
      }
    });

    const camera = new Camera(videoRef.current, {
      onFrame: async () => {
        if (isMounted && videoRef.current) {
          try {
            await faceDetection.send({ image: videoRef.current });
          } catch (e) {
            console.error("Face detection send failed:", e);
          }
        }
      },
      width: 640,
      height: 480,
      facingMode: 'user'
    });

    if (!window.isSecureContext) {
      setCameraError("Camera access requires a secure connection (HTTPS). Please check your URL.");
      return;
    }

    camera.start()
      .then(() => {
        if (isMounted) setIsCameraReady(true);
      })
      .catch((err) => {
        console.error("Camera failed:", err);
        let msg = "Failed to access camera.";
        if (err.name === 'NotAllowedError') msg = "Camera permission denied. Please allow camera access in your browser settings.";
        if (err.name === 'NotFoundError') msg = "No camera found on this device.";
        if (isMounted) setCameraError(err.message || msg);
      });

    return () => {
      isMounted = false;
      camera.stop();
      faceDetection.close();
    };
  }, []); // Empty dependency array to run only once

  return (
    <div className="relative w-full max-w-2xl mx-auto aspect-video bg-black rounded-2xl overflow-hidden shadow-2xl border-4 border-slate-800">
      {cameraError ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-white bg-slate-900 z-10 p-6 text-center">
          <AlertTriangle className="w-12 h-12 text-red-500 mb-4" />
          <h3 className="text-xl font-bold mb-2">Camera Error</h3>
          <p className="text-slate-400 text-sm max-w-xs">{cameraError}</p>
          <button 
            onClick={() => window.location.reload()}
            className="mt-6 bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-xl font-bold text-sm transition-colors"
          >
            Retry Connection
          </button>
        </div>
      ) : !isCameraReady && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-white bg-slate-900 z-10">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mb-4"></div>
          <p className="font-medium">Initializing AI Vision...</p>
        </div>
      )}

      <video
        ref={videoRef}
        className="absolute inset-0 w-full h-full object-cover scale-x-[-1]"
        playsInline
        muted
      />
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full object-cover scale-x-[-1]"
        width={640}
        height={480}
      />

      <div className="absolute top-4 left-4 right-4 flex justify-between items-start pointer-events-none">
        <div className="bg-black/50 backdrop-blur-md px-4 py-2 rounded-full border border-white/20 flex items-center gap-2">
          <Eye className="w-4 h-4 text-blue-400" />
          <span className="text-white font-mono text-sm">
            {distance ? `${distance} cm` : 'Detecting...'}
          </span>
        </div>

        <AnimatePresence>
          {isTooClose && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8, y: -20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8, y: -20 }}
              className="bg-red-500 text-white px-4 py-2 rounded-full shadow-lg flex items-center gap-2"
            >
              <AlertTriangle className="w-5 h-5" />
              <span className="font-bold">TOO CLOSE!</span>
            </motion.div>
          )}
          {!isTooClose && distance && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="bg-green-500 text-white px-4 py-2 rounded-full shadow-lg flex items-center gap-2"
            >
              <CheckCircle className="w-5 h-5" />
              <span className="font-bold">SAFE DISTANCE</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {isTooClose && (
        <motion.div
          animate={{ opacity: [0.1, 0.3, 0.1] }}
          transition={{ duration: 1, repeat: Infinity }}
          className="absolute inset-0 border-8 border-red-500 pointer-events-none"
        />
      )}
    </div>
  );
}
