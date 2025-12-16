// --- CONFIGURATION ---
const API_URL = '/api'; // Development URL
const ROBOFLOW_API_KEY = "rf_4TMSMxQqQxegw0IkyQJkDBNaIhI2"; 
const ROBOFLOW_MODEL = "sign-language-dn6dl-9ckkw"; 
const ROBOFLOW_VERSION = 1;
const CONSISTENCY_THRESHOLD = 5; 

// --- STATE MANAGEMENT ---
let appState = {
    user: null,
    mode: 'type', // 'type' or 'train'
    isDetecting: false,
    model: null,
    stream: null,
    
    // Typing State
    typing: {
        text: "",
        lastClass: "",
        count: 0
    },

    // Training State
    training: {
        allLetters: "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split(''),
        currentLetter: 'A',
        repsCompleted: 0,
        repsTarget: 3,
        count: 0,
        waitingForRelease: false
    }
};

// --- AUTHENTICATION ---
async function authRequest(endpoint, data) {
    const res = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
    return res.json();
}

async function fetchUser() {
    const token = localStorage.getItem('token');
    if (!token) window.location.href = 'login.html';
    
    try {
        const res = await fetch(`${API_URL}/me`, { headers: { 'Authorization': token }});
        if (res.status !== 200) {
            localStorage.removeItem('token');
            window.location.href = 'login.html';
        }
        const data = await res.json();
        appState.user = data.user;
        updateUserDisplay();
        initTrainingState();
    } catch (e) {
        console.error("Auth check failed", e);
        logout();
    }
}

function updateUserDisplay() {
    if(document.getElementById('userDisplay') && appState.user) {
        document.getElementById('userDisplay').innerText = `Hello, ${appState.user.username}`;
    }
}

function logout() { 
    localStorage.removeItem('token'); 
    window.location.href = 'index.html'; 
}

// --- DOM ELEMENTS ---
const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const ctx = canvas?.getContext('2d');
const startBtn = document.getElementById('startBtn');
const cameraSelect = document.getElementById('cameraSelect');

// --- MODE SWITCHING ---
const modeTypeBtn = document.getElementById('modeTypeBtn');
const modeTrainBtn = document.getElementById('modeTrainBtn');
const typeUI = document.getElementById('typeUI');
const trainUI = document.getElementById('trainUI');

if (modeTypeBtn && modeTrainBtn) {
    modeTypeBtn.addEventListener('click', () => switchMode('type'));
    modeTrainBtn.addEventListener('click', () => switchMode('train'));
}

function switchMode(mode) {
    appState.mode = mode;
    if (mode === 'type') {
        modeTypeBtn.classList.add('active');
        modeTrainBtn.classList.remove('active');
        typeUI.style.display = 'block';
        trainUI.style.display = 'none';
    } else {
        modeTypeBtn.classList.remove('active');
        modeTrainBtn.classList.add('active');
        typeUI.style.display = 'none';
        trainUI.style.display = 'block';
        updateTrainingUI();
    }
}

// --- TRAINING LOGIC ---
function initTrainingState() {
    if (!appState.user) return;
    const mastered = appState.user.masteredLetters || [];
    const next = appState.training.allLetters.find(l => !mastered.includes(l));
    
    if (next) {
        appState.training.currentLetter = next;
    } else {
        appState.training.currentLetter = 'DONE';
    }
    appState.training.repsCompleted = 0;
    appState.training.waitingForRelease = false;
    updateTrainingUI();
}

function updateTrainingUI() {
    if (!document.getElementById('trainProgress')) return;

    if (appState.training.currentLetter === 'DONE') {
        document.getElementById('targetLetter').innerText = "🎉";
        document.getElementById('trainStatus').innerText = "All letters mastered!";
        document.getElementById('targetImage').style.display = 'none';
        document.getElementById('trainProgress').innerText = "Mastered: All";
        return;
    }

    const letter = appState.training.currentLetter;
    const masteredCount = appState.user.masteredLetters.length;
    
    document.getElementById('trainProgress').innerText = `${masteredCount}/${appState.training.allLetters.length} Mastered`;
    document.getElementById('targetLetter').innerText = letter;
    
    const img = document.getElementById('targetImage');
    img.src = `signs/${letter}.png`; 
    img.style.display = 'block';

    for(let i=1; i<=3; i++) {
        const dot = document.getElementById(`rep${i}`);
        if(dot) {
            if(i <= appState.training.repsCompleted) dot.classList.add('filled');
            else dot.classList.remove('filled');
        }
    }
}

async function saveProgress(letter) {
    const token = localStorage.getItem('token');
    try {
        await fetch(`${API_URL}/progress`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': token 
            },
            body: JSON.stringify({ letter })
        });
        
        if (!appState.user.masteredLetters.includes(letter)) {
            appState.user.masteredLetters.push(letter);
        }
        
        setTimeout(() => {
            initTrainingState();
        }, 1500); 
    } catch (e) {
        console.error("Save progress failed", e);
    }
}

