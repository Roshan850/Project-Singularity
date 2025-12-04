import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";

// Initialize Firebase (if config exists)
const firebaseConfig = JSON.parse(typeof __firebase_config !== 'undefined' ? __firebase_config : '{}');
if(Object.keys(firebaseConfig).length > 0) {
    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    signInAnonymously(auth).catch(console.error);
}

/* --- AUDIO ENGINE --- */
class SoundEngine {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.2;
        this.masterGain.connect(this.ctx.destination);
    }
    playTone(freq, type='sine', duration=0.1) {
        if(this.ctx.state === 'suspended') this.ctx.resume();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }
    playTyping() { this.playTone(800, 'square', 0.05); }
    playConfirm() { this.playTone(1200, 'sine', 0.2); }
    playWarp() {
        if(this.ctx.state === 'suspended') this.ctx.resume();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(100, this.ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(600, this.ctx.currentTime + 2);
        gain.gain.setValueAtTime(0, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.4, this.ctx.currentTime + 1);
        gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 2.5);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start();
        osc.stop(this.ctx.currentTime + 2.5);
    }
}
const audio = new SoundEngine();

function speak(text) {
    if('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.pitch = 0.9; 
        utterance.rate = 1.0;
        const voices = window.speechSynthesis.getVoices();
        const preferred = voices.find(v => v.name.includes('Google US English') || v.name.includes('Samantha') || v.lang === 'en-US');
        if(preferred) utterance.voice = preferred;
        window.speechSynthesis.speak(utterance);
    }
}

/* --- DOM ELEMENTS --- */
const els = {
    h: document.getElementById('clock-h'),
    m: document.getElementById('clock-m'),
    s: document.getElementById('clock-s'),
    date: document.getElementById('clock-date'),
    logs: document.getElementById('system-logs'),
    cmdInput: document.getElementById('cmd-input'),
    inpDate: document.getElementById('input-date'),
    inpTime: document.getElementById('input-time'),
    inpLoc: document.getElementById('input-location'), // Hidden input
    mainScreen: document.getElementById('main-screen'),
    eventDisplay: document.getElementById('event-display'),
    eventText: document.getElementById('event-text'),
    wTemp: document.getElementById('weather-temp'),
    wDesc: document.getElementById('weather-desc'),
    wWind: document.getElementById('weather-wind'),
    wLat: document.getElementById('weather-lat'),
    wLon: document.getElementById('weather-lon'),
    jumpBtn: document.getElementById('jump-btn'),
    retBtn: document.getElementById('return-btn'),
    engineStatus: document.getElementById('engine-status'),
    fluxBar: document.getElementById('flux-bar'),
    bootScreen: document.getElementById('boot-screen'),
    bootText: document.getElementById('boot-text'),
    mainHud: document.getElementById('main-hud'),
    micBtn: document.getElementById('mic-btn'),
    voiceStatus: document.getElementById('voice-status')
};

/* --- STATE --- */
let state = {
    offset: 0,
    isJumping: false,
    currentLat: 40.7128,
    currentLon: -74.0060,
    locationName: "New York"
};

const timelineEvents = {
    2025: "Artemis II Lunar Flyby", 2029: "Apophis Asteroid Flyby", 2030: "Europa Clipper Arrival",
    2045: "Technological Singularity", 2050: "Global Net Zero Achieved", 2069: "Interstellar Probe Launch"
};
const headlines = ["Mars Colony Established", "AI Rights Bill Passed", "Ocean Cities Constructed", "Fusion Power Grid Online"];

/* --- BOOT SEQUENCE --- */
async function runBootSequence() {
    const lines = ["BOOT.SEQUENCE_INIT", "LOADING.NEURAL_NET", "SYNC.ATOMIC_CLOCK", "CALIBRATING.FLUX", "SYSTEM.READY"];
    for (let line of lines) {
        await new Promise(r => setTimeout(r, 300));
        const p = document.createElement('div');
        p.className = 'boot-line text-xs';
        p.innerText = `> ${line}`;
        els.bootText.appendChild(p);
        audio.playTyping();
    }
    await new Promise(r => setTimeout(r, 500));
    els.bootScreen.style.opacity = '0';
    setTimeout(() => {
        els.bootScreen.style.display = 'none';
        els.mainHud.style.opacity = '1';
        speak("Chronos Online.");
    }, 800);
}
window.onload = () => {
    els.inpDate.valueAsDate = new Date();
    setTimeout(runBootSequence, 100);
};

