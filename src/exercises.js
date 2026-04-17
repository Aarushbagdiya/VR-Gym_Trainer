class BaseExercise {
    constructor() {
        this.reps = 0;
        this.stage = "up"; // Default resting state
        this.mistakes = [];
        this.errorJoints = [];
        this.feedback = "Good Form!";
        this.isCorrect = true;
        this.lastRepTime = 0;
        
        // Exact Rep Scoring System
        this.repScores = []; 
        this.isAttempting = false; 
        this.currentAttemptFrames = 0;
        this.currentAttemptBadFrames = 0;
    }

    addMistake(msg) {
        if (!this.mistakes.includes(msg)) {
            this.mistakes.push(msg);
        }
    }

    get accuracy() {
        if (this.repScores.length === 0 && !this.isAttempting) return 100;
        
        let sum = this.repScores.reduce((a, b) => a + b, 0);
        let count = this.repScores.length;
        
        // Blend in the current live attempt so UI updates instantly
        if (this.isAttempting && this.currentAttemptFrames > 0) {
            let currentScore = Math.floor(100 - ((this.currentAttemptBadFrames / this.currentAttemptFrames) * 100));
            sum += Math.max(0, currentScore);
            count++;
        }
        
        return Math.max(0, Math.floor(sum / count));
    }
    
    startAttempt() {
        if (!this.isAttempting) {
            this.isAttempting = true;
            this.currentAttemptFrames = 0;
            this.currentAttemptBadFrames = 0;
            this.attemptMinAngle = 999;
        }
    }
    
    endAttempt() {
        if (this.isAttempting) {
            this.isAttempting = false;
            if (this.currentAttemptFrames > 5) { // Prevent micro-jitters
                let score = 100 - ((this.currentAttemptBadFrames / this.currentAttemptFrames) * 100);
                this.repScores.push(Math.max(0, Math.floor(score)));
            }
        }
    }
    
    trackAttempt(isCorrect) {
        if (this.isAttempting) {
            this.currentAttemptFrames++;
            if (!isCorrect) this.currentAttemptBadFrames++;
        }
    }

    evaluate(landmarks) {
        // To be overridden by children
        return { reps: this.reps, feedback: this.feedback, errorJoints: this.errorJoints, isCorrect: this.isCorrect };
    }
}

class Squat extends BaseExercise {
    evaluate(landmarks) {
        this.errorJoints = [];
        this.isCorrect = true;
        this.feedback = "Good Form!";

        // Landmarks (Left side usually sufficient if facing side, but let's check left as default)
        const lHip = landmarks[23];
        const lKnee = landmarks[25];
        const lAnkle = landmarks[27];
        const lShoulder = landmarks[11];
        
        // Calculate angles
        const kneeAngle = MathUtils.calculateAngle(lHip, lKnee, lAnkle);
        const hipAngle = MathUtils.calculateAngle(lShoulder, lHip, lKnee);

        // Start Attempt
        if (kneeAngle < 150) {
            if (this.stage === 'up') {
                this.stage = 'down';
                this.startAttempt();
            }
            
            // Check form only if engaging: back should not round
            if (hipAngle < 75) {
                this.feedback = "Keep your chest up!";
                this.isCorrect = false;
                this.errorJoints = [11, 23, 25]; // Shoulder, Hip, Knee
                window.SpeechManager.speak("Keep chest up");
            }
            
            // Note: Knee caving
            const rKnee = landmarks[26];
            const rHip = landmarks[24];
            const distanceKnees = Math.abs(lKnee.x - rKnee.x);
            const distanceHips = Math.abs(lHip.x - rHip.x);
            if (distanceKnees < distanceHips * 0.7) { 
                this.feedback = "Don't let knees cave in!";
                this.isCorrect = false;
                this.errorJoints = [25, 26]; // Both knees
                window.SpeechManager.speak("Push your knees out");
            }
        }

        // Track absolute depth achieved this attempt
        if (this.isAttempting) {
            this.attemptMinAngle = Math.min(this.attemptMinAngle, kneeAngle);
        }

        // Complete Rep Attempt
        if (kneeAngle > 160) {
            if (this.stage === 'down') {
                this.stage = 'up';
                
                // Did they go deep enough? (105 degrees is barely halfway down a squat)
                if (this.attemptMinAngle > 105) {
                    this.feedback = "Half Squat! Go much deeper next time.";
                    this.isCorrect = false;
                    this.addMistake("Incomplete Rep - Didn't go deep enough.");
                    window.SpeechManager.speak("Half rep, go deeper.");
                    
                    // Massive form penalty (lose 80% accuracy for this rep)
                    this.currentAttemptBadFrames += this.currentAttemptFrames * 0.8; 
                }
                
                this.endAttempt();
                
                const now = Date.now();
                if (now - this.lastRepTime > 1000) { // 1 second debounce
                    this.reps += 1;
                    this.lastRepTime = now;
                }
            }
        }

        if (!this.isCorrect) this.addMistake(this.feedback);
        this.trackAttempt(this.isCorrect);

        return { reps: this.reps, feedback: this.feedback, errorJoints: this.errorJoints, isCorrect: this.isCorrect };
    }
}

