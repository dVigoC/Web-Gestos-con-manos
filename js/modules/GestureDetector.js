import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

export class GestureDetector {
    constructor() {
        this.video = document.getElementById('video');
        this.onGestureUpdate = null;
        this.currentForce = 0.0;
        this.handLandmarker = null;
        this.isProcessing = false;
        
        // Umbrales ajustados
        this.minDistance = 0.08;  // Puño más cerrado
        this.maxDistance = 0.25;  // Mano más abierta
    }

    async init() {
        try {
            const vision = await FilesetResolver.forVisionTasks(
                "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
            );

            this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
                baseOptions: {
                    modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
                    delegate: "GPU"
                },
                numHands: 1,
                runningMode: "VIDEO",
                minHandDetectionConfidence: 0.7,
                minHandPresenceConfidence: 0.7,
                minTrackingConfidence: 0.7
            });

            console.log("✓ HandLandmarker inicializado");

            await this.startCamera();
            this.processFrame();

        } catch (error) {
            console.error("Error inicializando HandLandmarker:", error);
        }
    }

    async startCamera() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    width: 640,
                    height: 480,
                    facingMode: "user"
                }
            });
            
            this.video.srcObject = stream;
            
            return new Promise((resolve) => {
                this.video.onloadedmetadata = () => {
                    this.video.play();
                    console.log("✓ Cámara iniciada");
                    resolve();
                };
            });
        } catch (error) {
            console.error("Error accediendo a la cámara:", error);
        }
    }

    processFrame() {
        if (!this.handLandmarker || this.isProcessing) {
            requestAnimationFrame(() => this.processFrame());
            return;
        }

        this.isProcessing = true;

        try {
            const startTimeMs = performance.now();
            const results = this.handLandmarker.detectForVideo(this.video, startTimeMs);
            
            this.onResults(results);
        } catch (error) {
            console.error("Error procesando frame:", error);
        }

        this.isProcessing = false;
        requestAnimationFrame(() => this.processFrame());
    }

    onResults(results) {
        if (!results.landmarks || results.landmarks.length === 0) {
            // Sin mano detectada - volver a estado base
            this.currentForce = 0.0;
            if (this.onGestureUpdate) {
                this.onGestureUpdate(this.currentForce, 0);
            }
            return;
        }

        const landmarks = results.landmarks[0];
        
        // Puntos clave para detección
        const wrist = landmarks[0];
        const middleFingerTip = landmarks[12];
        const indexTip = landmarks[8];
        const thumbTip = landmarks[4];
        const pinkyTip = landmarks[20];
        const ringTip = landmarks[16];
        
        // Calcular distancia muñeca a dedo medio
        const distance = this.calculateDistance(wrist, middleFingerTip);
        
        // DETECTAR PUÑO CERRADO
        // Verificar si las puntas de los dedos están cerca de la muñeca
        const indexToWrist = this.calculateDistance(indexTip, wrist);
        const middleToWrist = this.calculateDistance(middleFingerTip, wrist);
        const thumbToWrist = this.calculateDistance(thumbTip, wrist);
        const pinkyToWrist = this.calculateDistance(pinkyTip, wrist);
        const ringToWrist = this.calculateDistance(ringTip, wrist);
        
        // Promedio de distancias de dedos a muñeca
        const avgFingerDistance = (indexToWrist + middleToWrist + ringToWrist + pinkyToWrist) / 4;
        
        // Si todos los dedos están cerca de la muñeca = PUÑO CERRADO
        const isFist = avgFingerDistance < 0.12 && distance < 0.15;
        
        if (isFist) {
            // PUÑO CERRADO = Fuerza 0 (volver a esfera)
            this.currentForce = 0.0;
            console.log("🤜 Puño cerrado detectado");
        } else {
            // Mano abierta/semi-abierta: mapear distancia a fuerza
            this.currentForce = this.mapRange(
                distance,
                this.minDistance,
                this.maxDistance,
                0.0,
                1.0
            );
            
            this.currentForce = Math.max(0.0, Math.min(1.0, this.currentForce));
            
            if (this.currentForce > 0.1) {
                console.log(`✋ Mano abierta: ${(this.currentForce * 100).toFixed(0)}%`);
            }
        }
        
        // CALCULAR POSICIÓN X de la mano para control direccional
        const handX = wrist.x;
        const normalizedX = (handX - 0.5) * 2; // Convertir de [0,1] a [-1,1]
        
        if (this.onGestureUpdate) {
            this.onGestureUpdate(this.currentForce, normalizedX);
        }
    }

    calculateDistance(point1, point2) {
        const dx = point2.x - point1.x;
        const dy = point2.y - point1.y;
        const dz = (point2.z || 0) - (point1.z || 0);
        return Math.sqrt(dx * dx + dy * dy + dz * dz);
    }

    mapRange(value, inMin, inMax, outMin, outMax) {
        return ((value - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin;
    }
}