// --- CHART MODAL LOGIC ---
const showChartBtn = document.getElementById('showChartBtn');
const closeChartBtn = document.getElementById('closeChartBtn');
const chartModal = document.getElementById('chartModal');
const chartGrid = document.getElementById('chartGrid');

if(showChartBtn && chartModal) {
    showChartBtn.addEventListener('click', () => {
        chartModal.style.display = 'flex';
        populateChart();
    });
}

if(closeChartBtn) {
    closeChartBtn.addEventListener('click', () => {
        chartModal.style.display = 'none';
    });
}

// Close on click outside
window.addEventListener('click', (e) => {
    if(e.target === chartModal) {
        chartModal.style.display = 'none';
    }
});

function populateChart() {
    if(chartGrid.children.length > 0) return; // Already populated

    const letters = appState.training.allLetters;
    letters.forEach(letter => {
        const div = document.createElement('div');
        div.className = 'chart-cell';
        
        const img = document.createElement('img');
        img.src = `signs/${letter}.png`;
        img.alt = letter;
        img.loading = "lazy";
        
        const span = document.createElement('span');
        span.innerText = letter;
        
        div.appendChild(img);
        div.appendChild(span);
        chartGrid.appendChild(div);
    });
}

// --- AI & DETECTION LOGIC ---

const loadModel = async () => {
    if (appState.model) return;
    const loadingOverlay = document.getElementById('loadingOverlay');
    try {
        if(loadingOverlay) loadingOverlay.style.display = 'flex';
        appState.model = await roboflow.auth({
            publishable_key: ROBOFLOW_API_KEY 
        }).load({
            model: ROBOFLOW_MODEL,
            version: ROBOFLOW_VERSION
        });
        if(loadingOverlay) loadingOverlay.style.display = 'none';
        console.log("Model loaded");
    } catch (e) {
        console.error("Model Error:", e);
        if(loadingOverlay) loadingOverlay.innerHTML = "<span style='color:red'>Error loading AI.</span>";
    }
};

const detectFrame = async () => {
    if (!appState.isDetecting || !appState.model) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
        try {
            const predictions = await appState.model.detect(video);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            
            let bestClass = null;
            let highestConf = 0;

            predictions.forEach(p => {
                // Styling the bounding box
                ctx.strokeStyle = "#00f2ff";
                ctx.lineWidth = 3;
                ctx.shadowBlur = 10;
                ctx.shadowColor = "#00f2ff";
                ctx.strokeRect(p.x - p.width/2, p.y - p.height/2, p.width, p.height);
                ctx.shadowBlur = 0; // reset

                ctx.fillStyle = "rgba(0, 242, 255, 0.8)";
                ctx.fillRect(p.x - p.width/2, p.y - p.height/2 - 25, p.width, 25);
                
                ctx.fillStyle = "#000";
                ctx.font = "bold 16px Inter";
                ctx.fillText(`${p.class} (${Math.round(p.confidence*100)}%)`, p.x - p.width/2 + 5, p.y - p.height/2 - 7);

                if(p.confidence > highestConf) {
                    highestConf = p.confidence;
                    bestClass = p.class;
                }
            });

            if (appState.mode === 'type') {
                handleTypingLogic(bestClass);
            } else {
                handleTrainingLogic(bestClass);
            }

        } catch (e) { 
            console.error("Detection Error", e); 
        }
    }
    requestAnimationFrame(detectFrame);
};

// Logic 1: Typing Mode
function handleTypingLogic(detectedClass) {
    const status = document.getElementById('statusIndicator');
    const typedSpan = document.getElementById('typedText');

    if (detectedClass && detectedClass === appState.typing.lastClass) {
        appState.typing.count++;
        const percent = Math.min((appState.typing.count / CONSISTENCY_THRESHOLD) * 100, 100);
        status.innerText = `Locking in ${detectedClass}... ${Math.floor(percent)}%`;
        status.style.color = "#00f2ff";

        if (appState.typing.count === CONSISTENCY_THRESHOLD) {
            appState.typing.text += detectedClass;
            typedSpan.innerText = appState.typing.text;
            status.innerText = `Typed: ${detectedClass}`;
            status.style.color = "#bd00ff";
        }
    } else {
        appState.typing.lastClass = detectedClass;
        appState.typing.count = 0;
        if(!detectedClass) {
            status.innerText = "Waiting for gesture...";
            status.style.color = "#a0a0b0";
        }
    }
}