class BicepCurl extends BaseExercise {
    constructor() {
        super();
        this.stage = "down"; // Biceps start resting in 'down' state (arms hanging)
    }
    evaluate(landmarks) {
        this.errorJoints = [];
        this.isCorrect = true;
        this.feedback = "Good Form!";

        // Use right arm for simplicity (or we can detect which is visible)
        const shoulder = landmarks[12];
        const elbow = landmarks[14];
        const wrist = landmarks[16];
        const hip = landmarks[24];

        const elbowAngle = MathUtils.calculateAngle(shoulder, elbow, wrist);
        const shoulderAngle = MathUtils.calculateAngle(hip, shoulder, elbow);

        // Check if upper arm is swinging
        if (this.isAttempting && shoulderAngle > 20) {
            this.feedback = "Lock your elbow in place!";
            this.isCorrect = false;
            this.errorJoints = [12, 14]; // Shoulder, Elbow
            window.SpeechManager.speak("Keep upper arm still");
        }

        // Track absolute curl peak achieved this attempt
        if (this.isAttempting) {
            this.attemptMinAngle = Math.min(this.attemptMinAngle, elbowAngle);
        }

        // Lifecycle Mapping
        if (elbowAngle < 130) {
            if (this.stage === "down") {
                this.stage = "up";
                this.startAttempt();
            }
        }
        
        if (elbowAngle > 145) {
            if (this.stage === 'up') {
                this.stage = "down";
                
                // Did they curl it up high enough?
                if (this.attemptMinAngle > 70) {
                    this.feedback = "Incomplete Curl! Bring your hand higher.";
                    this.isCorrect = false;
                    this.addMistake("Incomplete Curl - Full range of motion required.");
                    window.SpeechManager.speak("Curl higher.");
                    this.currentAttemptBadFrames += this.currentAttemptFrames * 0.8; 
                }

                this.endAttempt();
                
                const now = Date.now();
                if (now - this.lastRepTime > 500) { 
                    this.reps += 1;
                    this.lastRepTime = now;
                }
            }
        }

        if (!this.isCorrect) this.addMistake(this.feedback);
        this.trackAttempt(this.isCorrect);

        return { reps: this.reps, feedback: this.feedback, errorJoints: this.errorJoints, isCorrect: this.isCorrect };
    }
}