/* --- CLOCK LOGIC --- */
function updateClock() {
    const now = new Date();
    const time = new Date(now.getTime() + state.offset);
    els.h.innerText = String(time.getHours()).padStart(2, '0');
    els.m.innerText = String(time.getMinutes()).padStart(2, '0');
    els.s.innerText = String(time.getSeconds()).padStart(2, '0');
    els.date.innerText = time.toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }).toUpperCase();
    
    // Flux visualizer
    if(state.isJumping) {
        els.fluxBar.style.width = Math.random() * 100 + '%';
    } else {
        els.fluxBar.style.width = (time.getSeconds() / 60) * 100 + '%';
    }
    requestAnimationFrame(updateClock);
}
requestAnimationFrame(updateClock);

function log(msg, type='info') {
    const div = document.createElement('div');
    const time = new Date().toLocaleTimeString('en-US',{hour12:false});
    div.innerHTML = `<span class="opacity-50">[${time}]</span> ${msg}`;
    div.className = type === 'error' ? "text-red-400" : (type === 'success' ? "text-cyan-400" : "text-blue-300");
    els.logs.appendChild(div);
    els.logs.scrollTop = els.logs.scrollHeight;
}

/* --- COMMAND PARSING --- */
function parseCommand(text) {
    text = text.toUpperCase();
    let year = null;
    let location = null;

    // Extract Year (4 digits)
    const yearMatch = text.match(/\b(18|19|20|21|22|30)\d{2}\b/);
    if (yearMatch) {
        year = yearMatch[0];
        text = text.replace(year, ''); 
    }

    // Remove filler words
    const cleanText = text.replace(/(GO TO|JUMP TO|TARGET|SET DESTINATION|TRAVEL TO|YEAR|IN|AT)/g, '').trim();
    
    // Assume remaining text is location if it's long enough
    if (cleanText.length > 2) location = cleanText;

    return { year, location };
}

/* --- VOICE RECOGNITION --- */
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition;

if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
        els.micBtn.classList.add('mic-active');
        els.voiceStatus.innerText = "LISTENING";
        els.voiceStatus.className = "text-cyan-400 animate-pulse";
        log("Voice Input Active...", "warn");
    };

    recognition.onend = () => {
        els.micBtn.classList.remove('mic-active');
        els.voiceStatus.innerText = "READY";
        els.voiceStatus.className = "text-blue-400";
    };

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        els.cmdInput.value = transcript.toUpperCase();
        log(`Voice Command: "${transcript}"`, "success");
        processInput(transcript);
    };
} else {
    els.micBtn.style.display = 'none';
    log("Speech API not supported.", "error");
}

window.toggleVoice = () => {
    if (recognition) {
        audio.playConfirm();
        recognition.start();
    }
};

// Text Input Handler
els.cmdInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        audio.playTyping();
        processInput(els.cmdInput.value);
    }
});

function processInput(text) {
    const data = parseCommand(text);
    
    if (data.location) {
        els.inpLoc.value = data.location; // Update hidden input
        log(`Target Locked: ${data.location}`, "info");
    }
    
    if (data.year) {
        // Set date input to Jan 1st of that year
        els.inpDate.value = `${data.year}-01-01`;
        log(`Temporal Lock: ${data.year}`, "info");
    }

    if (data.location || data.year) {
        speak(`Coordinates received. ${data.location ? data.location : ''} ${data.year ? data.year : ''}`);
    } else {
        log("Command not recognized.", "error");
        speak("Command not recognized.");
    }
}

/* --- API & JUMP LOGIC --- */
async function getCoordinates(city) {
    try {
        const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
        const data = await res.json();
        if(data.results && data.results.length > 0) return data.results[0];
    } catch(e) {}
    return null;
}

