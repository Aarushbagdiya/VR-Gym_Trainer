class PoseDetector {
    constructor(videoElement, canvasElement, onResultsCallback) {
        this.videoElement = videoElement;
        this.canvasElement = canvasElement;
        this.onResultsCallback = onResultsCallback;
        
        // Initialize MediaPipe Pose from globals
        this.pose = new window.Pose({locateFile: (file) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`;
        }});
        
        this.pose.setOptions({
            modelComplexity: 1, // 0 = fast/low accuracy, 1 = balanced, 2 = heavy/high accuracy
            smoothLandmarks: true,
            enableSegmentation: false,
            minDetectionConfidence: 0.6,
            minTrackingConfidence: 0.6
        });
        
        this.pose.onResults((results) => {
            this.onResultsCallback(results);
        });
        
        this.camera = null;
    }

    start() {
        return new Promise((resolve, reject) => {
            try {
                this.camera = new window.Camera(this.videoElement, {
                    onFrame: async () => {
                        await this.pose.send({image: this.videoElement});
                    },
                    width: 1280,
                    height: 720
                });
                this.camera.start();
                resolve();
            } catch(e) {
                reject(e);
            }
        });
    }

    stop() {
        if (this.camera) {
            this.camera.stop();
        }
    }
}

window.PoseDetector = PoseDetector;