class Plank extends BaseExercise {
    constructor() {
        super();
        this.holdTime = 0;
        this.lastTime = Date.now();
    }
    evaluate(landmarks) {
        this.errorJoints = [];
        this.isCorrect = true;
        this.feedback = "Good Form! Keep holding.";

        const shoulder = landmarks[11];
        const hip = landmarks[23];
        const ankle = landmarks[27];

        const bodyAngle = MathUtils.calculateAngle(shoulder, hip, ankle);

        // More stringent body alignment check
        if (bodyAngle < 165) { // Hips too high or too low
            this.feedback = "Lower your hips to form a straight line!";
            this.isCorrect = false;
            this.errorJoints = [11, 23, 27];
            window.SpeechManager.speak("Straighten your body");
            this.isHolding = false;
        } else if (bodyAngle > 185) {
            this.feedback = "Raise your hips slightly!";
            this.isCorrect = false;
            this.errorJoints = [11, 23, 27];
            window.SpeechManager.speak("Raise your hips");
            this.isHolding = false;
        } else {
            this.isHolding = true;
        }

        // Track hold time instead of reps
        const now = Date.now();
        const delta = (now - this.lastTime) / 1000;
        this.lastTime = now;
        
        if (this.isHolding) {
            this.holdTime += delta;
            this.startAttempt(); // Plank is one massive attempt
        } else {
            this.endAttempt();
        }
        
        // Show seconds rounded as "reps" for UI consistency
        this.reps = Math.floor(this.holdTime);

        if (!this.isCorrect) this.addMistake(this.feedback);
        this.trackAttempt(this.isCorrect);

        return { reps: this.reps, feedback: this.feedback, errorJoints: this.errorJoints, isCorrect: this.isCorrect };
    }
}

class Lunge extends BaseExercise {
    evaluate(landmarks) {
        this.errorJoints = [];
        this.isCorrect = true;
        this.feedback = "Good Form!";

        const lHip = landmarks[23];
        const lKnee = landmarks[25];
        const lAnkle = landmarks[27];

        const rHip = landmarks[24];
        const rKnee = landmarks[26];
        const rAnkle = landmarks[28];

        const lKneeAngle = MathUtils.calculateAngle(lHip, lKnee, lAnkle);
        const rKneeAngle = MathUtils.calculateAngle(rHip, rKnee, rAnkle);

        // Heuristic: determine which leg is forward based on y coordinate height or knee angle.
        if (lKneeAngle < 145 || rKneeAngle < 145) {
            if (this.stage === 'up') {
                this.stage = 'down';
                this.startAttempt();
            }
            
            // Form check: back knee must be low enough, and front knee should approach 90 deg
            if (Math.min(lKneeAngle, rKneeAngle) > 105) {
                this.feedback = "Go deeper!";
                this.isCorrect = false;
                this.errorJoints = [25, 26]; // Both knees
                if(Date.now() - this.lastTime > 2000) { window.SpeechManager.speak("Lower your knee closer to the ground"); }
            }
        }

        // Track absolute depth achieved this attempt
        if (this.isAttempting) {
            this.attemptMinAngle = Math.min(this.attemptMinAngle, Math.min(lKneeAngle, rKneeAngle));
        }

        if (lKneeAngle > 160 && rKneeAngle > 160) {
            if (this.stage === 'down') {
                this.stage = 'up';
                
                // Did they drop their knee low enough?
                if (this.attemptMinAngle > 105) {
                    this.feedback = "Half Lunge! Drop your back knee lower.";
                    this.isCorrect = false;
                    this.addMistake("Incomplete Lunge - Knee remained too high.");
                    window.SpeechManager.speak("Half lunge, drop lower.");
                    this.currentAttemptBadFrames += this.currentAttemptFrames * 0.8; 
                }

                this.endAttempt();
                
                const now = Date.now();
                if (now - this.lastRepTime > 1000) {
                    this.reps += 1;
                    this.lastRepTime = now;
                }
            }
        }

        if (!this.isCorrect) this.addMistake(this.feedback);
        this.trackAttempt(this.isCorrect);

        return { reps: this.reps, feedback: this.feedback, errorJoints: this.errorJoints, isCorrect: this.isCorrect };
    }
}

window.Exercises = {
    squat: Squat,
    bicep_curl: BicepCurl,
    plank: Plank,
    lunge: Lunge
};