// Logic 2: Training Mode
function handleTrainingLogic(detectedClass) {
    const target = appState.training.currentLetter;
    const status = document.getElementById('trainStatus');
    const feedback = document.getElementById('trainFeedback');

    if (target === 'DONE') return;

    if (appState.training.waitingForRelease) {
        if (detectedClass !== target) {
            appState.training.waitingForRelease = false;
            appState.training.count = 0;
            status.innerText = "Ready for next repetition...";
            status.style.color = "#fff";
        } else {
            status.innerText = "Release hand to continue";
            status.style.color = "#ff9d00";
        }
        return;
    }

    if (detectedClass === target) {
        appState.training.count++;
        status.innerText = `Holding ${target}...`;
        status.style.color = "#00f2ff";

        if (appState.training.count >= CONSISTENCY_THRESHOLD) {
            appState.training.repsCompleted++;
            appState.training.waitingForRelease = true;
            updateTrainingUI(); 

            if(feedback) {
                feedback.style.display = 'flex';
                setTimeout(() => { feedback.style.display = 'none'; }, 600);
            }

            if (appState.training.repsCompleted >= appState.training.repsTarget) {
                status.innerText = "Level Complete! Saving...";
                saveProgress(target); 
            }
        }
    } else {
        appState.training.count = 0;
        status.innerText = "Mimic the sign above...";
        status.style.color = "#a0a0b0";
    }
}

// --- CAMERA CONTROL ---

const startCamera = async (deviceId) => {
    if (appState.stream) {
        appState.stream.getTracks().forEach(t => t.stop());
    }
    
    try {
        const constraints = {
            video: { 
                deviceId: deviceId ? { exact: deviceId } : undefined, 
                width: 640, 
                height: 480 
            },
            audio: false
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        appState.stream = stream;
        video.srcObject = stream;
        
        video.onloadedmetadata = () => {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
        };

        await populateCameras();

    } catch (e) {
        console.error("Cam Error", e);
        alert("Camera access denied or unavailable.");
    }
};

const populateCameras = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;

    try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter(d => d.kind === 'videoinput');

        cameraSelect.innerHTML = '<option value="" disabled>Select Camera</option>';

        videoDevices.forEach((device, i) => {
            const opt = document.createElement('option');
            opt.value = device.deviceId;
            opt.text = device.label || `Camera ${i + 1}`;
            cameraSelect.appendChild(opt);
        });

        if(appState.stream) {
            const track = appState.stream.getVideoTracks()[0];
            const settings = track.getSettings();
            if (settings.deviceId) {
                cameraSelect.value = settings.deviceId;
            }
        }
    } catch (err) {
        console.error("Error populating cameras:", err);
    }
};

// Listen for device changes
if (navigator.mediaDevices) {
    navigator.mediaDevices.addEventListener('devicechange', populateCameras);
}

// --- EVENTS ---
if(startBtn) {
    startBtn.addEventListener('click', async () => {
        if (!appState.isDetecting) {
            await loadModel();
            const selectedId = cameraSelect.value || undefined;
            await startCamera(selectedId);
            
            appState.isDetecting = true;
            startBtn.innerText = "Stop Camera";
            startBtn.classList.replace('btn-primary', 'btn-outline');
            detectFrame();
        } else {
            appState.isDetecting = false;
            if(appState.stream) {
                appState.stream.getTracks().forEach(t => t.stop());
                video.srcObject = null;
                appState.stream = null;
            }
            startBtn.innerText = "Start Camera";
            startBtn.classList.replace('btn-outline', 'btn-primary');
            ctx.clearRect(0,0,canvas.width, canvas.height);
        }
    });
}

if(cameraSelect) {
    cameraSelect.addEventListener('change', (e) => {
        if(appState.isDetecting) startCamera(e.target.value);
    });
}

// Helper buttons (Typing)
const spaceBtn = document.getElementById('spaceBtn');
if(spaceBtn) spaceBtn.addEventListener('click', () => { appState.typing.text += " "; document.getElementById('typedText').innerText = appState.typing.text; });

const backspaceBtn = document.getElementById('backspaceBtn');
if(backspaceBtn) backspaceBtn.addEventListener('click', () => { appState.typing.text = appState.typing.text.slice(0, -1); document.getElementById('typedText').innerText = appState.typing.text; });

const clearBtn = document.getElementById('clearBtn');
if(clearBtn) clearBtn.addEventListener('click', () => { appState.typing.text = ""; document.getElementById('typedText').innerText = ""; });

// Login Page Handlers
const loginForm = document.getElementById('loginForm');
if(loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const res = await authRequest('/login', { 
            username: document.getElementById('username').value, 
            password: document.getElementById('password').value 
        });
        if(res.token) { localStorage.setItem('token', res.token); window.location.href = 'app.html'; }
        else document.getElementById('error').innerText = res.error;
    });
}

const signupForm = document.getElementById('signupForm');
if(signupForm) {
    signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const res = await authRequest('/signup', { 
            username: document.getElementById('username').value, 
            password: document.getElementById('password').value 
        });
        if(res.token) { localStorage.setItem('token', res.token); window.location.href = 'app.html'; }
        else document.getElementById('error').innerText = res.error;
    });
}

// Initialization
if(window.location.pathname.endsWith('app.html')) {
    fetchUser();
    populateCameras(); 
}