async function fetchWeather(lat, lon, dateObj) {
    const isFuture = dateObj.getFullYear() > new Date().getFullYear();
    if(!isFuture) {
        try {
            const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`);
            const data = await res.json();
            return { temp: data.current_weather.temperature, wind: data.current_weather.windspeed, isSim: false };
        } catch(e) {}
    }
    // Fallback / Simulation
    const diff = dateObj.getFullYear() - new Date().getFullYear();
    return { temp: (15 + diff * 0.05).toFixed(1), wind: (10 + Math.random()*20).toFixed(1), isSim: true };
}

/* --- Event Listeners for Buttons --- */
// Note: We attach these here because type="module" doesn't put functions in global scope for onclick attributes in HTML
els.jumpBtn.addEventListener('click', engageJump);
els.retBtn.addEventListener('click', returnHome);
els.micBtn.addEventListener('click', toggleVoice);

async function engageJump() {
    if(state.isJumping) return;
    audio.playConfirm();

    const dateVal = els.inpDate.value;
    const timeVal = els.inpTime.value;
    const locVal = els.inpLoc.value || els.cmdInput.value || "New York"; 
    
    const parsedLoc = parseCommand(locVal).location || locVal;

    if(!dateVal) { log("Error: Date required.", "error"); speak("Date required."); return; }

    state.isJumping = true;
    warpSpeed = 20; 
    audio.playWarp();
    speak("Engaging Warp Drive.");

    els.jumpBtn.innerHTML = `<span class="animate-pulse text-red-400">WARP ACTIVE</span>`;
    els.engineStatus.innerText = "FLUX MAX";
    els.engineStatus.className = "text-[9px] bg-red-900 text-red-200 px-2 py-1 rounded font-mono animate-pulse";

    const coords = await getCoordinates(parsedLoc);
    if(coords) {
        state.currentLat = coords.latitude;
        state.currentLon = coords.longitude;
        state.locationName = coords.name;
    }

    // Travel simulation
    setTimeout(async () => {
        const now = new Date();
        const target = new Date(`${dateVal}T${timeVal}`);
        state.offset = target.getTime() - now.getTime();
        
        const weather = await fetchWeather(state.currentLat, state.currentLon, target);
        
        // UI Updates
        els.wTemp.innerText = `${weather.temp}°C`;
        els.wWind.innerText = `${weather.wind} km/h`;
        els.wLat.innerText = state.currentLat.toFixed(2);
        els.wLon.innerText = state.currentLon.toFixed(2);
        els.wDesc.innerText = weather.isSim ? "SIMULATION" : "LIVE FEED";
        els.wDesc.className = weather.isSim ? "text-xs text-yellow-500 font-mono tracking-widest mt-1" : "text-xs text-cyan-500 font-mono tracking-widest mt-1";

        els.eventDisplay.classList.remove('hidden');
        setTimeout(() => els.eventDisplay.classList.add('translate-y-0'), 100);
        
        const year = target.getFullYear();
        const eventText = timelineEvents[year] || `YEAR ${year}: ${headlines[Math.floor(Math.random()*headlines.length)]}`;
        els.eventText.innerText = eventText.toUpperCase();
        speak(eventText);

        // Reset
        warpSpeed = 1;
        state.isJumping = false;
        els.jumpBtn.innerHTML = `<span class="relative z-10">INITIATE SEQUENCE</span><div class="absolute inset-0 bg-cyan-400 transform scale-x-0 group-hover:scale-x-100 transition-transform origin-left duration-300 -z-0"></div>`;
        els.retBtn.classList.remove('hidden');
        els.engineStatus.innerText = "STABLE";
        els.engineStatus.className = "text-[9px] bg-green-900/50 text-green-300 px-2 py-1 rounded font-mono";
        
        log(`Arrived: ${state.locationName} ${year}`, "success");

    }, 2500);
}

function returnHome() {
    audio.playConfirm();
    state.offset = 0;
    els.retBtn.classList.add('hidden');
    speak("Returning to present.");
    log("Returning to Present...", "info");
    els.eventDisplay.classList.add('hidden');
}

/* --- WARP CANVAS --- */
const canvas = document.getElementById('warp-canvas');
const ctx = canvas.getContext('2d');
let width, height, warpSpeed = 1;
const stars = [];

function resize() { width = canvas.width = window.innerWidth; height = canvas.height = window.innerHeight; }
window.addEventListener('resize', resize);
resize();

class Star {
    constructor() { this.reset(); }
    reset() { this.x = (Math.random()-0.5)*width; this.y = (Math.random()-0.5)*height; this.z = Math.random()*width; this.pz = this.z; }
    update() { this.z -= (15 * warpSpeed); if(this.z<1) { this.reset(); this.z=width; this.pz=this.z; } }
    draw() {
        const sx = (this.x/this.z)*width+width/2; const sy = (this.y/this.z)*height+height/2;
        const px = (this.x/this.pz)*width+width/2; const py = (this.y/this.pz)*height+height/2;
        this.pz = this.z;
        if(sx<0 || sx>width || sy<0 || sy>height) return;
        ctx.beginPath(); ctx.moveTo(px,py); ctx.lineTo(sx,sy);
        ctx.strokeStyle = warpSpeed > 5 ? '#00f3ff' : 'rgba(0, 100, 255, 0.4)';
        ctx.lineWidth = (1-this.z/width)*2; ctx.stroke();
    }
}
for(let i=0; i<300; i++) stars.push(new Star());

function animate() {
    ctx.fillStyle = `rgba(2, 4, 10, ${warpSpeed > 5 ? 0.1 : 0.4})`;
    ctx.fillRect(0,0,width,height);
    stars.forEach(s => { s.update(); s.draw(); });
    requestAnimationFrame(animate);
}
animate();