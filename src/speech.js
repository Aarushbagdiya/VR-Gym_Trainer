class SpeechManager {
    constructor() {
        this.synth = window.speechSynthesis;
        this.voice = null;
        this.lastSpokenTime = 0;
        this.cooldownMs = 3000; // Don't spam the same corection
        this.lastSpokenText = "";
        
        // Wait for voices to load
        if (speechSynthesis.onvoiceschanged !== undefined) {
            speechSynthesis.onvoiceschanged = () => {
                const voices = this.synth.getVoices();
                // Try to find a good English voice
                this.voice = voices.find(v => v.lang.includes('en-US')) || voices[0];
            };
        }
    }

    speak(text) {
        if (!this.synth) return;
        
        const now = Date.now();
        // Prevent spamming the same message within the cooldown period
        if (text === this.lastSpokenText && (now - this.lastSpokenTime) < this.cooldownMs) {
            return;
        }

        // Cancel currently speaking if it's a completely new urgent correction
        if (this.synth.speaking && text !== this.lastSpokenText) {
            this.synth.cancel();
        }

        const utterThis = new SpeechSynthesisUtterance(text);
        if (this.voice) utterThis.voice = this.voice;
        utterThis.rate = 1.1; // Slightly faster for workout motivation
        utterThis.pitch = 1;
        
        this.synth.speak(utterThis);
        this.lastSpokenText = text;
        this.lastSpokenTime = now;
    }
}

window.SpeechManager = new SpeechManager();
