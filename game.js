// game.js - Core Game Engine for Awang: Rentak Pendekar (MVP)

// ================= GLOBAL CONFIGURATION & DATA =================
const canvas = document.querySelector('#gameCanvas');
const c = canvas.getContext('2d');

const CANVAS_WIDTH = 1024;
const CANVAS_HEIGHT = 576;
const FLOOR_HEIGHT = 80;
const gravityBase = 0.8;

// Character Statistics Configuration
const CHARACTER_PRESETS = {
    awang: {
        id: 'awang',
        name: 'Awang',
        color: '#aa00ff', // Glowing Purple
        maxHealth: 100,
        speed: 5.5,
        mass: 1.0,
        range: 96,
        damage: 10,
        width: 83,
        height: 232,
        description: 'Balanced Shoto. Good reach and fireballs.'
    },
    seri: {
        id: 'seri',
        name: 'Seri',
        color: '#00ff66', // Glowing Green
        maxHealth: 100,
        speed: 4.8,
        mass: 0.9,
        range: 192, // Extended weapon range
        damage: 8,
        width: 74,
        height: 246,
        description: 'Zoner. High range attacks using scarf/spear.'
    },
    bujang: {
        id: 'bujang',
        name: 'Bujang',
        color: '#ffea00', // Glowing Yellow
        maxHealth: 90, // Lower health
        speed: 7.2, // Very fast
        mass: 0.8,
        range: 80,
        damage: 11,
        width: 70,
        height: 195,
        description: 'Rushdown. Rapid movement and charge lunge.'
    },
    sangsaka: {
        id: 'sangsaka',
        name: 'Sang Saka',
        color: '#ff3333', // Glowing Red
        maxHealth: 130, // High health
        speed: 3.5, // Slow
        mass: 1.8, // Heavy
        range: 64,
        damage: 14,
        width: 122,
        height: 285,
        description: 'Grappler Boss. Unblockable command grabs, heavy mass.'
    }
};

// Aliases for compatibility
CHARACTER_PRESETS.nirnama = CHARACTER_PRESETS.awang;
CHARACTER_PRESETS.Awang = CHARACTER_PRESETS.awang;
CHARACTER_PRESETS.cendana = CHARACTER_PRESETS.seri;
CHARACTER_PRESETS.Seri = CHARACTER_PRESETS.seri;
CHARACTER_PRESETS.nadim = CHARACTER_PRESETS.bujang;
CHARACTER_PRESETS.Bujang = CHARACTER_PRESETS.bujang;
CHARACTER_PRESETS.syaitan = CHARACTER_PRESETS.sangsaka;
CHARACTER_PRESETS.saka = CHARACTER_PRESETS.sangsaka;
CHARACTER_PRESETS['Sang Saka'] = CHARACTER_PRESETS.sangsaka;

// Helper to normalize character key
function normalizeCharKey(k) {
    if (!k) return 'awang';
    const s = String(k).toLowerCase();
    if (s.includes('awang') || s.includes('nirnama')) return 'awang';
    if (s.includes('seri') || s.includes('cendana')) return 'seri';
    if (s.includes('bujang') || s.includes('nadim')) return 'bujang';
    return 'sangsaka';
}

// State Variables
let currentPlayerName = '';
let gameMode = 'sp'; // 'sp' = Solo vs CPU, 'vs' = Local Multiplayer
let p1Char = 'awang';
let p2Char = 'bujang';
let p1Wins = 0;
let p2Wins = 0;
let roundNumber = 1;
let roundTime = 99;
let timerId = null;
let gameActive = false;
let isPaused = false;
let roundOver = false;

// Entities and Lists
let player1 = null;
let player2 = null;
let projectiles = [];
let particles = [];

// Screen Shake and Hitstop
let shakeTimer = 0;
let shakeAmount = 0;
let hitstopFrames = 0;

// Floating Canvas Texts
let floatingTexts = [];

// Awang Sprite Sheet Assets
const AwangSpriteImg = new Image();
let spriteSheetLoaded = false;
let transparentCanvas = null;
let transparentCtx = null;
let spriteSheetWidth = 1024; // Default width
let spriteSheetHeight = 1024; // Default height
let AwangPreviewDataUrl = null;

AwangSpriteImg.onload = () => {
    spriteSheetWidth = AwangSpriteImg.naturalWidth || AwangSpriteImg.width || 2048;
    spriteSheetHeight = AwangSpriteImg.naturalHeight || AwangSpriteImg.height || 2048;

    transparentCanvas = document.createElement('canvas');
    transparentCanvas.width = spriteSheetWidth;
    transparentCanvas.height = spriteSheetHeight;
    transparentCtx = transparentCanvas.getContext('2d');
    transparentCtx.drawImage(AwangSpriteImg, 0, 0);
    
    try {
        const imgData = transparentCtx.getImageData(0, 0, spriteSheetWidth, spriteSheetHeight);
        const data = imgData.data;
        for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            // Remove cream or pure white backgrounds (chroma keying)
            if (r > 230 && g > 220 && b > 190) {
                data[i + 3] = 0; // Alpha = 0
            }
        }
        transparentCtx.putImageData(imgData, 0, 0);
        
        // Generate clean preview for character select screen (Idle pose)
        const cellW = spriteSheetWidth / 4;
        const cellH = spriteSheetHeight / 4;
        const scale = spriteSheetWidth / 1024;
        
        const psw = Math.round(224 * scale);
        const psh = Math.round(224 * scale);
        const psx = Math.round(0 * cellW + (16 * scale));
        const psy = Math.round(0 * cellH + (16 * scale));
        
        const previewCanvas = document.createElement('canvas');
        previewCanvas.width = psw;
        previewCanvas.height = psh;
        const previewCtx = previewCanvas.getContext('2d');
        previewCtx.drawImage(transparentCanvas, psx, psy, psw, psh, 0, 0, psw, psh);
        AwangPreviewDataUrl = previewCanvas.toDataURL();
        
        spriteSheetLoaded = true;
        
        // Update character select screen if it was already updated
        if (typeof updateCharacterSelectUI === 'function') {
            updateCharacterSelectUI();
        }
    } catch (err) {
        console.error("Gagal melakukan chroma keying pada sprite sheet:", err);
        spriteSheetLoaded = true;
        transparentCanvas = AwangSpriteImg; // Fallback
    }
};
AwangSpriteImg.src = 'AWANG_sprites.jpg';

// Seri Sprite Sheet Assets
const SeriSpriteImg = new Image();
let SeriSpriteSheetLoaded = false;
let SeriTransparentCanvas = null;
let SeriTransparentCtx = null;
let SeriSpriteSheetWidth = 1024; // Default width
let SeriSpriteSheetHeight = 1024; // Default height
let SeriPreviewDataUrl = null;

SeriSpriteImg.onload = () => {
    SeriSpriteSheetWidth = SeriSpriteImg.naturalWidth || SeriSpriteImg.width || 1024;
    SeriSpriteSheetHeight = SeriSpriteImg.naturalHeight || SeriSpriteImg.height || 1024;

    SeriTransparentCanvas = document.createElement('canvas');
    SeriTransparentCanvas.width = SeriSpriteSheetWidth;
    SeriTransparentCanvas.height = SeriSpriteSheetHeight;
    SeriTransparentCtx = SeriTransparentCanvas.getContext('2d');
    SeriTransparentCtx.drawImage(SeriSpriteImg, 0, 0);
    
    try {
        const imgData = SeriTransparentCtx.getImageData(0, 0, SeriSpriteSheetWidth, SeriSpriteSheetHeight);
        const data = imgData.data;
        for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            // Remove pure white or cream background (chroma keying)
            if (r > 230 && g > 220 && b > 190) {
                data[i + 3] = 0; // Alpha = 0
            }
        }
        SeriTransparentCtx.putImageData(imgData, 0, 0);
        
        // Generate clean preview for character select screen (Idle pose)
        // Seri's Idle pose is at row 3, col 0 in the 4x4 sheet.
        const cellW = SeriSpriteSheetWidth / 4;
        const cellH = SeriSpriteSheetHeight / 4;
        const scale = SeriSpriteSheetWidth / 1024;
        
        // Custom crop bounds for Seri to avoid cutting her off:
        // sx_offset = 16, sy_offset = 10, sw = 224, sh = 236
        const psw = Math.round(224 * scale);
        const psh = Math.round(236 * scale);
        const psx = Math.round(0 * cellW + (16 * scale));
        const psy = Math.round(3 * cellH + (10 * scale));
        
        const previewCanvas = document.createElement('canvas');
        previewCanvas.width = psw;
        previewCanvas.height = psh;
        const previewCtx = previewCanvas.getContext('2d');
        previewCtx.drawImage(SeriTransparentCanvas, psx, psy, psw, psh, 0, 0, psw, psh);
        SeriPreviewDataUrl = previewCanvas.toDataURL();
        
        SeriSpriteSheetLoaded = true;
        
        // Update character select screen if it was already updated
        if (typeof updateCharacterSelectUI === 'function') {
            updateCharacterSelectUI();
        }
    } catch (err) {
        console.error("Gagal melakukan chroma keying pada sprite sheet Seri:", err);
        SeriSpriteSheetLoaded = true;
        SeriTransparentCanvas = SeriSpriteImg; // Fallback
    }
};
SeriSpriteImg.src = 'seri_sprites.jpg';

// Bujang Sprite Sheet Assets
const BujangSpriteImg = new Image();
let BujangSpriteSheetLoaded = false;
let BujangTransparentCanvas = null;
let BujangTransparentCtx = null;
let BujangSpriteSheetWidth = 1024; // Default width
let BujangSpriteSheetHeight = 1024; // Default height
let BujangPreviewDataUrl = null;

BujangSpriteImg.onload = () => {
    BujangSpriteSheetWidth = BujangSpriteImg.naturalWidth || BujangSpriteImg.width || 1024;
    BujangSpriteSheetHeight = BujangSpriteImg.naturalHeight || BujangSpriteImg.height || 1024;

    BujangTransparentCanvas = document.createElement('canvas');
    BujangTransparentCanvas.width = BujangSpriteSheetWidth;
    BujangTransparentCanvas.height = BujangSpriteSheetHeight;
    BujangTransparentCtx = BujangTransparentCanvas.getContext('2d');
    BujangTransparentCtx.drawImage(BujangSpriteImg, 0, 0);
    
    try {
        const imgData = BujangTransparentCtx.getImageData(0, 0, BujangSpriteSheetWidth, BujangSpriteSheetHeight);
        const data = imgData.data;
        for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            // Remove pure white or cream background (chroma keying)
            if (r > 230 && g > 220 && b > 190) {
                data[i + 3] = 0; // Alpha = 0
            }
        }
        BujangTransparentCtx.putImageData(imgData, 0, 0);
        
        // Generate clean preview for character select screen (Idle pose)
        // Bujang's Idle pose is at row 3, col 0 in the 4x4 sheet.
        const cellW = BujangSpriteSheetWidth / 4;
        const cellH = BujangSpriteSheetHeight / 4;
        const scale = BujangSpriteSheetWidth / 1024;
        
        // Custom crop bounds for Bujang to avoid cutting him off:
        // sx_offset = 16, sy_offset = 16, sw = 224, sh = 224
        const psw = Math.round(224 * scale);
        const psh = Math.round(224 * scale);
        const psx = Math.round(0 * cellW + (16 * scale));
        const psy = Math.round(3 * cellH + (16 * scale));
        
        const previewCanvas = document.createElement('canvas');
        previewCanvas.width = psw;
        previewCanvas.height = psh;
        const previewCtx = previewCanvas.getContext('2d');
        previewCtx.drawImage(BujangTransparentCanvas, psx, psy, psw, psh, 0, 0, psw, psh);
        BujangPreviewDataUrl = previewCanvas.toDataURL();
        
        BujangSpriteSheetLoaded = true;
        
        // Update character select screen if it was already updated
        if (typeof updateCharacterSelectUI === 'function') {
            updateCharacterSelectUI();
        }
    } catch (err) {
        console.error("Gagal melakukan chroma keying pada sprite sheet Bujang:", err);
        BujangSpriteSheetLoaded = true;
        BujangTransparentCanvas = BujangSpriteImg; // Fallback
    }
};
BujangSpriteImg.src = 'BUJANG_sprites.jpg';

// Sang Saka Sprite Sheet Assets
const syaitanSpriteImg = new Image();
let syaitanSpriteSheetLoaded = false;
let syaitanTransparentCanvas = null;
let syaitanTransparentCtx = null;
let syaitanSpriteSheetWidth = 1024; // Default width
let syaitanSpriteSheetHeight = 1024; // Default height
let syaitanPreviewDataUrl = null;

syaitanSpriteImg.onload = () => {
    syaitanSpriteSheetWidth = syaitanSpriteImg.naturalWidth || syaitanSpriteImg.width || 1024;
    syaitanSpriteSheetHeight = syaitanSpriteImg.naturalHeight || syaitanSpriteImg.height || 1024;

    syaitanTransparentCanvas = document.createElement('canvas');
    syaitanTransparentCanvas.width = syaitanSpriteSheetWidth;
    syaitanTransparentCanvas.height = syaitanSpriteSheetHeight;
    syaitanTransparentCtx = syaitanTransparentCanvas.getContext('2d');
    syaitanTransparentCtx.drawImage(syaitanSpriteImg, 0, 0);
    
    try {
        const imgData = syaitanTransparentCtx.getImageData(0, 0, syaitanSpriteSheetWidth, syaitanSpriteSheetHeight);
        const data = imgData.data;
        for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            // Remove pure white or cream background (chroma keying)
            if (r > 230 && g > 220 && b > 190) {
                data[i + 3] = 0; // Alpha = 0
            }
        }
        syaitanTransparentCtx.putImageData(imgData, 0, 0);
        
        // Generate clean preview for character select screen (Idle pose)
        // Syaitan's Idle pose is at row 3, col 0 in the 4x4 sheet.
        const cellW = syaitanSpriteSheetWidth / 4;
        const cellH = syaitanSpriteSheetHeight / 4;
        const scale = syaitanSpriteSheetWidth / 1024;
        
        // Custom crop bounds for Sang Saka to capture wings and horns:
        // sx_offset = 12, sy_offset = 12, sw = 232, sh = 232
        const psw = Math.round(232 * scale);
        const psh = Math.round(232 * scale);
        const psx = Math.round(0 * cellW + (12 * scale));
        const psy = Math.round(3 * cellH + (12 * scale));
        
        const previewCanvas = document.createElement('canvas');
        previewCanvas.width = psw;
        previewCanvas.height = psh;
        const previewCtx = previewCanvas.getContext('2d');
        previewCtx.drawImage(syaitanTransparentCanvas, psx, psy, psw, psh, 0, 0, psw, psh);
        syaitanPreviewDataUrl = previewCanvas.toDataURL();
        
        syaitanSpriteSheetLoaded = true;
        
        // Update character select screen if it was already updated
        if (typeof updateCharacterSelectUI === 'function') {
            updateCharacterSelectUI();
        }
    } catch (err) {
        console.error("Gagal melakukan chroma keying pada sprite sheet Sang Saka:", err);
        syaitanSpriteSheetLoaded = true;
        syaitanTransparentCanvas = syaitanSpriteImg; // Fallback
    }
};
syaitanSpriteImg.src = 'SANG SAKA_sprites.jpg';

// Stage Background Assets
const stageBgImg = new Image();
let stageBgLoaded = false;

// Current procedural stage identifier
let currentStageId = 'pelabuhan'; // default

// Maps character key to a Malacca stage
const CHAR_TO_STAGE = {
    awang: 'pelabuhan',    // Awang → Pelabuhan Melaka 1511
    seri: 'hutan',        // Seri  → Hutan Nusantara
    bujang: 'istana',     // Bujang → Istana Sultan
    sangsaka: 'masjid',   // Sang Saka → Masjid Agung
    nirnama: 'pelabuhan',
    cendana: 'hutan',
    nadim: 'istana',
    syaitan: 'masjid'
};

function loadStageBackground(charKey) {
    const norm = normalizeCharKey(charKey);
    currentStageId = CHAR_TO_STAGE[norm] || 'pelabuhan';
    
    stageBgLoaded = false;
    stageBgImg.onload = () => {
        stageBgLoaded = true;
    };
    stageBgImg.onerror = () => {
        stageBgLoaded = false;
    };
    
    // Choose actual filename on disk
    let bgFile = 'malacca_pahlawan.jpg';
    if (norm === 'seri') bgFile = 'seri.png';
    else if (norm === 'bujang') bgFile = 'BUJANG.png';
    else if (norm === 'sangsaka') bgFile = 'SANG SAKA.png';
    else if (norm === 'awang') bgFile = 'malacca_pahlawan.jpg';
    stageBgImg.src = `background/${bgFile}`;
}

// ================= MALACCA 1511 PROCEDURAL BACKGROUNDS =================

function drawBgPelabuhan(t) {
    // Pelabuhan Melaka 1511 â€” Harbour, sea, Portuguese warships, palms
    const W = CANVAS_WIDTH, H = CANVAS_HEIGHT;

    // Sky gradient â€” dusk orange-amber
    const sky = c.createLinearGradient(0, 0, 0, H * 0.62);
    sky.addColorStop(0,   '#1a0a2e');
    sky.addColorStop(0.3, '#5c1a00');
    sky.addColorStop(0.65,'#c25000');
    sky.addColorStop(1,   '#e88030');
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);

    // Moon / large sun setting on horizon
    c.save();
    c.shadowBlur = 60;
    c.shadowColor = '#ff9900';
    c.fillStyle = '#ffcc44';
    c.beginPath();
    c.arc(W * 0.78, H * 0.30, 42, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Stars
    c.save();
    const starSeed = [0.05,0.12,0.22,0.35,0.45,0.6,0.7,0.8,0.9,0.15,0.55,0.03,0.88];
    const starY    = [0.04,0.08,0.03,0.06,0.02,0.07,0.05,0.09,0.04,0.12,0.01,0.10,0.06];
    c.fillStyle = '#ffffffcc';
    starSeed.forEach((sx, i) => {
        const pulse = 0.5 + 0.5 * Math.sin(t * 0.002 + i * 1.3);
        c.globalAlpha = 0.4 + 0.5 * pulse;
        c.beginPath();
        c.arc(sx * W, starY[i] * H, 1.5, 0, Math.PI * 2);
        c.fill();
    });
    c.globalAlpha = 1;
    c.restore();

    // Sea â€” shimmering dark teal
    const sea = c.createLinearGradient(0, H * 0.60, 0, H);
    sea.addColorStop(0, '#0d3d5c');
    sea.addColorStop(1, '#061525');
    c.fillStyle = sea;
    c.fillRect(0, H * 0.60, W, H * 0.40);

    // Sea wave shimmer
    c.save();
    c.strokeStyle = 'rgba(100,200,255,0.18)';
    c.lineWidth = 1.5;
    for (let wi = 0; wi < 6; wi++) {
        const wy = H * (0.63 + wi * 0.038);
        const phase = t * 0.0015 + wi * 0.8;
        c.beginPath();
        for (let wx = 0; wx < W; wx += 4) {
            const wy2 = wy + Math.sin(wx * 0.03 + phase) * 4;
            if (wx === 0) c.moveTo(wx, wy2); else c.lineTo(wx, wy2);
        }
        c.stroke();
    }
    c.restore();

    // Horizon glow
    c.save();
    const hGlow = c.createLinearGradient(0, H*0.57, 0, H*0.65);
    hGlow.addColorStop(0, 'rgba(255,140,30,0.35)');
    hGlow.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = hGlow;
    c.fillRect(0, H*0.57, W, H*0.10);
    c.restore();

    // Portuguese warship silhouette (far)
    c.save();
    c.fillStyle = '#0a1520';
    // Hull
    c.beginPath();
    c.moveTo(W*0.55, H*0.58);
    c.lineTo(W*0.52, H*0.62);
    c.lineTo(W*0.68, H*0.62);
    c.lineTo(W*0.65, H*0.58);
    c.closePath();
    c.fill();
    // Mast 1
    c.fillRect(W*0.572, H*0.42, 3, H*0.18);
    // Mast 2
    c.fillRect(W*0.622, H*0.44, 3, H*0.16);
    // Cross sail
    c.fillStyle = '#1c2a36';
    c.fillRect(W*0.547, H*0.465, W*0.055, H*0.07);
    c.fillRect(W*0.597, H*0.48, W*0.05, H*0.065);
    c.restore();

    // Coconut palm LEFT
    _drawPalm(c, W*0.08, H*0.62, H*0.32, -0.2, t);
    // Coconut palm RIGHT (taller)
    _drawPalm(c, W*0.92, H*0.60, H*0.36, 0.15, t);

    // Dock planks (foreground)
    c.save();
    c.fillStyle = '#2d1a08';
    c.fillRect(0, H*0.82, W, H*0.18);
    c.strokeStyle = '#3d2510';
    c.lineWidth = 2;
    for (let dx = 0; dx < W; dx += 60) {
        c.beginPath();
        c.moveTo(dx, H*0.82);
        c.lineTo(dx, H);
        c.stroke();
    }
    // Horizontal plank lines
    c.beginPath();
    c.moveTo(0, H*0.87); c.lineTo(W, H*0.87); c.stroke();
    c.beginPath();
    c.moveTo(0, H*0.93); c.lineTo(W, H*0.93); c.stroke();
    c.restore();

    // Dock rope pillars
    c.save();
    c.fillStyle = '#1a0e04';
    [W*0.12, W*0.35, W*0.65, W*0.88].forEach(px => {
        c.fillRect(px - 6, H*0.77, 12, H*0.13);
        // Rope coil
        c.strokeStyle = '#6b4c1e';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(px, H*0.86, 10, 0, Math.PI * 2);
        c.stroke();
    });
    c.restore();

    // Smoke pillars from cannon fire (distant)
    c.save();
    for (let si = 0; si < 3; si++) {
        const sx = W * (0.52 + si * 0.07);
        const sy = H * 0.52;
        const smoke = c.createRadialGradient(sx, sy, 2, sx, sy + Math.sin(t*0.001 + si)*5, 20 + si*8);
        smoke.addColorStop(0, 'rgba(180,160,130,0.22)');
        smoke.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = smoke;
        c.beginPath();
        c.ellipse(sx, sy, 15 + si*5, 30 + si*10, 0, 0, Math.PI*2);
        c.fill();
    }
    c.restore();
}

function drawBgIstana(t) {
    // Istana Sultan â€” Royal Palace Courtyard, golden lanterns, traditional pillars
    const W = CANVAS_WIDTH, H = CANVAS_HEIGHT;

    // Sky â€” deep indigo night
    const sky = c.createLinearGradient(0, 0, 0, H * 0.55);
    sky.addColorStop(0,   '#060c1f');
    sky.addColorStop(0.5, '#0d1a3a');
    sky.addColorStop(1,   '#1a2a18');
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);

    // Moon
    c.save();
    c.shadowBlur = 40; c.shadowColor = '#fffacc';
    c.fillStyle = '#fffde0';
    c.beginPath();
    c.arc(W * 0.15, H * 0.12, 28, 0, Math.PI * 2);
    c.fill();
    // Crescent shadow
    c.fillStyle = '#0d1a3a';
    c.beginPath();
    c.arc(W * 0.18, H * 0.12, 26, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Stars
    c.save();
    const sx2 = [0.3,0.5,0.6,0.7,0.8,0.85,0.4,0.25,0.65,0.9,0.2,0.95,0.45];
    const sy2 = [0.05,0.02,0.08,0.04,0.07,0.02,0.11,0.09,0.01,0.06,0.15,0.10,0.13];
    sx2.forEach((x, i) => {
        const p = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.0018 + i * 2.1));
        c.globalAlpha = p;
        c.fillStyle = '#ffffffdd';
        c.beginPath(); c.arc(x*W, sy2[i]*H, 1.5, 0, Math.PI*2); c.fill();
    });
    c.globalAlpha = 1;
    c.restore();

    // Palace background silhouette
    c.save();
    c.fillStyle = '#0e1e14';
    // Central palace body
    c.beginPath();
    c.moveTo(W*0.2, H*0.55);
    c.lineTo(W*0.2, H*0.28);
    c.lineTo(W*0.35, H*0.16);
    c.lineTo(W*0.5, H*0.10);
    c.lineTo(W*0.65, H*0.16);
    c.lineTo(W*0.8, H*0.28);
    c.lineTo(W*0.8, H*0.55);
    c.closePath();
    c.fill();
    // Tiered roof layers (traditional bumbung perabung lima)
    c.fillStyle = '#0b1910';
    // Tier 1
    c.beginPath();
    c.moveTo(W*0.3, H*0.38);
    c.lineTo(W*0.5, H*0.25);
    c.lineTo(W*0.7, H*0.38);
    c.lineTo(W*0.68, H*0.42);
    c.lineTo(W*0.32, H*0.42);
    c.closePath();
    c.fill();
    // Tier 2
    c.beginPath();
    c.moveTo(W*0.37, H*0.28);
    c.lineTo(W*0.5, H*0.20);
    c.lineTo(W*0.63, H*0.28);
    c.lineTo(W*0.61, H*0.31);
    c.lineTo(W*0.39, H*0.31);
    c.closePath();
    c.fill();
    // Finial top
    c.fillStyle = '#c8a000';
    c.shadowBlur = 15; c.shadowColor = '#ffcc00';
    c.beginPath();
    c.moveTo(W*0.5, H*0.10);
    c.lineTo(W*0.504, H*0.20);
    c.lineTo(W*0.496, H*0.20);
    c.closePath();
    c.fill();
    c.restore();

    // Columns / pillars (foreground)
    const colColors = ['#5c3d00', '#6b4800', '#7a5200'];
    const colX = [W*0.10, W*0.28, W*0.72, W*0.90];
    c.save();
    colX.forEach((cx2, i) => {
        // Column shaft
        c.fillStyle = colColors[i % colColors.length];
        c.fillRect(cx2 - 14, H*0.35, 28, H*0.50);
        // Column capital (top decoration)
        c.fillStyle = '#d4a017';
        c.shadowBlur = 8; c.shadowColor = '#d4a017';
        c.fillRect(cx2 - 20, H*0.34, 40, 10);
        // Batik carved lines on column
        c.strokeStyle = '#8b6120';
        c.lineWidth = 1;
        for (let li = 0; li < 5; li++) {
            c.beginPath();
            c.moveTo(cx2 - 14, H*0.38 + li * H*0.08);
            c.lineTo(cx2 + 14, H*0.38 + li * H*0.08);
            c.stroke();
        }
    });
    c.restore();

    // Hanging golden lanterns
    const lanternX = [W*0.25, W*0.5, W*0.75];
    const lanternY = H * 0.33;
    lanternX.forEach((lx, i) => {
        const flicker = 0.7 + 0.3 * Math.sin(t * 0.003 + i * 1.7);
        c.save();
        // String
        c.strokeStyle = '#6b4c1e';
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(lx, lanternY - 28);
        c.lineTo(lx, lanternY);
        c.stroke();
        // Lantern glow
        c.shadowBlur = 30 * flicker; c.shadowColor = '#ff8800';
        // Lantern body
        c.fillStyle = `rgba(220, 80, 0, ${0.85 * flicker})`;
        c.beginPath();
        c.ellipse(lx, lanternY + 14, 12, 18, 0, 0, Math.PI*2);
        c.fill();
        c.fillStyle = `rgba(255, 200, 50, ${0.9 * flicker})`;
        c.beginPath();
        c.ellipse(lx, lanternY + 14, 7, 13, 0, 0, Math.PI*2);
        c.fill();
        // Fringe tassel
        c.strokeStyle = `rgba(200,80,0,${0.6 * flicker})`;
        c.lineWidth = 1.5;
        for (let ti = -2; ti <= 2; ti++) {
            c.beginPath();
            c.moveTo(lx + ti * 4, lanternY + 30);
            c.lineTo(lx + ti * 4 + (Math.random()-0.5)*2, lanternY + 40);
            c.stroke();
        }
        c.restore();
    });

    // Courtyard ground â€” stone tiles
    c.save();
    c.fillStyle = '#1a2a10';
    c.fillRect(0, H*0.82, W, H*0.18);
    c.strokeStyle = '#223318';
    c.lineWidth = 1.5;
    for (let tx = 0; tx < W; tx += 80) {
        c.beginPath(); c.moveTo(tx, H*0.82); c.lineTo(tx, H); c.stroke();
    }
    for (let ty = H*0.83; ty < H; ty += 40) {
        c.beginPath(); c.moveTo(0, ty); c.lineTo(W, ty); c.stroke();
    }
    c.restore();
}

function drawBgHutan(t) {
    // Hutan Nusantara â€” dense tropical jungle, bamboo, fireflies
    const W = CANVAS_WIDTH, H = CANVAS_HEIGHT;

    // Sky â€” pre-dawn blue-green mist
    const sky = c.createLinearGradient(0, 0, 0, H * 0.50);
    sky.addColorStop(0,   '#030d08');
    sky.addColorStop(0.4, '#061a0d');
    sky.addColorStop(1,   '#0a2410');
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);

    // Background fog/mist layers
    for (let mi = 0; mi < 4; mi++) {
        const fogY = H * (0.30 + mi * 0.08);
        const fog = c.createLinearGradient(0, fogY, 0, fogY + H*0.10);
        fog.addColorStop(0, `rgba(150,210,170,${0.06 + mi*0.02})`);
        fog.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = fog;
        const fogShift = Math.sin(t * 0.0005 + mi) * 20;
        c.fillRect(fogShift, fogY, W, H*0.12);
    }

    // Far jungle tree silhouettes
    c.save();
    c.fillStyle = '#061208';
    for (let ti = 0; ti < 12; ti++) {
        const tx = (ti / 12) * W + Math.sin(ti) * 30;
        const th = H * (0.25 + (ti % 3) * 0.07);
        const tw = 55 + (ti % 4) * 20;
        // Tree crown
        c.beginPath();
        c.ellipse(tx, H*0.45 - th*0.4, tw*0.5, th*0.55, 0, 0, Math.PI*2);
        c.fill();
        // Trunk
        c.fillRect(tx - 6, H*0.45 - th*0.1, 12, H*0.18);
    }
    c.restore();

    // Bamboo stalks (left & right)
    c.save();
    const bambooPositions = [
        {x: W*0.03, count: 5, side: 'l'}, {x: W*0.06, count: 4, side: 'l'},
        {x: W*0.94, count: 5, side: 'r'}, {x: W*0.97, count: 4, side: 'r'}
    ];
    bambooPositions.forEach(bp => {
        for (let bi = 0; bi < bp.count; bi++) {
            const bx = bp.x + bi * (bp.side === 'l' ? 22 : -22);
            const sway = Math.sin(t * 0.001 + bi * 0.7) * 4;
            // Stalk
            c.strokeStyle = `hsl(${100 + bi*5}, 50%, ${25 + bi*3}%)`;
            c.lineWidth = 8 - bi;
            c.beginPath();
            c.moveTo(bx, H);
            c.quadraticCurveTo(bx + sway * 2, H*0.5, bx + sway, H*0.10);
            c.stroke();
            // Nodes
            c.strokeStyle = '#1a3a10';
            c.lineWidth = 9 - bi;
            for (let ni = 1; ni < 6; ni++) {
                const ny = H - (H * 0.15 * ni);
                c.beginPath();
                c.moveTo(bx - 5, ny);
                c.lineTo(bx + 5, ny);
                c.stroke();
            }
            // Leaves
            c.strokeStyle = '#2d6020';
            c.lineWidth = 2;
            for (let li2 = 1; li2 <= 3; li2++) {
                const ly = H * (0.3 + li2 * 0.18);
                const dir2 = (li2 % 2 === 0) ? 1 : -1;
                c.beginPath();
                c.moveTo(bx + sway, ly);
                c.quadraticCurveTo(bx + dir2 * 55, ly - 20, bx + dir2 * 70, ly - 5);
                c.stroke();
            }
        }
    });
    c.restore();

    // Fireflies â€” glowing dots that drift
    c.save();
    const ffPositions = [
        {x: 0.22, y: 0.40, speed: 1.1}, {x: 0.45, y: 0.35, speed: 0.8},
        {x: 0.58, y: 0.42, speed: 1.3}, {x: 0.32, y: 0.50, speed: 0.9},
        {x: 0.68, y: 0.38, speed: 1.2}, {x: 0.78, y: 0.45, speed: 0.7},
        {x: 0.15, y: 0.55, speed: 1.4}, {x: 0.88, y: 0.48, speed: 1.0}
    ];
    ffPositions.forEach((ff, i) => {
        const drift = Math.sin(t * 0.001 * ff.speed + i * 2.3) * 30;
        const driftY = Math.cos(t * 0.0008 * ff.speed + i * 1.1) * 15;
        const alpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.002 * ff.speed + i));
        c.save();
        c.globalAlpha = alpha;
        c.shadowBlur = 18; c.shadowColor = '#aaff00';
        c.fillStyle = '#ccff44';
        c.beginPath();
        c.arc(ff.x * W + drift, ff.y * H + driftY, 2.5, 0, Math.PI*2);
        c.fill();
        c.restore();
    });
    c.restore();

    // Jungle floor
    c.save();
    const floor = c.createLinearGradient(0, H*0.80, 0, H);
    floor.addColorStop(0, '#0a1a08');
    floor.addColorStop(1, '#060e04');
    c.fillStyle = floor;
    c.fillRect(0, H*0.80, W, H*0.20);
    // Roots / ground debris
    c.strokeStyle = '#1a3010';
    c.lineWidth = 2;
    for (let ri = 0; ri < 8; ri++) {
        const rx = (ri / 8) * W + 30;
        c.beginPath();
        c.moveTo(rx, H*0.80);
        c.bezierCurveTo(rx - 20, H*0.86, rx + 20, H*0.88, rx + (ri%2===0?35:-35), H);
        c.stroke();
    }
    c.restore();
}

function drawBgMasjid(t) {
    // Masjid Agung â€” grand mosque at dusk, crescent moon, candles
    const W = CANVAS_WIDTH, H = CANVAS_HEIGHT;

    // Sky â€” deep amber-purple twilight
    const sky = c.createLinearGradient(0, 0, 0, H * 0.65);
    sky.addColorStop(0,   '#0d0820');
    sky.addColorStop(0.3, '#2d0a35');
    sky.addColorStop(0.65,'#7a2a00');
    sky.addColorStop(1,   '#c05010');
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);

    // Crescent moon
    c.save();
    c.shadowBlur = 30; c.shadowColor = '#fffacc';
    c.fillStyle = '#fffde8';
    c.beginPath();
    c.arc(W*0.82, H*0.12, 32, 0, Math.PI*2);
    c.fill();
    c.fillStyle = '#2d0a35';
    c.beginPath();
    c.arc(W*0.836, H*0.12, 28, 0, Math.PI*2);
    c.fill();
    // Star beside crescent
    c.fillStyle = '#fffde8';
    c.shadowBlur = 12; c.shadowColor = '#fffacc';
    c.beginPath();
    c.arc(W*0.86, H*0.08, 3.5, 0, Math.PI*2);
    c.fill();
    c.restore();

    // Stars
    c.save();
    const msx = [0.1,0.2,0.3,0.4,0.5,0.6,0.7,0.15,0.55,0.75,0.25,0.65,0.45];
    const msy = [0.04,0.08,0.03,0.06,0.02,0.05,0.08,0.11,0.01,0.07,0.14,0.10,0.13];
    msx.forEach((x, i) => {
        const p = 0.3 + 0.7 * Math.abs(Math.sin(t*0.0015 + i*1.9));
        c.globalAlpha = p;
        c.fillStyle = '#ffffff';
        c.beginPath(); c.arc(x*W, msy[i]*H, 1.5, 0, Math.PI*2); c.fill();
    });
    c.globalAlpha = 1;
    c.restore();

    // Mosque silhouette â€” main dome
    c.save();
    c.fillStyle = '#0a0610';
    // Main body
    c.fillRect(W*0.25, H*0.35, W*0.50, H*0.35);
    // Main dome
    c.beginPath();
    c.arc(W*0.50, H*0.35, W*0.13, Math.PI, 0, false);
    c.fill();
    // Side domes
    c.beginPath();
    c.arc(W*0.32, H*0.42, W*0.07, Math.PI, 0, false);
    c.fill();
    c.beginPath();
    c.arc(W*0.68, H*0.42, W*0.07, Math.PI, 0, false);
    c.fill();
    // Central minaret tall
    c.fillRect(W*0.485, H*0.10, 30, H*0.28);
    // Minaret top finial
    c.fillStyle = '#c8a000';
    c.shadowBlur = 20; c.shadowColor = '#ffcc00';
    c.beginPath();
    c.moveTo(W*0.5, H*0.07);
    c.lineTo(W*0.505, H*0.11);
    c.lineTo(W*0.495, H*0.11);
    c.closePath();
    c.fill();
    // Side minarets
    c.fillStyle = '#0a0610';
    c.shadowBlur = 0;
    c.fillRect(W*0.24, H*0.22, 16, H*0.20);
    c.fillRect(W*0.74, H*0.22, 16, H*0.20);
    // Side finials
    c.fillStyle = '#c8a000';
    c.shadowBlur = 10; c.shadowColor = '#ffcc00';
    c.beginPath(); c.moveTo(W*0.248, H*0.19); c.lineTo(W*0.252, H*0.23); c.lineTo(W*0.244, H*0.23); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(W*0.748, H*0.19); c.lineTo(W*0.752, H*0.23); c.lineTo(W*0.744, H*0.23); c.closePath(); c.fill();
    // Arched windows glow
    c.shadowBlur = 0;
    const winX = [W*0.32, W*0.42, W*0.58, W*0.68];
    winX.forEach(wx => {
        const flickerW = 0.6 + 0.4 * Math.sin(t*0.002 + wx);
        c.fillStyle = `rgba(255, 160, 0, ${0.4 * flickerW})`;
        c.beginPath();
        c.arc(wx, H*0.51, 12, Math.PI, 0, false);
        c.fillRect(wx - 12, H*0.51, 24, H*0.08);
        c.fill();
    });
    c.restore();

    // Canal / water reflection at base of mosque
    const canal = c.createLinearGradient(0, H*0.70, 0, H*0.82);
    canal.addColorStop(0, '#1a0820');
    canal.addColorStop(1, '#0a0510');
    c.fillStyle = canal;
    c.fillRect(0, H*0.70, W, H*0.12);
    // Reflection shimmer
    c.save();
    c.strokeStyle = 'rgba(200,100,255,0.12)';
    c.lineWidth = 1.5;
    for (let ri2 = 0; ri2 < 4; ri2++) {
        const ry2 = H * (0.72 + ri2*0.025);
        c.beginPath();
        for (let rx2 = 0; rx2 < W; rx2 += 4) {
            const ry3 = ry2 + Math.sin(rx2 * 0.04 + t * 0.0012) * 2.5;
            if (rx2 === 0) c.moveTo(rx2, ry3); else c.lineTo(rx2, ry3);
        }
        c.stroke();
    }
    c.restore();

    // Candle lanterns on ground (foreground)
    c.save();
    const candleX = [W*0.08, W*0.20, W*0.80, W*0.92];
    candleX.forEach((cx2, i) => {
        const flicker2 = 0.7 + 0.3 * Math.sin(t * 0.004 + i * 2.3);
        // Candle stick
        c.fillStyle = '#4a3800';
        c.fillRect(cx2 - 3, H*0.80, 6, H*0.06);
        // Flame glow
        c.shadowBlur = 20 * flicker2; c.shadowColor = '#ff8800';
        c.fillStyle = `rgba(255, 180, 0, ${0.9 * flicker2})`;
        c.beginPath();
        c.ellipse(cx2, H*0.79, 5, 9, 0, 0, Math.PI*2);
        c.fill();
        c.fillStyle = `rgba(255, 250, 200, ${0.95 * flicker2})`;
        c.beginPath();
        c.ellipse(cx2, H*0.80, 2.5, 5, 0, 0, Math.PI*2);
        c.fill();
    });
    c.restore();

    // Mosque stone floor
    c.save();
    c.fillStyle = '#18100a';
    c.fillRect(0, H*0.82, W, H*0.18);
    c.strokeStyle = '#241808';
    c.lineWidth = 1.5;
    for (let tx2 = 0; tx2 < W; tx2 += 70) {
        c.beginPath(); c.moveTo(tx2, H*0.82); c.lineTo(tx2, H); c.stroke();
    }
    c.beginPath(); c.moveTo(0, H*0.90); c.lineTo(W, H*0.90); c.stroke();
    c.restore();
}

// Helper: draw a coconut palm
function _drawPalm(ctx, baseX, baseY, height, lean, t) {
    ctx.save();
    // Trunk
    ctx.strokeStyle = '#3d2200';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    const tipX = baseX + lean * height * 0.4;
    const tipY = baseY - height;
    ctx.quadraticCurveTo(baseX + lean * height * 0.2, baseY - height * 0.5, tipX, tipY);
    ctx.stroke();
    // Fronds
    ctx.strokeStyle = '#1a4a08';
    ctx.lineWidth = 3;
    const sway = Math.sin(t * 0.0012) * 10;
    for (let fi = 0; fi < 7; fi++) {
        const angle = (fi / 7) * Math.PI * 2;
        const fLen = 70 + Math.abs(Math.sin(fi)) * 30;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        const fx = tipX + Math.cos(angle + sway*0.02) * fLen;
        const fy = tipY + Math.sin(angle + sway*0.02) * fLen * 0.5 + 20;
        ctx.quadraticCurveTo(tipX + Math.cos(angle)*fLen*0.5, tipY + Math.sin(angle)*fLen*0.3, fx, fy);
        ctx.stroke();
    }
    // Coconuts
    ctx.fillStyle = '#5c3a00';
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(tipX + 6, tipY + 8, 7, 0, Math.PI*2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(tipX - 5, tipY + 12, 6, 0, Math.PI*2);
    ctx.fill();
    ctx.restore();
}


// Input Trackers
const keysPressed = {};

// Input history buffers for combos (max 8 keys, clear older than 1.5 seconds)
const p1InputHistory = [];
const p2InputHistory = [];
const INPUT_TIMEOUT = 1000; // ms to discard old combo inputs

// ================= UTILITIES & DOM CONTROLS =================

// Initialize database data on window load
window.addEventListener('DOMContentLoaded', () => {
    // Check if player name is saved in localStorage
    const savedName = localStorage.getItem('Awang_player_name');
    if (savedName) {
        currentPlayerName = savedName;
        document.getElementById('displayPlayerName').innerText = currentPlayerName;
        showScreen('mainMenuScreen');
        loadLeaderboardData();
    } else {
        showScreen('loginScreen');
    }
});

// Background Switcher Logic
let currentMalaccaBgMode = 'citadel'; // 'citadel' (Bandar Melaka 3D) or 'epic' (Lukisan Epik)

function toggleMalaccaBg() {
    const btnText = document.getElementById('bgToggleText');
    if (currentMalaccaBgMode === 'citadel') {
        currentMalaccaBgMode = 'epic';
        document.body.style.setProperty('background-image', "linear-gradient(to bottom, rgba(5, 7, 12, 0.25) 0%, rgba(5, 7, 12, 0.55) 100%), url('background/malacca_pahlawan.jpg')", 'important');
        if (btnText) btnText.innerText = 'Latar: Lukisan Epik';
    } else {
        currentMalaccaBgMode = 'citadel';
        document.body.style.setProperty('background-image', "linear-gradient(to bottom, rgba(5, 7, 12, 0.25) 0%, rgba(5, 7, 12, 0.55) 100%), url('background/malacca_citadel.jpg')", 'important');
        if (btnText) btnText.innerText = 'Latar: Bandar Melaka 3D';
    }
}

// Navigate screens
function showScreen(screenId) {
    document.querySelectorAll('.screen-overlay').forEach(screen => {
        screen.classList.remove('active');
    });
    const target = document.getElementById(screenId);
    if (target) {
        target.classList.add('active');
    }
    const inBattle = (screenId === 'gamePlayScreen');
    document.body.classList.toggle('in-battle', inBattle);
    if (typeof updateRotateOverlayVisibility === 'function') {
        updateRotateOverlayVisibility();
    }
    if (typeof PendekarAudio !== 'undefined') {
        if (inBattle) PendekarAudio.startBgm();
        else PendekarAudio.stopBgm();
    }
}

// Log in form submit
document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const nameInput = document.getElementById('playerNameInput').value.trim();
    const errorDiv = document.getElementById('loginError');
    errorDiv.innerText = '';

    if (nameInput.length < 2 || nameInput.length > 20) {
        errorDiv.innerText = 'Nama mestilah antara 2 hingga 20 aksara.';
        return;
    }

    try {
        const response = await fetch('api.php?action=register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: nameInput })
        });
        const result = await response.json();

        if (result.success) {
            currentPlayerName = nameInput;
            localStorage.setItem('Awang_player_name', nameInput);
            document.getElementById('displayPlayerName').innerText = currentPlayerName;
            showScreen('mainMenuScreen');
            loadLeaderboardData();
        } else {
            errorDiv.innerText = result.error || 'Ralat pendaftaran.';
        }
    } catch (err) {
        console.warn('API backend not reachable, proceeding in local offline mode:', err);
        currentPlayerName = nameInput;
        localStorage.setItem('Awang_player_name', nameInput);
        document.getElementById('displayPlayerName').innerText = currentPlayerName;
        showScreen('mainMenuScreen');
        loadLeaderboardData();
    }
});

function logoutPlayer() {
    localStorage.removeItem('Awang_player_name');
    currentPlayerName = '';
    document.getElementById('playerNameInput').value = '';
    showScreen('loginScreen');
}

// Fetch Leaderboard (API with automatic localStorage fallback for GitHub Pages)
async function loadLeaderboardData() {
    const tbody = document.getElementById('leaderboardBody');
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="6">Memuatkan data...</td></tr>';

    const renderRows = (rows) => {
        tbody.innerHTML = '';
        if (!rows || rows.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6">Tiada rekod lagi. Mulakan perlawanan pertama!</td></tr>';
            return;
        }
        rows.forEach((row, idx) => {
            const total = parseInt(row.total_matches) || 0;
            const wins = parseInt(row.wins) || 0;
            const losses = parseInt(row.losses) || 0;
            const winRate = total > 0 ? Math.round((wins / total) * 100) + '%' : '0%';
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${idx + 1}</td>
                <td class="highlight-text">${escapeHtml(row.name)}</td>
                <td style="color: var(--neon-green)">${wins}</td>
                <td style="color: var(--neon-red)">${losses}</td>
                <td>${total}</td>
                <td>${winRate}</td>
            `;
            tbody.appendChild(tr);
        });
    };

    try {
        const response = await fetch('api.php?action=leaderboard');
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const data = await response.json();
        if (data.success && Array.isArray(data.leaderboard)) {
            renderRows(data.leaderboard);
            return;
        }
        throw new Error('Invalid API payload');
    } catch (err) {
        // Static hosting (GitHub Pages) fallback: use localStorage leaderboard
        const localRows = typeof getLocalLeaderboard === 'function' ? getLocalLeaderboard() : [];
        renderRows(localRows);
    }
}

function escapeHtml(text) {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function showLeaderboard() {
    loadLeaderboardData();
    showScreen('leaderboardScreen');
}

function hideLeaderboard() {
    showScreen('mainMenuScreen');
}

function showHelpMenu() {
    showScreen('helpScreen');
}

function hideHelpMenu() {
    if (gameActive && isPaused) {
        showScreen('pauseScreen');
    } else {
        showScreen('mainMenuScreen');
    }
}

function showHelpMenuInGame() {
    showScreen('helpScreen');
}

// Help tabs navigation
function switchTab(tabId) {
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    
    // Find matching button
    if (tabId === 'controlsTab') {
        document.querySelector('.tab-btn[onclick*="controlsTab"]').classList.add('active');
    } else {
        document.querySelector('.tab-btn[onclick*="combosTab"]').classList.add('active');
    }
    document.getElementById(tabId).classList.add('active');
}

// Character Selection Logic
let activeSelectingPlayer = 1;

function setSelectingPlayer(playerNum) {
    activeSelectingPlayer = playerNum;
    const btnP1 = document.getElementById('btnSelectP1');
    const btnP2 = document.getElementById('btnSelectP2');
    if (btnP1 && btnP2) {
        if (playerNum === 1) {
            btnP1.classList.add('btn-primary', 'active');
            btnP1.classList.remove('btn-secondary');
            btnP2.classList.add('btn-secondary');
            btnP2.classList.remove('btn-primary', 'active');
        } else {
            btnP2.classList.add('btn-primary', 'active');
            btnP2.classList.remove('btn-secondary');
            btnP1.classList.add('btn-secondary');
            btnP1.classList.remove('btn-primary', 'active');
        }
    }
}

function showCharacterSelect(mode) {
    gameMode = mode;
    p1Char = 'awang';
    p2Char = gameMode === 'sp' ? 'seri' : 'bujang';
    activeSelectingPlayer = 1;
    
    const p2TitleEl = document.getElementById('p2PanelTitle');
    if (p2TitleEl) {
        p2TitleEl.innerText = gameMode === 'sp' ? 'CPU' : 'Player 2';
    }

    const vsToggle = document.getElementById('vsPlayerToggle');
    if (vsToggle) {
        vsToggle.style.display = gameMode === 'vs' ? 'flex' : 'none';
    }
    setSelectingPlayer(1);
    
    updateCharacterSelectUI();
    showScreen('charSelectScreen');
}

function selectChar(charKey) {
    const key = normalizeCharKey(charKey);

    if (gameMode === 'sp') {
        // Solo Player vs CPU
        p1Char = key;
        // Auto pick a different character for CPU if same
        if (p1Char === p2Char) {
            const keys = ['awang', 'seri', 'bujang', 'sangsaka'];
            p2Char = keys.find(k => k !== p1Char) || 'seri';
        }
    } else {
        // Local multiplayer
        if (activeSelectingPlayer === 1) {
            p1Char = key;
            setSelectingPlayer(2); // Auto advance to player 2
        } else {
            p2Char = key;
            setSelectingPlayer(1);
        }
    }
    updateCharacterSelectUI();
}

function updateCharacterSelectUI() {
    const p1Norm = normalizeCharKey(p1Char);
    const p2Norm = normalizeCharKey(p2Char);

    // Reset and apply selection highlight classes
    document.querySelectorAll('.char-card').forEach(card => {
        card.classList.remove('selected', 'selected-p2', 'selected-p1p2');
        const char = normalizeCharKey(card.getAttribute('data-char'));
        if (char === p1Norm && char === p2Norm) {
            card.classList.add('selected-p1p2');
        } else if (char === p1Norm) {
            card.classList.add('selected');
        } else if (char === p2Norm) {
            card.classList.add('selected-p2');
        }
    });

    // Update P1 Details Panel
    const p1Data = CHARACTER_PRESETS[p1Norm] || CHARACTER_PRESETS.awang;
    const p1NameEl = document.getElementById('p1SelectedName');
    if (p1NameEl) p1NameEl.innerText = p1Data.name;
    
    const p1PrevEl = document.getElementById('p1Preview');
    if (p1PrevEl) {
        p1PrevEl.style.color = p1Data.color;
        p1PrevEl.style.backgroundColor = p1Data.color + '1a';
        p1PrevEl.style.borderColor = p1Data.color;
        
        if (p1Norm === 'awang') {
            p1PrevEl.style.backgroundImage = AwangPreviewDataUrl ? `url('${AwangPreviewDataUrl}')` : "url('AWANG_sprites.jpg')";
        } else if (p1Norm === 'seri') {
            p1PrevEl.style.backgroundImage = SeriPreviewDataUrl ? `url('${SeriPreviewDataUrl}')` : "url('seri_sprites.jpg')";
        } else if (p1Norm === 'bujang') {
            p1PrevEl.style.backgroundImage = BujangPreviewDataUrl ? `url('${BujangPreviewDataUrl}')` : "url('BUJANG_sprites.jpg')";
        } else {
            p1PrevEl.style.backgroundImage = syaitanPreviewDataUrl ? `url('${syaitanPreviewDataUrl}')` : "url('SANG SAKA_sprites.jpg')";
        }
        p1PrevEl.style.backgroundSize = 'contain';
        p1PrevEl.style.backgroundPosition = 'center';
        p1PrevEl.style.backgroundRepeat = 'no-repeat';
    }

    // Fill stat bars for P1
    const p1StatDmg = document.getElementById('p1StatDamage');
    if (p1StatDmg) p1StatDmg.style.width = (p1Data.damage * 6) + '%';
    const p1StatSpd = document.getElementById('p1StatSpeed');
    if (p1StatSpd) p1StatSpd.style.width = (p1Data.speed * 12) + '%';
    const p1StatRng = document.getElementById('p1StatRange');
    if (p1StatRng) p1StatRng.style.width = (p1Data.range / 1.5) + '%';

    // Update P2 Details Panel
    const p2Data = CHARACTER_PRESETS[p2Norm] || CHARACTER_PRESETS.bujang;
    const p2NameEl = document.getElementById('p2SelectedName');
    if (p2NameEl) p2NameEl.innerText = p2Data.name;
    
    const p2PrevEl = document.getElementById('p2Preview');
    if (p2PrevEl) {
        p2PrevEl.style.color = p2Data.color;
        p2PrevEl.style.backgroundColor = p2Data.color + '1a';
        p2PrevEl.style.borderColor = p2Data.color;
        
        if (p2Norm === 'awang') {
            p2PrevEl.style.backgroundImage = AwangPreviewDataUrl ? `url('${AwangPreviewDataUrl}')` : "url('AWANG_sprites.jpg')";
        } else if (p2Norm === 'seri') {
            p2PrevEl.style.backgroundImage = SeriPreviewDataUrl ? `url('${SeriPreviewDataUrl}')` : "url('seri_sprites.jpg')";
        } else if (p2Norm === 'bujang') {
            p2PrevEl.style.backgroundImage = BujangPreviewDataUrl ? `url('${BujangPreviewDataUrl}')` : "url('BUJANG_sprites.jpg')";
        } else {
            p2PrevEl.style.backgroundImage = syaitanPreviewDataUrl ? `url('${syaitanPreviewDataUrl}')` : "url('SANG SAKA_sprites.jpg')";
        }
        p2PrevEl.style.backgroundSize = 'contain';
        p2PrevEl.style.backgroundPosition = 'center';
        p2PrevEl.style.backgroundRepeat = 'no-repeat';
    }

    // Fill stat bars for P2
    const p2StatDmg = document.getElementById('p2StatDamage');
    if (p2StatDmg) p2StatDmg.style.width = (p2Data.damage * 6) + '%';
    const p2StatSpd = document.getElementById('p2StatSpeed');
    if (p2StatSpd) p2StatSpd.style.width = (p2Data.speed * 12) + '%';
    const p2StatRng = document.getElementById('p2StatRange');
    if (p2StatRng) p2StatRng.style.width = (p2Data.range / 1.5) + '%';
}

function backToMenu() {
    showScreen('mainMenuScreen');
}

// ================= PARTICLE & PROJECTILE CLASSES =================

// ================= LIGHTSABER KERIS DRAWING =================

/**
 * drawLightsaberKeris(handX, handY, facing, color, isAttacking, t)
 * Draws a glowing lightsaber keris at the given hand position.
 * The keris has a wavy lok blade and glows in the character's unique color.
 */
function drawLightsaberKeris(handX, handY, facing, color, isAttacking, t) {
    const dir = facing === 'right' ? 1 : -1;
    const pulse = 0.7 + 0.3 * Math.sin((t || Date.now()) * 0.004);
    const attackBoost = isAttacking ? 1.5 : 1.0;

    c.save();
    c.translate(handX, handY);

    // Rotate: point forward if attacking, slightly angled at rest
    const restAngle = dir === 1 ? -0.25 : Math.PI + 0.25;
    const attackAngle = dir === 1 ? -0.10 : Math.PI + 0.10;
    const angle = isAttacking ? attackAngle : restAngle;
    c.rotate(angle);
    // Flip for left-facing
    if (dir === -1) c.scale(-1, 1);

    const bladeLen = 72;
    const bladeW   = 5;

    // ---- Outer glow halo ----
    c.shadowBlur = 28 * pulse * attackBoost;
    c.shadowColor = color;
    c.strokeStyle = color;
    c.lineWidth = bladeW * 2.5;
    c.globalAlpha = 0.35 * pulse;
    c.beginPath();
    // Wavy keris lok blade (5 waves)
    c.moveTo(0, 0);
    c.bezierCurveTo( 10, -6,  18,  6, 26,  0);
    c.bezierCurveTo( 34, -6,  42,  6, 50,  0);
    c.bezierCurveTo( 58, -5,  64,  4, bladeLen, 0);
    c.stroke();

    // ---- Mid glow ----
    c.globalAlpha = 0.65 * pulse;
    c.lineWidth = bladeW;
    c.strokeStyle = color;
    c.shadowBlur = 18 * pulse * attackBoost;
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo( 10, -6,  18,  6, 26,  0);
    c.bezierCurveTo( 34, -6,  42,  6, 50,  0);
    c.bezierCurveTo( 58, -5,  64,  4, bladeLen, 0);
    c.stroke();

    // ---- Bright white inner core ----
    c.globalAlpha = 0.9;
    c.lineWidth = bladeW * 0.45;
    c.strokeStyle = '#ffffff';
    c.shadowBlur = 8;
    c.shadowColor = '#ffffff';
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo( 10, -6,  18,  6, 26,  0);
    c.bezierCurveTo( 34, -6,  42,  6, 50,  0);
    c.bezierCurveTo( 58, -5,  64,  4, bladeLen, 0);
    c.stroke();

    // ---- Tip glow spark ----
    c.globalAlpha = 0.8 * pulse * attackBoost;
    c.shadowBlur = 20 * attackBoost;
    c.shadowColor = color;
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(bladeLen, 0, 3.5 * attackBoost, 0, Math.PI * 2);
    c.fill();

    // ---- Hulu (hilt) ----
    c.globalAlpha = 1;
    c.shadowBlur = 10;
    c.shadowColor = color;
    c.fillStyle = '#2a1a00';
    c.fillRect(-18, -5, 18, 10);
    // Guard (sampir)
    c.fillStyle = '#4a3000';
    c.fillRect(-5, -9, 8, 18);
    // Gold accent on guard
    c.fillStyle = '#d4a017';
    c.shadowBlur = 6;
    c.shadowColor = '#d4a017';
    c.fillRect(-4, -10, 6, 4);
    c.fillRect(-4,  6, 6, 4);

    c.globalAlpha = 1;
    c.restore();

    // ---- Attack sparks at tip ----
    if (isAttacking && Math.random() < 0.4) {
        const tipX = handX + dir * Math.cos(angle) * (bladeLen + 18);
        const tipY = handY - Math.sin(angle) * (bladeLen + 18) * 0.5;
        for (let si = 0; si < 3; si++) {
            particles.push(new Particle({
                x: tipX + (Math.random() - 0.5) * 12,
                y: tipY + (Math.random() - 0.5) * 12,
                vx: dir * (Math.random() * 5 + 2),
                vy: (Math.random() - 0.5) * 4,
                color: color,
                radius: Math.random() * 2.5 + 1,
                decay: 0.06
            }));
        }
    }
}


class Particle {
    constructor({ x, y, vx, vy, color, radius, decay }) {
        this.x = x;

        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.color = color;
        this.radius = radius || Math.random() * 3 + 1;
        this.alpha = 1.0;
        this.decay = decay || 0.03;
    }

    draw() {
        c.save();
        c.globalAlpha = this.alpha;
        c.shadowBlur = 10;
        c.shadowColor = this.color;
        c.fillStyle = this.color;
        c.beginPath();
        c.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        c.fill();
        c.restore();
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.alpha -= this.decay;
    }
}

class Projectile {
    constructor({ x, y, vx, color, owner, damage }) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.color = color;
        this.owner = owner;
        this.damage = damage || 8;
        this.width = 40;
        this.height = 20;
        this.radius = 12;
    }

    draw() {
        c.save();
        
        // Translate to projectile's position
        c.translate(this.x, this.y);
        
        // Rotate according to velocity direction (if vx < 0, flip or rotate 180 degrees)
        const angle = this.vx < 0 ? Math.PI : 0;
        c.rotate(angle);
        
        // Apply glow effect
        c.shadowBlur = 25;
        c.shadowColor = this.color;
        
        // Aura background (sleek glowing blade backing)
        c.fillStyle = 'rgba(255, 51, 51, 0.25)';
        c.beginPath();
        c.ellipse(0, 0, 35, 12, 0, 0, Math.PI * 2);
        c.fill();
        
        // Inner glowing core (red-white)
        c.fillStyle = '#ffffff';
        c.strokeStyle = this.color;
        c.lineWidth = 2.5;
        
        // Draw a wavy Keris shape!
        c.beginPath();
        // Hulu (hilt)
        c.moveTo(-25, 0);
        c.lineTo(-20, -5);
        c.lineTo(-18, -2);
        
        // Sampir (wide guard typical of keris)
        c.lineTo(-18, -10);
        c.lineTo(-12, -10);
        c.lineTo(-12, -4);
        
        // Wavy blade (Lok)
        // Wave 1 up
        c.quadraticCurveTo(-5, -8, 2, -2);
        // Wave 2 down
        c.quadraticCurveTo(8, 4, 14, -2);
        // Wave 3 to tip
        c.quadraticCurveTo(20, -6, 28, 0);
        
        // Bottom half of blade/guard
        c.quadraticCurveTo(20, 6, 14, 2);
        c.quadraticCurveTo(8, -4, 2, 2);
        c.quadraticCurveTo(-5, 8, -12, 4);
        
        // Guard bottom
        c.lineTo(-12, 8);
        c.lineTo(-18, 8);
        c.lineTo(-18, 2);
        c.closePath();
        
        c.fill();
        c.stroke();
        
        c.restore();
    }

    update() {
        this.x += this.vx;
        
        // Spawn tiny trail particles
        if (Math.random() < 0.4) {
            const particleColor = Math.random() < 0.45 ? '#ffea00' : this.color;
            particles.push(new Particle({
                x: this.x - this.vx * 1.5,
                y: this.y + (Math.random() - 0.5) * 8,
                vx: -this.vx * 0.15 + (Math.random() - 0.5) * 2,
                vy: (Math.random() - 0.5) * 2.5,
                color: particleColor,
                radius: Math.random() * 2.5 + 1,
                decay: 0.04
            }));
        }
    }
}

// ================= FIGHTER SPRITE CLASS =================

class Sprite {
    constructor({ position, velocity, color, characterPreset, isP2 }) {
        this.position = position;
        this.velocity = velocity;
        this.color = color;
        this.isP2 = isP2;
        this.preset = characterPreset;
        
        // Dimensions
        this.width = this.preset.width || 50;
        this.height = this.preset.height || 145;
        this.scaleY = 1.0; // Dynamic scale for crouching
        
        // Base preset heights for scale calculation
        const basePresetH = this.preset.name === 'Sang Saka' ? 178 : (this.preset.name === 'Seri' ? 154 : (this.preset.name === 'Bujang' ? 122 : 145));
        this.presetScale = this.height / basePresetH;
        
        // Attributes
        this.maxHealth = this.preset.maxHealth;
        this.health = this.preset.maxHealth;
        this.speed = this.preset.speed;
        this.mass = this.preset.mass;
        this.baseDamage = this.preset.damage;
        
        // States
        this.isAttacking = false;
        this.attackType = ''; // 'light', 'heavy', 'special'
        this.attackCooldown = 0;
        this.isStunned = false;
        this.stunTimer = 0;
        this.isBlocking = false;
        this.isCrouching = false;
        this.facing = isP2 ? 'left' : 'right';
        
        // Charge variable (specifically for Bujang/Budak Kuning)
        this.chargeTimer = 0;
        this.chargeDashing = false;
        
        // Projectile attack flag
        this.projectileSpawned = false;

        // Knockdown & Death variables
        this.isKnockedDown = false;
        this.knockdownTimer = 0;
        this.consecutiveHits = 0;
        this.isDead = false;

        // Collision Boxes
        this.attackBox = {
            position: { x: this.position.x, y: this.position.y },
            width: this.preset.range,
            height: 50 * this.presetScale,
            offset: { x: 0, y: 30 * this.presetScale }
        };
    }

    get actualHeight() {
        return this.height * this.scaleY;
    }

    get hurtBox() {
        return {
            x: this.position.x,
            y: this.position.y,
            width: this.width,
            height: this.actualHeight
        };
    }

    drawSeriSpecialEffect() {
        const ext = this.facing === 'right' ? 1 : -1;
        const px = this.position.x;
        const py = this.position.y;
        const w = this.width;
        const h = this.actualHeight;
        const centerX = px + w / 2;
        const shoulderY = py + 39 * this.presetScale * this.scaleY;

        c.save();
        c.shadowBlur = 25;
        c.shadowColor = '#00ffcc'; // Turquoise cyan glowing aura
        c.strokeStyle = '#00ffcc';
        c.lineWidth = 6;
        c.lineCap = 'round';
        c.lineJoin = 'round';

        // Draw a beautiful wavy whip/selendang extending forward
        c.beginPath();
        c.moveTo(centerX, shoulderY);

        const targetX = centerX + ext * 192;
        const targetY = shoulderY + 20;

        // Wave control points
        const cp1x = centerX + ext * 60;
        const cp1y = shoulderY - 40;
        const cp2x = centerX + ext * 120;
        const cp2y = shoulderY + 50;

        c.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, targetX, targetY);
        c.stroke();

        // White inner core
        c.strokeStyle = '#ffffff';
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(centerX, shoulderY);
        c.bezierCurveTo(cp1x, cp1y + 4, cp2x, cp2y + 4, targetX, targetY);
        c.stroke();

        // Tip impact glow
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(targetX, targetY, 6, 0, Math.PI * 2);
        c.fill();

        // Spawn particles
        if (Math.random() < 0.5) {
            particles.push(new Particle({
                x: targetX,
                y: targetY,
                vx: ext * (Math.random() * 3 + 1),
                vy: (Math.random() - 0.5) * 4,
                color: '#00ffcc',
                radius: Math.random() * 3 + 2,
                decay: 0.05
            }));
        }

        c.restore();
    }

    drawBujangSpecialEffect() {
        const px = this.position.x;
        const py = this.position.y;
        const w = this.width;
        const h = this.actualHeight;
        const centerX = px + w / 2;
        const centerY = py + h / 2;

        c.save();
        c.shadowBlur = 35;
        c.shadowColor = '#ffea00'; // Glowing yellow
        
        // Draw multiple glowing yellow rings/flames around the character
        c.strokeStyle = '#ffea00';
        c.lineWidth = 8;
        c.globalAlpha = 0.4;
        c.beginPath();
        c.ellipse(centerX, centerY, w * 0.9, h * 0.55, 0, 0, Math.PI * 2);
        c.stroke();

        // Inner glowing core
        c.strokeStyle = '#ffffff';
        c.lineWidth = 3;
        c.globalAlpha = 0.7;
        c.beginPath();
        c.ellipse(centerX, centerY, w * 0.8, h * 0.5, 0, 0, Math.PI * 2);
        c.stroke();

        // Draw motion ghosts behind him
        const ext = this.facing === 'right' ? -1 : 1;
        c.fillStyle = '#ffea00';
        c.globalAlpha = 0.15;
        for (let i = 1; i <= 3; i++) {
            const gx = px + ext * i * 25;
            c.beginPath();
            c.ellipse(gx + w/2, centerY, w * 0.6, h * 0.45, 0, 0, Math.PI * 2);
            c.fill();
        }

        c.restore();
    }

    draw() {
        const headRadius = (this.preset.name === 'Sang Saka' ? 22 : 14) * this.presetScale;
        const px = this.position.x;
        const py = this.position.y;
        const w = this.width;
        const h = this.actualHeight;
        
        const currentFloorLimit = CANVAS_HEIGHT - FLOOR_HEIGHT - h;
        const isOnFloor = py >= currentFloorLimit - 8;

        c.save();
        
        // Glow effect
        c.shadowBlur = 20;
        c.shadowColor = this.color;
        c.strokeStyle = this.color;
        c.fillStyle = this.color;
        c.lineWidth = 3.5;

        // Rotate character context to lie horizontal if Dead or Knocked Down on Floor
        if (this.isDead || (this.isKnockedDown && isOnFloor)) {
            const centerX = px + w / 2;
            const centerY = py + h - 10;
            c.translate(centerX, centerY);
            c.rotate(this.facing === 'right' ? Math.PI / 2 : -Math.PI / 2);
            c.translate(-centerX, -centerY);
        }

        // Bujang Sprite Rendering Engine
        if (this.preset.name === 'Bujang' && BujangSpriteSheetLoaded) {
            let col = 0;
            let row = 3; // Idle is (0,3)
            
            if (this.isDead) {
                col = 3; row = 3; // Defeated / Kneeling Down
            } else if (this.isKnockedDown) {
                col = 3; row = 3; // Knocked Down / Defeated
            } else if (this.isStunned) {
                col = 3; row = 3; // Hit Stun / kneeling down in pain
            } else if (this.isBlocking) {
                col = 2; row = 3; // Block
            } else if (this.isAttacking) {
                if (this.attackType === 'light') {
                    col = 0; row = 1; // Light Punch
                } else if (this.attackType === 'heavy') {
                    col = 2; row = 1; // Heavy Kick
                } else if (this.attackType === 'special') {
                    col = 3; row = 2; // Special Attack / Lunge Dash
                }
            } else if (this.velocity.y < 0) { // Jumping
                col = 2; row = 2; // Leap slash
            } else if (this.velocity.x !== 0) {
                // If lunging/charging fast, use sprint frame, else cycle walk
                if (this.chargeDashing || Math.abs(this.velocity.x) > 6) {
                    col = 3; row = 2; // Speed lunge sprint
                } else {
                    const walkFrame = Math.floor(Date.now() / 150) % 2;
                    col = walkFrame;
                    row = 0;
                }
            } else if (this.isCrouching) {
                col = 2; row = 0; // Crouch
            } else {
                col = 0; row = 3; // Idle
            }

            const cellW = BujangSpriteSheetWidth / 4;
            const cellH = BujangSpriteSheetHeight / 4;
            const scale = BujangSpriteSheetWidth / 1024;
            
            // Custom crop offsets to avoid cutoffs for Bujang:
            // sx_offset = 16, sy_offset = 16, sw = 224, sh = 224
            const sx = Math.round(col * cellW + (16 * scale));
            const sy = Math.round(row * cellH + (16 * scale));
            const sw = Math.round(224 * scale);
            const sh = Math.round(224 * scale);

            c.save();
            // Mirror image if facing left
            if (this.facing === 'left') {
                c.translate(px + w / 2, py + h / 2);
                c.scale(-1, 1);
                c.translate(-(px + w / 2), -(py + h / 2));
            }

            // Scale bounding draw dimensions larger to cover margins
            const drawW = w * 2.35;
            const drawH = h * 1.15;
            const dx = px - (drawW - w) / 2;
            const dy = py - (drawH - h);

            c.drawImage(BujangTransparentCanvas, sx, sy, sw, sh, dx, dy, drawW, drawH);
            c.restore();

            if (this.chargeDashing) {
                this.drawBujangSpecialEffect();
            }

            // Lightsaber Keris for Bujang
            if (!this.isDead && !this.isKnockedDown) {
                const kX = this.facing === 'right' ? px + w * 1.1 : px - w * 0.1;
                const kY = py + h * 0.38;
                drawLightsaberKeris(kX, kY, this.facing, this.color, this.isAttacking, Date.now());
            }

            c.restore(); // Restore outer rotation context save
            return; // Exit draw loop immediately to prevent fallback wireframe
        }

        // Sang Saka Sprite Rendering Engine
        if (this.preset.name === 'Sang Saka' && syaitanSpriteSheetLoaded) {
            let col = 0;
            let row = 3; // Idle is (0,3)
            
            if (this.isDead) {
                col = 3; row = 3; // Defeated / Kneeling Down
            } else if (this.isKnockedDown) {
                col = 3; row = 3; // Knocked Down / Defeated
            } else if (this.isStunned) {
                col = 3; row = 3; // Hit Stun / kneeling down in pain
            } else if (this.isBlocking) {
                col = 2; row = 3; // Block
            } else if (this.isAttacking) {
                if (this.attackType === 'light') {
                    col = 0; row = 1; // Light Punch
                } else if (this.attackType === 'heavy') {
                    col = 2; row = 1; // Heavy Kick
                } else if (this.attackType === 'special') {
                    col = 3; row = 2; // Special Attack / Slam Grab lunge
                }
            } else if (this.velocity.y < 0) { // Jumping
                col = 2; row = 2; // Leap slash
            } else if (this.velocity.x !== 0) {
                // Alternates walking animation every 150ms
                const walkFrame = Math.floor(Date.now() / 150) % 2;
                col = walkFrame;
                row = 0;
            } else if (this.isCrouching) {
                col = 2; row = 0; // Crouch
            } else {
                col = 0; row = 3; // Idle
            }

            const cellW = syaitanSpriteSheetWidth / 4;
            const cellH = syaitanSpriteSheetHeight / 4;
            const scale = syaitanSpriteSheetWidth / 1024;
            
            // Custom crop offsets to avoid cutoffs for Sang Saka (wings & horns):
            // sx_offset = 12, sy_offset = 12, sw = 232, sh = 232
            const sx = Math.round(col * cellW + (12 * scale));
            const sy = Math.round(row * cellH + (12 * scale));
            const sw = Math.round(232 * scale);
            const sh = Math.round(232 * scale);

            c.save();
            // Mirror image if facing left
            if (this.facing === 'left') {
                c.translate(px + w / 2, py + h / 2);
                c.scale(-1, 1);
                c.translate(-(px + w / 2), -(py + h / 2));
            }

            // Scale bounding draw dimensions larger to cover margins
            const drawW = w * 2.35;
            const drawH = h * 1.15;
            const dx = px - (drawW - w) / 2;
            const dy = py - (drawH - h);

            c.drawImage(syaitanTransparentCanvas, sx, sy, sw, sh, dx, dy, drawW, drawH);
            c.restore();

            // Lightsaber Keris for Sang Saka
            if (!this.isDead && !this.isKnockedDown) {
                const kX = this.facing === 'right' ? px + w * 1.15 : px - w * 0.15;
                const kY = py + h * 0.35;
                drawLightsaberKeris(kX, kY, this.facing, this.color, this.isAttacking, Date.now());
            }

            c.restore(); // Restore outer rotation context save
            return; // Exit draw loop immediately to prevent fallback wireframe
        }

        // Seri Sprite Rendering Engine
        if (this.preset.name === 'Seri' && SeriSpriteSheetLoaded) {
            let col = 0;
            let row = 3; // Idle is (0,3)
            
            if (this.isDead) {
                col = 1; row = 3; // Knocked Down / Dead
            } else if (this.isKnockedDown) {
                col = 1; row = 3; // Knocked Down
            } else if (this.isStunned) {
                col = 2; row = 2; // Hit Stun / Damage
            } else if (this.isBlocking) {
                col = 3; row = 3; // Block
            } else if (this.isAttacking) {
                if (this.attackType === 'light') {
                    col = 0; row = 2; // Light Punch
                } else if (this.attackType === 'heavy') {
                    col = 1; row = 2; // Heavy Kick
                } else if (this.attackType === 'special') {
                    col = 3; row = 2; // Special Attack
                }
            } else if (this.velocity.y < 0) { // Jumping
                col = 3; row = 1; // Leap / Mid-air
            } else if (this.velocity.x !== 0) {
                // Animate Seri's walk cycle across 4 frames in Row 0
                const walkFrame = Math.floor(Date.now() / 120) % 4;
                col = walkFrame;
                row = 0;
            } else if (this.isCrouching) {
                col = 0; row = 1; // Crouch
            } else {
                col = 0; row = 3; // Idle
            }

            const cellW = SeriSpriteSheetWidth / 4;
            const cellH = SeriSpriteSheetHeight / 4;
            const scale = SeriSpriteSheetWidth / 1024;
            
            // Custom crop offsets to avoid cutoffs for Seri:
            // sx_offset = 16, sy_offset = 10, sw = 224, sh = 236
            const sx = Math.round(col * cellW + (16 * scale));
            const sy = Math.round(row * cellH + (10 * scale));
            const sw = Math.round(224 * scale);
            const sh = Math.round(236 * scale);

            c.save();
            // Mirror image if facing left
            if (this.facing === 'left') {
                c.translate(px + w / 2, py + h / 2);
                c.scale(-1, 1);
                c.translate(-(px + w / 2), -(py + h / 2));
            }

            // Scale bounding draw dimensions larger to cover margins
            const drawW = w * 2.35;
            const drawH = h * 1.15;
            const dx = px - (drawW - w) / 2;
            const dy = py - (drawH - h);

            c.drawImage(SeriTransparentCanvas, sx, sy, sw, sh, dx, dy, drawW, drawH);
            c.restore();

            if (this.isAttacking && this.attackType === 'special') {
                this.drawSeriSpecialEffect();
            }

            // Lightsaber Keris for Seri
            if (!this.isDead && !this.isKnockedDown) {
                const kX = this.facing === 'right' ? px + w * 1.0 : px;
                const kY = py + h * 0.40;
                drawLightsaberKeris(kX, kY, this.facing, this.color, this.isAttacking, Date.now());
            }

            c.restore(); // Restore outer rotation context save
            return; // Exit draw loop immediately to prevent fallback wireframe
        }

        // Awang Sprite Rendering Engine
        if (this.preset.name === 'Awang' && spriteSheetLoaded) {
            let col = 0;
            let row = 0;
            
            if (this.isDead) {
                col = 1; row = 3;
            } else if (this.isKnockedDown) {
                col = 1; row = 3;
            } else if (this.isStunned) {
                col = 1; row = 3;
            } else if (this.isBlocking) {
                col = 2; row = 3;
            } else if (this.isAttacking) {
                if (this.attackType === 'light') {
                    col = 0; row = 1; // Light Punch
                } else if (this.attackType === 'heavy') {
                    col = 1; row = 1; // Heavy Kick
                } else if (this.attackType === 'special') {
                    col = 0; row = 3; // Special Move Initial Stance
                }
            } else if (this.velocity.y < 0) { // Jumping
                col = 3; row = 1; // Anti-Air Uppercut Pose
            } else if (this.velocity.x !== 0) {
                const isMovingForward = (this.facing === 'right' && this.velocity.x > 0) || (this.facing === 'left' && this.velocity.x < 0);
                if (isMovingForward) {
                    col = 2; row = 0; // Walk Forward
                } else {
                    col = 3; row = 0; // Dash Backward
                }
            } else if (this.isCrouching) {
                col = 1; row = 0; // Crouch
            } else {
                // Check if game won and we are the winner to display victory pose
                const isGameOver = !gameActive && (p1Wins >= 2 || p2Wins >= 2);
                const isWinner = isGameOver && this.health > 0;
                if (isWinner) {
                    col = 3; row = 3; // Victory Pose
                } else {
                    col = 0; row = 0; // Idle
                }
            }

            const cellW = spriteSheetWidth / 4;
            const cellH = spriteSheetHeight / 4;
            const scale = spriteSheetWidth / 1024;
            
            const sx = Math.round(col * cellW + (16 * scale));
            const sy = Math.round(row * cellH + (16 * scale));
            const sw = Math.round(224 * scale);
            const sh = Math.round(224 * scale);

            c.save();
            // Mirror image if facing left
            if (this.facing === 'left') {
                c.translate(px + w / 2, py + h / 2);
                c.scale(-1, 1);
                c.translate(-(px + w / 2), -(py + h / 2));
            }

            // Scale bounding draw dimensions larger to cover margins
            const drawW = w * 2.35;
            const drawH = h * 1.15;
            const dx = px - (drawW - w) / 2;
            const dy = py - (drawH - h);

            c.drawImage(transparentCanvas, sx, sy, sw, sh, dx, dy, drawW, drawH);
            c.restore();

            // Lightsaber Keris for Awang
            if (!this.isDead && !this.isKnockedDown) {
                const kX = this.facing === 'right' ? px + w * 1.1 : px - w * 0.1;
                const kY = py + h * 0.38;
                drawLightsaberKeris(kX, kY, this.facing, this.color, this.isAttacking, Date.now());
            }

            c.restore(); // Restore outer rotation context save
            return; // Exit draw loop immediately to prevent fallback wireframe
        }

        // Apply stun overlay flickering (white/red flicker)
        if (this.isStunned && Math.floor(Date.now() / 50) % 2 === 0) {
            c.strokeStyle = '#ffffff';
            c.shadowColor = '#ffffff';
        }

        // Apply blocking blue shield visual
        if (this.isBlocking && !this.isDead && !this.isKnockedDown) {
            c.save();
            c.strokeStyle = 'cyan';
            c.shadowColor = 'cyan';
            c.lineWidth = 2.5;
            c.beginPath();
            const bx = this.facing === 'right' ? px + w + 10 : px - 10;
            c.arc(bx, py + h/2, h/2, -Math.PI/2, Math.PI/2, this.facing !== 'right');
            c.stroke();
            c.restore();
        }

        // ================= DRAW NEON SKELETON =================
        const centerX = px + w / 2;
        const neckY = py + 26 * this.presetScale * this.scaleY;
        const headY = neckY - headRadius;
        const pelvisY = py + h * 0.65;
        const shoulderY = py + 39 * this.presetScale * this.scaleY;
        const floorY = py + h;

        // 1. Draw Head (glowing circle)
        c.beginPath();
        c.arc(centerX, headY, headRadius, 0, Math.PI * 2);
        c.stroke();
        
        // Character Headgear Custom Decorations
        if (this.preset.name === 'Sang Saka') {
            // Demon Horns
            c.save();
            c.strokeStyle = '#aa00ff';
            c.lineWidth = 4;
            c.beginPath();
            c.moveTo(centerX - 8, headY - 14);
            c.quadraticCurveTo(centerX - 24, headY - 36, centerX - 26, headY - 26);
            c.moveTo(centerX + 8, headY - 14);
            c.quadraticCurveTo(centerX + 24, headY - 36, centerX + 26, headY - 26);
            c.stroke();
            c.restore();
        } else if (this.preset.name === 'Awang') {
            // Tanjak (Traditional Headwrap)
            c.save();
            c.fillStyle = this.color + '44';
            c.beginPath();
            const dir = this.facing === 'right' ? 1 : -1;
            c.moveTo(centerX - headRadius, headY);
            c.lineTo(centerX - 4 * dir, headY - headRadius - 10);
            c.lineTo(centerX + headRadius, headY - 2);
            c.closePath();
            c.fill();
            c.stroke();
            c.restore();
        } else if (this.preset.name === 'Seri') {
            // Neck scarf wraps and trailing tails
            c.save();
            c.strokeStyle = '#00ffcc';
            c.shadowColor = '#00ffcc';
            c.lineWidth = 4;
            // Neckband
            c.beginPath();
            c.moveTo(centerX - 12, neckY);
            c.lineTo(centerX + 12, neckY);
            c.stroke();
            // Scarf trail
            const trailDir = this.facing === 'right' ? -1 : 1;
            c.beginPath();
            c.moveTo(centerX, neckY);
            c.quadraticCurveTo(centerX + trailDir * 35, neckY + 15, centerX + trailDir * 50, neckY + 45);
            c.stroke();
            c.restore();
        }

        // 2. Spine & Chest Armor Torso Polygon
        const shWidth = w * 0.45;
        const pelWidth = w * 0.35;
        
        c.save();
        c.fillStyle = this.color + '22'; // Translucent vest glow
        c.beginPath();
        c.moveTo(centerX - shWidth, shoulderY);
        c.lineTo(centerX + shWidth, shoulderY);
        c.lineTo(centerX + pelWidth, pelvisY);
        c.lineTo(centerX - pelWidth, pelvisY);
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();

        // Inner spine detail
        c.beginPath();
        c.moveTo(centerX, neckY);
        c.lineTo(centerX, pelvisY);
        c.stroke();

        // 3. Shoulders Armor Pads
        c.save();
        c.fillStyle = this.color;
        c.beginPath();
        c.arc(centerX - shWidth, shoulderY, 6, 0, Math.PI * 2);
        c.arc(centerX + shWidth, shoulderY, 6, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.restore();

        if (this.preset.name === 'Sang Saka') {
            // Extra shoulder spikes
            c.beginPath();
            c.moveTo(centerX - shWidth, shoulderY);
            c.lineTo(centerX - shWidth - 12, shoulderY - 14);
            c.lineTo(centerX - shWidth + 5, shoulderY);
            c.moveTo(centerX + shWidth, shoulderY);
            c.lineTo(centerX + shWidth + 12, shoulderY - 14);
            c.lineTo(centerX + shWidth - 5, shoulderY);
            c.stroke();
        }

        // 4. Arms (Calculate joints based on state)
        let lHand = { x: centerX - w * 0.4, y: py + h * 0.45 };
        let rHand = { x: centerX + w * 0.4, y: py + h * 0.45 };
        let lElbow = { x: centerX - w * 0.3, y: py + h * 0.35 };
        let rElbow = { x: centerX + w * 0.3, y: py + h * 0.35 };

        if (this.isAttacking) {
            const ext = this.facing === 'right' ? 1 : -1;
            if (this.attackType === 'light') {
                if (this.facing === 'right') {
                    rElbow = { x: centerX + w * 0.6, y: shoulderY };
                    rHand = { x: centerX + w * 1.1, y: shoulderY - 5 };
                } else {
                    lElbow = { x: centerX - w * 0.6, y: shoulderY };
                    lHand = { x: centerX - w * 1.1, y: shoulderY - 5 };
                }
            } else if (this.attackType === 'heavy') {
                if (this.facing === 'right') {
                    rElbow = { x: centerX + w * 0.5, y: py + h * 0.1 };
                    rHand = { x: centerX + w * 1.3, y: py + h * 0.5 };
                } else {
                    lElbow = { x: centerX - w * 0.5, y: py + h * 0.1 };
                    lHand = { x: centerX - w * 1.3, y: py + h * 0.5 };
                }
                
                // Seri's scarf line extension
                if (this.preset.name === 'Seri') {
                    c.save();
                    c.strokeStyle = '#00ffcc';
                    c.shadowColor = '#00ffcc';
                    c.lineWidth = 5;
                    c.beginPath();
                    c.moveTo(centerX, shoulderY);
                    c.bezierCurveTo(centerX + ext * 60, py, centerX + ext * 100, py + h * 0.5, rHand.x, rHand.y);
                    c.stroke();
                    c.restore();
                }
            } else if (this.attackType === 'special') {
                if (this.preset.name === 'Awang') {
                    lHand = { x: centerX + ext * 40, y: shoulderY + 5 };
                    rHand = { x: centerX + ext * 45, y: shoulderY - 5 };
                } else if (this.preset.name === 'Seri') {
                    rHand = { x: centerX + ext * 180, y: shoulderY };
                    rElbow = { x: centerX + ext * 90, y: shoulderY };
                } else if (this.preset.name === 'Bujang') {
                    lHand = { x: centerX - ext * 20, y: py + h * 0.4 };
                    rHand = { x: centerX + ext * 70, y: shoulderY };
                } else if (this.preset.name === 'Sang Saka') {
                    lElbow = { x: centerX - w * 0.8, y: shoulderY + 10 };
                    lHand = { x: centerX - w * 0.9, y: py + h * 0.6 };
                    rElbow = { x: centerX + w * 0.8, y: shoulderY + 10 };
                    rHand = { x: centerX + w * 0.9, y: py + h * 0.6 };
                }
            }
        }

        // Draw Left Arm
        c.beginPath();
        c.moveTo(centerX - shWidth, shoulderY);
        c.lineTo(lElbow.x, lElbow.y);
        c.lineTo(lHand.x, lHand.y);
        c.stroke();

        // Draw Right Arm
        c.beginPath();
        c.moveTo(centerX + shWidth, shoulderY);
        c.lineTo(rElbow.x, rElbow.y);
        c.lineTo(rHand.x, rHand.y);
        c.stroke();

        // Hand Joint dots
        c.save();
        c.fillStyle = this.color;
        c.beginPath();
        c.arc(lHand.x, lHand.y, 5, 0, Math.PI * 2);
        c.arc(rHand.x, rHand.y, 5, 0, Math.PI * 2);
        c.fill();
        c.restore();

        // 5. Pelvis
        c.beginPath();
        c.moveTo(centerX - pelWidth, pelvisY);
        c.lineTo(centerX + pelWidth, pelvisY);
        c.stroke();

        if (this.preset.name === 'Bujang') {
            // Waist sash belt decoration
            c.save();
            c.fillStyle = '#ffea0033';
            c.beginPath();
            c.rect(centerX - pelWidth - 4, pelvisY - 3, pelWidth * 2 + 8, 7);
            c.fill();
            c.stroke();
            c.restore();
        }

        // 6. Legs (Hip -> Knee -> Foot)
        let lKnee = { x: centerX - pelWidth - 5, y: py + h * 0.8 };
        let rKnee = { x: centerX + pelWidth + 5, y: py + h * 0.8 };
        let lFoot = { x: centerX - w * 0.4, y: floorY };
        let rFoot = { x: centerX + w * 0.4, y: floorY };

        if (this.isCrouching) {
            lKnee = { x: px - 10, y: py + h * 0.75 };
            rKnee = { x: px + w + 10, y: py + h * 0.75 };
            lFoot = { x: px - 15, y: floorY };
            rFoot = { x: px + w + 15, y: floorY };
        } else if (this.velocity.y < 0) {
            lKnee = { x: centerX - pelWidth, y: py + h * 0.75 };
            rKnee = { x: centerX + pelWidth, y: py + h * 0.75 };
            lFoot = { x: centerX - 10, y: py + h * 0.9 };
            rFoot = { x: centerX + 10, y: py + h * 0.9 };
        }

        // Draw Left Leg
        c.beginPath();
        c.moveTo(centerX - pelWidth, pelvisY);
        c.lineTo(lKnee.x, lKnee.y);
        c.lineTo(lFoot.x, lFoot.y);
        c.stroke();

        // Draw Right Leg
        c.beginPath();
        c.moveTo(centerX + pelWidth, pelvisY);
        c.lineTo(rKnee.x, rKnee.y);
        c.lineTo(rFoot.x, rFoot.y);
        c.stroke();

        // Knee & Foot Joint dots
        c.save();
        c.fillStyle = this.color;
        c.beginPath();
        c.arc(lKnee.x, lKnee.y, 5, 0, Math.PI * 2);
        c.arc(rKnee.x, rKnee.y, 5, 0, Math.PI * 2);
        c.arc(lFoot.x, lFoot.y, 5, 0, Math.PI * 2);
        c.arc(rFoot.x, rFoot.y, 5, 0, Math.PI * 2);
        c.fill();
        c.restore();

        // ====== LIGHTSABER KERIS â€” drawn for all characters ======
        if (!this.isDead && !this.isKnockedDown) {
            const now = Date.now();
            // Determine the dominant hand based on facing and attack state
            let kerisHandX, kerisHandY;

            if (this.isAttacking) {
                // Attacking: keris in the forward (dominant attack) hand
                if (this.facing === 'right') {
                    kerisHandX = rHand.x;
                    kerisHandY = rHand.y;
                } else {
                    kerisHandX = lHand.x;
                    kerisHandY = lHand.y;
                }
            } else {
                // Idle/walking: keris held in dominant hand at side
                if (this.facing === 'right') {
                    kerisHandX = rHand.x - 8;
                    kerisHandY = rHand.y + 4;
                } else {
                    kerisHandX = lHand.x + 8;
                    kerisHandY = lHand.y + 4;
                }
            }

            drawLightsaberKeris(
                kerisHandX,
                kerisHandY,
                this.facing,
                this.color,
                this.isAttacking,
                now
            );
        }

        // Speed lines trail / Yellow glow for Bujang lunge
        if (this.preset.name === 'Bujang' && this.chargeDashing) {
            this.drawBujangSpecialEffect();
        }

        // Draw Seri whip/selendang in wireframe mode
        if (this.preset.name === 'Seri' && this.isAttacking && this.attackType === 'special') {
            this.drawSeriSpecialEffect();
        }

        c.restore();
    }

    update() {
        // Attack Cooldown
        if (this.attackCooldown > 0) this.attackCooldown--;

        // Stun timer
        if (this.isStunned) {
            this.stunTimer--;
            if (this.stunTimer <= 0) {
                this.isStunned = false;
            }
        }

        // Knockdown timer checks
        if (this.isKnockedDown && this.knockdownTimer > 0) {
            this.knockdownTimer--;
            if (this.knockdownTimer <= 0 && !this.isDead) {
                this.isKnockedDown = false;
                this.consecutiveHits = 0;
            }
        }

        // Physics: position += velocity
        this.position.x += this.velocity.x;
        this.position.y += this.velocity.y;

        // Crouching logic: compress height (only if not dead or knocked down)
        if (this.isCrouching && !this.isDead && !this.isKnockedDown) {
            this.scaleY = 0.65;
        } else {
            this.scaleY = 1.0;
        }

        // Floor Gravity Collision
        const currentFloorLimit = CANVAS_HEIGHT - FLOOR_HEIGHT - this.actualHeight;

        if (this.position.y + this.velocity.y >= currentFloorLimit) {
            this.position.y = currentFloorLimit;
            this.velocity.y = 0;
            // Stop horizontal slide on knockdown landing
            if (this.isKnockedDown || this.isDead) {
                this.velocity.x *= 0.75;
            }
        } else {
            // Apply gravity modified by character mass
            this.velocity.y += gravityBase * this.mass;
        }

        // Horizontal Decay (Friction) when not actively walking
        if (this.velocity.x !== 0 && !this.chargeDashing) {
            const decayFactor = (this.isDead || this.isKnockedDown) ? 0.94 : 0.82;
            this.velocity.x *= decayFactor;
            if (Math.abs(this.velocity.x) < 0.1) this.velocity.x = 0;
        }

        // Charge dashing speed control
        if (this.chargeDashing && !this.isDead && !this.isKnockedDown) {
            // Rapid charge particle emissions
            if (Math.random() < 0.4) {
                particles.push(new Particle({
                    x: this.position.x + this.width / 2,
                    y: this.position.y + this.actualHeight * 0.5,
                    vx: (this.facing === 'right' ? -1 : 1) * (Math.random() * 4 + 2),
                    vy: (Math.random() - 0.5) * 3,
                    color: 'yellow',
                    radius: Math.random() * 3 + 1,
                    decay: 0.04
                }));
            }
        }

        // Wall Bounds boundaries
        if (this.position.x < 0) this.position.x = 0;
        if (this.position.x + this.width > CANVAS_WIDTH) this.position.x = CANVAS_WIDTH - this.width;

        // Set Attack Box Position depending on orientation
        if (this.facing === 'right') {
            this.attackBox.position.x = this.position.x + this.width;
        } else {
            this.attackBox.position.x = this.position.x - this.attackBox.width;
        }
        
        // Attack Box height adjustments (crouch attacks lower down)
        this.attackBox.position.y = this.position.y + this.attackBox.offset.y + (this.isCrouching ? 35 * this.presetScale : 0);

        this.draw();
    }

    attack(type) {
        if (this.attackCooldown > 0 || this.isStunned || this.isKnockedDown || this.isDead) return;

        this.isAttacking = true;
        this.attackType = type;
        
        // Configure attack properties based on type
        let activeFrames = 120; // 120ms attack active duration
        let cooldownFrames = 12;

        if (type === 'light') {
            this.attackBox.width = this.preset.range;
            this.attackBox.height = 40 * this.presetScale;
            this.attackBox.offset.y = 25 * this.presetScale;
            activeFrames = 100;
            cooldownFrames = 8;
        } else if (type === 'heavy') {
            this.attackBox.width = this.preset.range * 1.35;
            this.attackBox.height = 70 * this.presetScale;
            this.attackBox.offset.y = 15 * this.presetScale;
            activeFrames = 220;
            cooldownFrames = 24;
        } else if (type === 'special') {
            // Reset special flag
            this.projectileSpawned = false;
            
            if (this.preset.name === 'Awang') {
                // Fireball stance
                this.attackBox.width = this.preset.range;
                activeFrames = 180;
                cooldownFrames = 30;
            } else if (this.preset.name === 'Seri') {
                // Scarf sweep
                this.attackBox.width = this.preset.range * 2.2; // Huge reach
                this.attackBox.height = 50 * this.presetScale;
                activeFrames = 250;
                cooldownFrames = 40;
            } else if (this.preset.name === 'Bujang') {
                // Charge Dash
                this.chargeDashing = true;
                this.attackBox.width = this.preset.range;
                activeFrames = 200;
                cooldownFrames = 35;
                // Move player at high velocity
                const dir = this.facing === 'right' ? 1 : -1;
                this.velocity.x = dir * 21;
            } else if (this.preset.name === 'Sang Saka') {
                // Close command grab
                this.attackBox.width = 45; // very short range
                this.attackBox.height = 100 * this.presetScale;
                this.attackBox.offset.y = 20 * this.presetScale;
                activeFrames = 220;
                cooldownFrames = 45;
            }
        }

        // Timer to reset attack state
        setTimeout(() => {
            this.isAttacking = false;
            this.chargeDashing = false;
        }, activeFrames);

        this.attackCooldown = cooldownFrames;
    }

    takeDamage(amount, stunTime, breakBlock = false) {
        if (this.isKnockedDown || this.isDead) return;

        let dmg = amount;
        let isBlocked = false;

        // Check blocking direction: block is triggered by holding opposite horizontal key
        if (this.isBlocking && !breakBlock) {
            isBlocked = true;
            dmg = Math.round(amount * 0.15); // Take 15% chip damage only
        }

        this.health -= dmg;
        if (this.health < 0) this.health = 0;

        // Spark effect
        const sparkColor = isBlocked ? 'cyan' : this.color;
        const sparkCount = isBlocked ? 6 : 15;
        const impactX = this.facing === 'right' ? this.position.x : this.position.x + this.width;
        
        for (let i = 0; i < sparkCount; i++) {
            particles.push(new Particle({
                x: impactX,
                y: this.position.y + this.actualHeight * 0.4 + (Math.random() - 0.5) * 40,
                vx: (this.facing === 'right' ? 1 : -1) * (Math.random() * 6 + 2) + (Math.random() - 0.5) * 2,
                vy: (Math.random() - 0.5) * 6 - 2,
                color: sparkColor,
                radius: Math.random() * 4 + 1.5,
                decay: Math.random() * 0.02 + 0.02
            }));
        }

        if (isBlocked) {
            // Knockback on block
            const dir = this.facing === 'right' ? -1 : 1;
            this.velocity.x = dir * 4;
            triggerHitstop(3); // Minor freeze
            if (typeof PendekarAudio !== 'undefined') PendekarAudio.playSfx('block');
            if (typeof triggerHaptic === 'function') triggerHaptic(18);
            
            this.consecutiveHits = 0; // Reset combos on block
            spawnFloatingText(impactX, this.position.y + 20, 'ADANG!', 'cyan');
        } else {
            this.consecutiveHits++;
            
            // Check knockdown triggers: 3 hits OR hit by a heavy/special attack OR health <= 0
            const shouldKnockdown = this.consecutiveHits >= 3 || this.attackType === 'heavy' || this.attackType === 'special' || this.health <= 0;
            
            if (this.health <= 0) {
                this.isDead = true;
                this.isStunned = false;
                this.isAttacking = false;
                this.chargeDashing = false;
                
                // KO Flying Arc
                const dir = this.facing === 'right' ? -1 : 1;
                this.velocity.x = dir * 8;
                this.velocity.y = -11;
                
                triggerHitstop(15); // Long dramatic freeze on KO
                triggerScreenShake(15, 400);
                if (typeof PendekarAudio !== 'undefined') PendekarAudio.playSfx('ko');
                if (typeof triggerHaptic === 'function') triggerHaptic([60, 40, 120]);
            } else if (shouldKnockdown) {
                this.isKnockedDown = true;
                this.knockdownTimer = 75; // Stand up after 1.25s
                this.isStunned = false;
                this.isAttacking = false;
                this.chargeDashing = false;
                
                // Knockdown Flying Arc
                const dir = this.facing === 'right' ? -1 : 1;
                this.velocity.x = dir * 9.5;
                this.velocity.y = -9.5;
                
                spawnFloatingText(impactX, this.position.y, 'JATUH!', 'yellow');
                
                triggerHitstop(6);
                triggerScreenShake(10, 250);
                if (typeof PendekarAudio !== 'undefined') PendekarAudio.playSfx('heavyHit');
                if (typeof triggerHaptic === 'function') triggerHaptic([35, 20, 45]);
            } else {
                // Hitstun state
                this.isStunned = true;
                this.stunTimer = stunTime || 20;
                this.isAttacking = false;
                this.chargeDashing = false;

                // Knockback on damage
                const dir = this.facing === 'right' ? -1 : 1;
                this.velocity.x = dir * (amount * 0.7);
                this.velocity.y = -2; // slight pop up

                triggerHitstop(7); // Impact weight freeze
                triggerScreenShake(8, 200);
                if (typeof PendekarAudio !== 'undefined') PendekarAudio.playSfx('lightHit');
                if (typeof triggerHaptic === 'function') triggerHaptic(22);
            }

            // Spawn floating damage text
            spawnFloatingText(impactX, this.position.y + 20, `-${dmg}`, '#ff3333');
        }
    }
}

// ================= INPUT SYSTEM & KEYBOARD CAPTURING =================

window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    
    // Global ESC to pause
    if (e.key === 'Escape') {
        if (gameActive) {
            if (isPaused) resumeGame();
            else pauseGame();
        }
        return;
    }

    if (!gameActive || isPaused) return;

    keysPressed[key] = true;

    // Track input history for combos
    const now = Date.now();

    // PLAYER 1 KEYS
    if (['w', 'a', 's', 'd', 'f', 'g', 'r'].includes(key)) {
        p1InputHistory.push({ key, time: now });
        if (p1InputHistory.length > 8) p1InputHistory.shift();
        checkComboP1();
        updateKeyLogUI('p1KeyLog', p1InputHistory);
    }

    // PLAYER 2 KEYS (Only in VS mode)
    if (gameMode === 'vs') {
        if (['arrowup', 'arrowleft', 'arrowdown', 'arrowright', 'k', 'l', 'i'].includes(key)) {
            p2InputHistory.push({ key, time: now });
            if (p2InputHistory.length > 8) p2InputHistory.shift();
            checkComboP2();
            updateKeyLogUI('p2KeyLog', p2InputHistory);
        }
    }
});

window.addEventListener('keyup', (e) => {
    const key = e.key.toLowerCase();
    keysPressed[key] = false;
});

function updateKeyLogUI(elementId, history) {
    const container = document.getElementById(elementId);
    if (!container) return;
    container.innerHTML = '';
    
    const maxVisible = 6;
    const items = history.slice(-maxVisible);
    
    items.forEach(input => {
        const span = document.createElement('span');
        span.className = 'key-badge';
        
        let label = input.key;
        if (label === 'arrowup') label = 'â–²';
        else if (label === 'arrowdown') label = 'â–¼';
        else if (label === 'arrowleft') label = 'â—€';
        else if (label === 'arrowright') label = 'â–¶';
        else if (label === ' ') label = 'SPC';
        
        span.innerText = label;
        container.appendChild(span);
    });
}

// Clear outdated inputs in key queues
function cleanOldInputs() {
    const now = Date.now();
    
    while(p1InputHistory.length > 0 && now - p1InputHistory[0].time > INPUT_TIMEOUT) {
        p1InputHistory.shift();
        updateKeyLogUI('p1KeyLog', p1InputHistory);
    }

    while(p2InputHistory.length > 0 && now - p2InputHistory[0].time > INPUT_TIMEOUT) {
        p2InputHistory.shift();
        updateKeyLogUI('p2KeyLog', p2InputHistory);
    }
}

// Combo Sequence Decoders
function checkComboP1() {
    if (!player1 || player1.isStunned || player1.isKnockedDown || player1.isDead || player1.attackCooldown > 0) return;

    const sequence = p1InputHistory.map(h => h.key).join('');
    
    // 1. QCF (Quarter Circle Forward): Down, Down+Right, Right + Attack (s, d, f)
    if (sequence.includes('sdf') || sequence.includes('sf')) {
        if (player1.preset.name === 'Awang') {
            player1.attack('special');
            showComboFeedback('p1ComboText', 'TEBASAN AWANG!');
            p1InputHistory.length = 0; // Clear buffer
        }
    } 
    // 2. QCB (Quarter Circle Backward): Down, Down+Left, Left + Attack (s, a, f)
    else if (sequence.includes('saf') || sequence.includes('sf')) {
        if (player1.preset.name === 'Seri') {
            player1.attack('special');
            showComboFeedback('p1ComboText', 'SAMBAR SERI!');
            p1InputHistory.length = 0;
        }
    } 
    // 3. Double Down: Down, Down + Kick (s, s, g)
    else if (sequence.includes('ssg') || sequence.includes('sg')) {
        if (player1.preset.name === 'Sang Saka') {
            player1.attack('special');
            showComboFeedback('p1ComboText', 'SAMBAR SAKA!');
            p1InputHistory.length = 0;
        }
    }
    // 4. Forward, Forward + Kick (d, d, g if facing right / a, a, g if facing left)
    const fwdKeyP1 = player1.facing === 'right' ? 'd' : 'a';
    if (sequence.includes(fwdKeyP1 + fwdKeyP1 + 'g') && player1.preset.name === 'Bujang') {
        player1.attack('special');
        showComboFeedback('p1ComboText', 'LARIAN BUJANG!');
        p1InputHistory.length = 0;
    }
}

function checkComboP2() {
    if (!player2 || player2.isStunned || player2.isKnockedDown || player2.isDead || player2.attackCooldown > 0) return;

    const sequence = p2InputHistory.map(h => h.key).join('');
    
    // Arrow combinations
    const down = 'arrowdown';
    const right = 'arrowright';
    const left = 'arrowleft';
    
    // QCF: Down, Right + K (Light Attack)
    if ((sequence.includes(down + right + 'k') || sequence.includes(down + 'k')) && player2.preset.name === 'Awang') {
        player2.attack('special');
        showComboFeedback('p2ComboText', 'TEBASAN AWANG!');
        p2InputHistory.length = 0;
    }
    // QCB: Down, Left + K (Light Attack)
    else if ((sequence.includes(down + left + 'k') || sequence.includes(down + 'k')) && player2.preset.name === 'Seri') {
        player2.attack('special');
        showComboFeedback('p2ComboText', 'SAMBAR SERI!');
        p2InputHistory.length = 0;
    }
    // Double Down + L (Heavy Attack)
    else if (sequence.includes(down + down + 'l') && player2.preset.name === 'Sang Saka') {
        player2.attack('special');
        showComboFeedback('p2ComboText', 'SAMBAR SAKA!');
        p2InputHistory.length = 0;
    }
    // Forward, Forward + Kick (right, right, l if facing right / left, left, l if facing left)
    const fwdKeyP2 = player2.facing === 'right' ? right : left;
    if (sequence.includes(fwdKeyP2 + fwdKeyP2 + 'l') && player2.preset.name === 'Bujang') {
        player2.attack('special');
        showComboFeedback('p2ComboText', 'LARIAN BUJANG!');
        p2InputHistory.length = 0;
    }
}

function showComboFeedback(elementId, comboName) {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.innerText = comboName;
    el.classList.add('active');
    setTimeout(() => {
        el.classList.remove('active');
    }, 1200);
}

// ================= MOVEMENT & ACTION UPDATER (CONTROLS) =================

function processInputs() {
    if (!player1 || !player2 || !gameActive || isPaused) return;

    cleanOldInputs();

    // ------------------ PLAYER 1 MOVEMENT ------------------
    if (!player1.isStunned && !player1.isKnockedDown && !player1.isDead) {
        // Horizontal Movement
        player1.velocity.x = 0;
        
        // Crouch State
        player1.isCrouching = keysPressed['s'] === true;

        if (keysPressed['d']) {
            player1.velocity.x = player1.speed;
            player1.facing = 'right';
        } else if (keysPressed['a']) {
            player1.velocity.x = -player1.speed;
            player1.facing = 'left';
        }

        // Blocking: Block if holding direction away from opponent OR mobile Block button
        const isP2RightOfP1 = player2.position.x > player1.position.x;
        if (keysPressed['block'] || (isP2RightOfP1 && keysPressed['a']) || (!isP2RightOfP1 && keysPressed['d'])) {
            player1.isBlocking = true;
        } else {
            player1.isBlocking = false;
        }

        // Jump
        const currentFloorLimit = CANVAS_HEIGHT - FLOOR_HEIGHT - player1.actualHeight;
        if (keysPressed['w'] && player1.position.y === currentFloorLimit && player1.velocity.y === 0) {
            player1.velocity.y = -18.5; // Jump strength
            if (typeof PendekarAudio !== 'undefined') PendekarAudio.playSfx('jump');
        }

        // Normal attacks
        if (keysPressed['f']) {
            player1.attack('light');
            if (typeof PendekarAudio !== 'undefined') PendekarAudio.playSfx('swing');
            keysPressed['f'] = false; // Trigger once per press
        } else if (keysPressed['g']) {
            player1.attack('heavy');
            if (typeof PendekarAudio !== 'undefined') PendekarAudio.playSfx('heavySwing');
            keysPressed['g'] = false;
        } else if (keysPressed['r']) {
            // Quick easy shortcut special
            player1.attack('special');
            if (typeof PendekarAudio !== 'undefined') PendekarAudio.playSfx('special');
            if (typeof triggerHaptic === 'function') triggerHaptic([20, 15, 30]);
            const pName = player1.preset.name === 'Awang' ? 'TEBASAN AWANG!' : 
                          player1.preset.name === 'Seri' ? 'SAMBAR SERI!' : 
                          player1.preset.name === 'Bujang' ? 'LARIAN BUJANG!' : 'SAMBAR SAKA!';
            showComboFeedback('p1ComboText', pName);
            keysPressed['r'] = false;
        }
    }

    // ------------------ PLAYER 2 MOVEMENT ------------------
    if (gameMode === 'vs') {
        if (!player2.isStunned && !player2.isKnockedDown && !player2.isDead) {
            player2.velocity.x = 0;
            player2.isCrouching = keysPressed['arrowdown'] === true;

            if (keysPressed['arrowright']) {
                player2.velocity.x = player2.speed;
                player2.facing = 'right';
            } else if (keysPressed['arrowleft']) {
                player2.velocity.x = -player2.speed;
                player2.facing = 'left';
            }

            // Blocking
            const isP1RightOfP2 = player1.position.x > player2.position.x;
            if (isP1RightOfP2 && keysPressed['arrowleft']) {
                player2.isBlocking = true;
            } else if (!isP1RightOfP2 && keysPressed['arrowright']) {
                player2.isBlocking = true;
            } else {
                player2.isBlocking = false;
            }

            // Jump
            const currentFloorLimit = CANVAS_HEIGHT - FLOOR_HEIGHT - player2.actualHeight;
            if (keysPressed['arrowup'] && player2.position.y === currentFloorLimit && player2.velocity.y === 0) {
                player2.velocity.y = -18.5;
            }

            // Normal attacks
            if (keysPressed['k']) {
                player2.attack('light');
                keysPressed['k'] = false;
            } else if (keysPressed['l']) {
                player2.attack('heavy');
                keysPressed['l'] = false;
            } else if (keysPressed['i']) {
                player2.attack('special');
                const pName = player2.preset.name === 'Awang' ? 'TEBASAN AWANG!' :
                              player2.preset.name === 'Seri' ? 'SAMBAR SERI!' : 
                              player2.preset.name === 'Bujang' ? 'LARIAN BUJANG!' : 'SAMBAR SAKA!';
                showComboFeedback('p2ComboText', pName);
                keysPressed['i'] = false;
            }
        }
    } else {
        // CPU AI Mode
        updateCPUAI();
    }
}

// ================= SIMPLE CPU AI AGENT =================

let cpuActionTimer = 0;

function updateCPUAI() {
    if (!player2 || player2.isStunned || player2.isKnockedDown || player2.isDead || !gameActive || isPaused) return;

    cpuActionTimer++;

    const distance = Math.abs((player2.position.x + player2.width/2) - (player1.position.x + player1.width/2));
    const isP1Left = player1.position.x < player2.position.x;
    
    // Set facing direction
    player2.facing = isP1Left ? 'left' : 'right';
    player2.velocity.x = 0;

    // React to Player 1's attacks (Block Percentage)
    if (player1.isAttacking && distance < 180 && cpuActionTimer % 10 === 0) {
        const blockChance = 0.55; // 55% chance to block
        if (Math.random() < blockChance) {
            player2.isBlocking = true;
            if (Math.random() < 0.4) {
                player2.isCrouching = true; // Crouch block
            }
            return; // Stay blocking
        }
    } else {
        player2.isBlocking = false;
        player2.isCrouching = false;
    }

    // AI States depending on distance
    if (distance > 250) {
        // Move towards Player 1
        const dir = isP1Left ? -1 : 1;
        player2.velocity.x = dir * player2.speed * 0.7; // Walk speed

        // High range projectile attacks
        if (cpuActionTimer % 90 === 0 && Math.random() < 0.4) {
            if (player2.preset.name === 'Awang') {
                player2.attack('special');
                showComboFeedback('p2ComboText', 'TEBASAN AWANG!');
            }
        }
    } else if (distance > 80 && distance <= 250) {
        // Mid range behavior: walk, jump or special
        if (cpuActionTimer % 60 === 0) {
            const roll = Math.random();
            if (roll < 0.3) {
                // Jump in
                const currentFloorLimit = CANVAS_HEIGHT - FLOOR_HEIGHT - player2.actualHeight;
                if (player2.position.y === currentFloorLimit) {
                    player2.velocity.y = -17;
                    player2.velocity.x = (isP1Left ? -1 : 1) * player2.speed;
                }
            } else if (roll < 0.65) {
                // Special attacks
                if (player2.preset.name === 'Seri') {
                    player2.attack('special');
                    showComboFeedback('p2ComboText', 'SAMBAR SERI!');
                } else if (player2.preset.name === 'Bujang') {
                    player2.attack('special');
                    showComboFeedback('p2ComboText', 'LARIAN BUJANG!');
                }
            } else {
                // Just keep walking in
                const dir = isP1Left ? -1 : 1;
                player2.velocity.x = dir * player2.speed;
            }
        }
    } else {
        // Close Range! Attack or Grab
        if (cpuActionTimer % 25 === 0) {
            const roll = Math.random();
            if (roll < 0.5) {
                player2.attack('light');
            } else if (roll < 0.8) {
                player2.attack('heavy');
            } else {
                // Sang Saka Grab AI
                if (player2.preset.name === 'Sang Saka') {
                    player2.attack('special');
                    showComboFeedback('p2ComboText', 'SAMBAR SAKA!');
                } else {
                    player2.attack('light');
                }
            }
        }
    }
}

// ================= SHAKE & HITSTOP =================

function triggerScreenShake(intensity, duration) {
    shakeIntensity = intensity;
    shakeTimer = duration;
}

function triggerHitstop(frames) {
    hitstopFrames = frames;
}

function applyScreenShakeEffect() {
    if (shakeTimer > 0) {
        const dx = (Math.random() - 0.5) * shakeIntensity;
        const dy = (Math.random() - 0.5) * shakeIntensity;
        canvas.style.transform = `translate(${dx}px, ${dy}px)`;
        shakeTimer -= 16.67; // subtract time elapsed
    } else {
        canvas.style.transform = 'translate(0px, 0px)';
    }
}

// ================= COLLISION LOGIC (AABB) =================

function checkAABBCollision(rect1, rect2) {
    return (
        rect1.x < rect2.x + rect2.width &&
        rect1.x + rect1.width > rect2.x &&
        rect1.y < rect2.y + rect2.height &&
        rect1.y + rect1.height > rect2.y
    );
}

function checkCombatCollisions() {
    if (!player1 || !player2 || !gameActive || isPaused) return;

    // ------------------ PLAYER 1 ATTACK ------------------
    if (player1.isAttacking && !player1.isStunned) {
        // Map current attack box variables
        const aBox = {
            x: player1.attackBox.position.x,
            y: player1.attackBox.position.y,
            width: player1.attackBox.width,
            height: player1.attackBox.height
        };
        const hBox = player2.hurtBox;

        if (checkAABBCollision(aBox, hBox)) {
            // Register hit (temporarily turn off attacking so we don't trigger damage multiple times in one swing)
            player1.isAttacking = false;
            
            let dmg = player1.baseDamage;
            let stun = 24;
            let unblockable = false;

            if (player1.attackType === 'light') {
                dmg = Math.round(player1.baseDamage * 0.7);
                stun = 18;
            } else if (player1.attackType === 'heavy') {
                dmg = Math.round(player1.baseDamage * 1.35);
                stun = 30;
            } else if (player1.attackType === 'special') {
                if (player1.preset.name === 'Awang') {
                    // Fireball is separate, but direct sword push does some damage
                    dmg = Math.round(player1.baseDamage * 0.4);
                } else if (player1.preset.name === 'Seri') {
                    dmg = Math.round(player1.baseDamage * 1.2);
                    stun = 35;
                } else if (player1.preset.name === 'Bujang') {
                    dmg = Math.round(player1.baseDamage * 1.5);
                    stun = 40;
                    unblockable = true; // Larian Kuning breaks blocks!
                } else if (player1.preset.name === 'Sang Saka') {
                    dmg = Math.round(player1.baseDamage * 1.8);
                    stun = 50;
                    unblockable = true; // Command grab is unblockable!
                }
            }

            player2.takeDamage(dmg, stun, unblockable);
            updateHUDHealth();
        }
    }

    // ------------------ PLAYER 1 PROJECTILE SPAWN ------------------
    if (player1.isAttacking && player1.attackType === 'special' && player1.preset.name === 'Awang' && !player1.projectileSpawned) {
        player1.projectileSpawned = true;
        const dir = player1.facing === 'right' ? 1 : -1;
        projectiles.push(new Projectile({
            x: player1.position.x + (player1.facing === 'right' ? player1.width + 10 : -20),
            y: player1.position.y + player1.actualHeight * 0.28,
            vx: dir * 13,
            color: player1.color,
            owner: 'p1',
            damage: 8
        }));
    }

    // ------------------ PLAYER 2 ATTACK ------------------
    if (player2.isAttacking && !player2.isStunned) {
        const aBox = {
            x: player2.attackBox.position.x,
            y: player2.attackBox.position.y,
            width: player2.attackBox.width,
            height: player2.attackBox.height
        };
        const hBox = player1.hurtBox;

        if (checkAABBCollision(aBox, hBox)) {
            player2.isAttacking = false;
            
            let dmg = player2.baseDamage;
            let stun = 24;
            let unblockable = false;

            if (player2.attackType === 'light') {
                dmg = Math.round(player2.baseDamage * 0.7);
                stun = 18;
            } else if (player2.attackType === 'heavy') {
                dmg = Math.round(player2.baseDamage * 1.35);
                stun = 30;
            } else if (player2.attackType === 'special') {
                if (player2.preset.name === 'Awang') {
                    dmg = Math.round(player2.baseDamage * 0.4);
                } else if (player2.preset.name === 'Seri') {
                    dmg = Math.round(player2.baseDamage * 1.2);
                    stun = 35;
                } else if (player2.preset.name === 'Bujang') {
                    dmg = Math.round(player2.baseDamage * 1.5);
                    stun = 40;
                    unblockable = true;
                } else if (player2.preset.name === 'Sang Saka') {
                    dmg = Math.round(player2.baseDamage * 1.8);
                    stun = 50;
                    unblockable = true;
                }
            }

            player1.takeDamage(dmg, stun, unblockable);
            updateHUDHealth();
        }
    }

    // ------------------ PLAYER 2 PROJECTILE SPAWN ------------------
    if (player2.isAttacking && player2.attackType === 'special' && player2.preset.name === 'Awang' && !player2.projectileSpawned) {
        player2.projectileSpawned = true;
        const dir = player2.facing === 'right' ? 1 : -1;
        projectiles.push(new Projectile({
            x: player2.position.x + (player2.facing === 'right' ? player2.width + 10 : -20),
            y: player2.position.y + player2.actualHeight * 0.28,
            vx: dir * 13,
            color: player2.color,
            owner: 'p2',
            damage: 8
        }));
    }

    // ------------------ PROJECTILE COLLISIONS ------------------
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const proj = projectiles[i];
        proj.update();

        // Bounds check
        if (proj.x < 0 || proj.x > CANVAS_WIDTH) {
            projectiles.splice(i, 1);
            continue;
        }

        // Check character collision
        const pBox = { x: proj.x - proj.radius, y: proj.y - proj.radius, width: proj.radius * 2, height: proj.radius * 2 };
        
        if (proj.owner === 'p1') {
            if (checkAABBCollision(pBox, player2.hurtBox)) {
                player2.takeDamage(proj.damage, 20);
                updateHUDHealth();
                projectiles.splice(i, 1);
            }
        } else {
            if (checkAABBCollision(pBox, player1.hurtBox)) {
                player1.takeDamage(proj.damage, 20);
                updateHUDHealth();
                projectiles.splice(i, 1);
            }
        }
    }
}

// Push characters apart if colliding
function checkBodyCollisions() {
    if (!player1 || !player2) return;
    
    const h1 = player1.hurtBox;
    const h2 = player2.hurtBox;
    
    if (checkAABBCollision(h1, h2)) {
        // Overlap amount
        const overlapX = Math.min(h1.x + h1.width, h2.x + h2.width) - Math.max(h1.x, h2.x);
        
        // Push both characters equally back
        const p1Left = player1.position.x < player2.position.x;
        const dir = p1Left ? -1 : 1;
        
        player1.position.x += dir * (overlapX / 2);
        player2.position.x -= dir * (overlapX / 2);
    }
}

// HUD Health Update
function updateHUDHealth() {
    const p1Fill = document.getElementById('p1HealthBar');
    const p1Catch = document.getElementById('p1HealthCatchup');
    const p2Fill = document.getElementById('p2HealthBar');
    const p2Catch = document.getElementById('p2HealthCatchup');

    const p1Pct = (player1.health / player1.maxHealth) * 100;
    const p2Pct = (player2.health / player2.maxHealth) * 100;

    p1Fill.style.width = p1Pct + '%';
    p2Fill.style.width = p2Pct + '%';

    // Delayed catch up
    setTimeout(() => {
        p1Catch.style.width = p1Pct + '%';
        p2Catch.style.width = p2Pct + '%';
    }, 600);
}

// ================= GAME ENGINE INITIALIZER & LOOP =================

function initGame() {
    const p1Norm = normalizeCharKey(p1Char);
    const p2Norm = normalizeCharKey(p2Char);
    const p1Data = CHARACTER_PRESETS[p1Norm] || CHARACTER_PRESETS.awang;
    const p2Data = CHARACTER_PRESETS[p2Norm] || CHARACTER_PRESETS.bujang;

    player1 = new Sprite({
        position: { x: 180, y: 100 },
        velocity: { x: 0, y: 0 },
        color: p1Data.color,
        characterPreset: p1Data,
        isP2: false
    });

    player2 = new Sprite({
        position: { x: CANVAS_WIDTH - 180 - (p2Data.name === 'Sang Saka' ? 65 : 50), y: 100 },
        velocity: { x: 0, y: 0 },
        color: p2Data.color,
        characterPreset: p2Data,
        isP2: true
    });

    projectiles = [];
    particles = [];
    p1InputHistory.length = 0;
    p2InputHistory.length = 0;
    updateKeyLogUI('p1KeyLog', p1InputHistory);
    updateKeyLogUI('p2KeyLog', p2InputHistory);

    updateHUDHealth();
    
    // Set Names on HUD
    document.getElementById('hudP1Name').innerText = currentPlayerName;
    document.getElementById('hudP1Char').innerText = p1Data.name;
    document.getElementById('hudP2Name').innerText = gameMode === 'sp' ? 'CPU' : 'Player 2';
    document.getElementById('hudP2Char').innerText = p2Data.name;

    updateHUDWins();
}

function updateHUDWins() {
    const p1Dots = document.querySelectorAll('#p1Wins .round-win-dot');
    const p2Dots = document.querySelectorAll('#p2Wins .round-win-dot');

    p1Dots.forEach((dot, idx) => {
        if (idx < p1Wins) dot.classList.add('active');
        else dot.classList.remove('active');
    });

    p2Dots.forEach((dot, idx) => {
        if (idx < p2Wins) dot.classList.add('active');
        else dot.classList.remove('active');
    });
}

function announce(msg, duration = 1500) {
    const el = document.getElementById('announcerMessage');
    el.innerText = msg;
    el.classList.add('active');
    setTimeout(() => {
        el.classList.remove('active');
    }, duration);
}

// Start Game Loop
function startGame() {
    p1Wins = 0;
    p2Wins = 0;
    roundNumber = 1;
    gameActive = true;
    isPaused = false;
    
    // Load character-specific home stage background from background folder
    loadStageBackground(p1Char);
    if (typeof updateTouchSpecialButton === 'function') {
        updateTouchSpecialButton(p1Char);
    }
    
    showScreen('gamePlayScreen');
    startRound();
    
    // Start drawing loop
    requestAnimationFrame(gameLoop);
}

function startRound() {
    roundTime = 99;
    roundOver = false;
    document.getElementById('roundTimerText').innerText = roundTime;
    document.getElementById('roundNumberText').innerText = `ROUND ${roundNumber}`;
    
    initGame();
    announce(`PUSINGAN ${roundNumber}`, 1000);
    
    setTimeout(() => {
        announce('MULAKAN!', 800);
        startTimer();
    }, 1200);
}

function startTimer() {
    if (timerId) clearInterval(timerId);
    timerId = setInterval(() => {
        if (isPaused || !gameActive) return;
        
        roundTime--;
        document.getElementById('roundTimerText').innerText = roundTime;

        if (roundTime <= 0) {
            clearInterval(timerId);
            evaluateRoundEnd(true); // timeout
        }
    }, 1000);
}

function evaluateRoundEnd(isTimeout = false) {
    if (roundOver) return;
    roundOver = true;

    if (timerId) clearInterval(timerId);
    
    let roundWinner = null;
    let winReason = '';

    if (isTimeout) {
        if (player1.health > player2.health) {
            roundWinner = 1;
            winReason = 'Kelebihan Hayat';
        } else if (player2.health > player1.health) {
            roundWinner = 2;
            winReason = 'Kelebihan Hayat';
        } else {
            winReason = 'Seri!';
        }
    } else {
        if (player1.health <= 0) {
            roundWinner = 2;
            winReason = 'KO';
        } else if (player2.health <= 0) {
            roundWinner = 1;
            winReason = 'KO';
        }
    }

    if (roundWinner === 1) {
        p1Wins++;
        announce(`${currentPlayerName.toUpperCase()} MENANG!`, 2000);
    } else if (roundWinner === 2) {
        p2Wins++;
        const p2Label = gameMode === 'sp' ? 'CPU' : 'PLAYER 2';
        announce(`${p2Label} MENANG!`, 2000);
    } else {
        announce('SERI!', 2000);
    }

    updateHUDWins();

    setTimeout(() => {
        if (p1Wins >= 2) {
            endMatch(1);
        } else if (p2Wins >= 2) {
            endMatch(2);
        } else {
            roundNumber++;
            startRound();
        }
    }, 2500);
}

async function endMatch(winnerNum) {
    gameActive = false;
    if (timerId) clearInterval(timerId);

    const winnerName = winnerNum === 1 ? currentPlayerName : (gameMode === 'sp' ? 'CPU' : 'Player 2');
    const p2Label = gameMode === 'sp' ? 'CPU' : 'Player 2';
    
    // Populate Results Screen
    document.getElementById('victoryTitle').innerText = `${winnerName.toUpperCase()} MENANG!`;
    document.getElementById('victoryDetails').innerText = `Menang dalam ${roundNumber} pusingan!`;
    document.getElementById('resP1Name').innerText = currentPlayerName;
    document.getElementById('resP1Char').innerText = (CHARACTER_PRESETS[p1Char] || CHARACTER_PRESETS.awang).name;
    document.getElementById('resP2Name').innerText = p2Label;
    document.getElementById('resP2Char').innerText = (CHARACTER_PRESETS[p2Char] || CHARACTER_PRESETS.bujang).name;

    showScreen('gameOverScreen');
    if (typeof PendekarAudio !== 'undefined') PendekarAudio.playSfx('victory');
    if (typeof triggerHaptic === 'function') triggerHaptic([40, 30, 40, 30, 80]);

    // Save match data (localStorage for GitHub Pages + optional SQLite API)
    const matchData = {
        player1: currentPlayerName || 'Pahlawan',
        player2: p2Label,
        char1: (CHARACTER_PRESETS[p1Char] || CHARACTER_PRESETS.awang).name,
        char2: (CHARACTER_PRESETS[p2Char] || CHARACTER_PRESETS.bujang).name,
        winner: winnerName,
        score1: p1Wins,
        score2: p2Wins
    };

    if (typeof saveMatchLocal === 'function') {
        saveMatchLocal(matchData);
        loadLeaderboardData();
    }

    try {
        await fetch('api.php?action=save_match', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(matchData)
        });
    } catch (err) {
        // Static hosting (GitHub Pages) uses localStorage above
    }
}

function rematch() {
    startGame();
}

function pauseGame() {
    isPaused = true;
    showScreen('pauseScreen');
}

function resumeGame() {
    isPaused = false;
    showScreen('gamePlayScreen');
}

function quitGameToMenu() {
    gameActive = false;
    if (timerId) clearInterval(timerId);
    showScreen('mainMenuScreen');
}

function spawnFloatingText(x, y, text, color) {
    floatingTexts.push({
        x: x,
        y: y,
        text: text,
        color: color,
        alpha: 1.0,
        vy: -1.8,
        decay: 0.015
    });
}

// Primary Render Engine Loop
function gameLoop() {
    if (!gameActive) return;

    requestAnimationFrame(gameLoop);

    // If hitstop is active, freeze frames to emphasize impact weight
    if (hitstopFrames > 0) {
        hitstopFrames--;
        return; 
    }

    // 1. Clear Frame Canvas
    c.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // 2. Draw Parallax Grid Background (Traditional Arena Theme)
    drawArenaBackground();

    // 3. Process Inputs / CPU Decision Logic
    processInputs();

    // 4. Update Physics & Draw Characters
    if (player1 && player2) {
        player1.update();
        player2.update();

        // 5. Collision Checks
        checkCombatCollisions();
        checkBodyCollisions();
        
        // Check KO/Death condition
        if (player1.health <= 0 || player2.health <= 0) {
            evaluateRoundEnd(false);
        }
    }

    // 6. Draw Projectiles & Particles
    projectiles.forEach(proj => proj.draw());
    
    // Draw and prune particles
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.update();
        p.draw();
        if (p.alpha <= 0) {
            particles.splice(i, 1);
        }
    }

    // 6.5 Draw and update floating texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.y += ft.vy;
        ft.alpha -= ft.decay;
        
        c.save();
        c.globalAlpha = ft.alpha;
        c.font = 'bold 20px Orbitron';
        c.fillStyle = ft.color;
        c.shadowBlur = 10;
        c.shadowColor = ft.color;
        c.fillText(ft.text, ft.x, ft.y);
        c.restore();

        if (ft.alpha <= 0) {
            floatingTexts.splice(i, 1);
        }
    }

    // 7. Render Screen Shake
    applyScreenShakeEffect();
}

function drawArenaBackground() {
    const t = Date.now();

    // Draw procedural Malacca stage background based on currentStageId
    // These backgrounds fully cover the canvas, so we don't need stageBgLoaded guard
    switch (currentStageId) {
        case 'pelabuhan': drawBgPelabuhan(t); break;
        case 'istana':    drawBgIstana(t);    break;
        case 'hutan':     drawBgHutan(t);     break;
        case 'masjid':    drawBgMasjid(t);    break;
        default:          drawBgPelabuhan(t); break;
    }

    // If a custom image background is also loaded, overlay it at reduced opacity
    if (stageBgLoaded) {
        c.save();
        c.globalAlpha = 0.25;
        c.drawImage(stageBgImg, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        c.globalAlpha = 1;
        c.restore();
    }

    // Traditional Malay gold border motifs
    c.save();
    const borderPulse = 0.12 + 0.06 * Math.sin(t * 0.002);
    c.strokeStyle = `rgba(255, 200, 60, ${borderPulse})`;
    c.lineWidth = 4;
    // Outer rectangle
    c.beginPath();
    c.moveTo(10, 10);
    c.lineTo(CANVAS_WIDTH - 10, 10);
    c.lineTo(CANVAS_WIDTH - 10, CANVAS_HEIGHT - 10);
    c.lineTo(10, CANVAS_HEIGHT - 10);
    c.closePath();
    c.stroke();
    // Inner corner flourishes
    c.strokeStyle = `rgba(255, 200, 60, ${borderPulse * 1.5})`;
    c.lineWidth = 2;
    const cornerSize = 28;
    // Top-left
    c.beginPath(); c.moveTo(10, 10 + cornerSize); c.lineTo(10, 10); c.lineTo(10 + cornerSize, 10); c.stroke();
    // Top-right
    c.beginPath(); c.moveTo(CANVAS_WIDTH - 10 - cornerSize, 10); c.lineTo(CANVAS_WIDTH - 10, 10); c.lineTo(CANVAS_WIDTH - 10, 10 + cornerSize); c.stroke();
    // Bottom-left
    c.beginPath(); c.moveTo(10, CANVAS_HEIGHT - 10 - cornerSize); c.lineTo(10, CANVAS_HEIGHT - 10); c.lineTo(10 + cornerSize, CANVAS_HEIGHT - 10); c.stroke();
    // Bottom-right
    c.beginPath(); c.moveTo(CANVAS_WIDTH - 10 - cornerSize, CANVAS_HEIGHT - 10); c.lineTo(CANVAS_WIDTH - 10, CANVAS_HEIGHT - 10); c.lineTo(CANVAS_WIDTH - 10, CANVAS_HEIGHT - 10 - cornerSize); c.stroke();
    c.restore();

    // Floor: the procedural backgrounds each draw their own floor,
    // so we only add a transparent overlay + glowing stage line
    c.save();
    c.fillStyle = 'rgba(0, 0, 0, 0.18)';
    c.fillRect(0, CANVAS_HEIGHT - FLOOR_HEIGHT, CANVAS_WIDTH, FLOOR_HEIGHT);

    // Floor surface glowing line â€” golden/amber themed for Malacca
    const floorColors = {
        pelabuhan: '#d4a017', // warm amber â€” dock wood
        istana:    '#d4a017', // golden
        hutan:     '#44bb44', // jungle green
        masjid:    '#c8a000'  // mosque gold
    };
    const floorColor = floorColors[currentStageId] || '#d4a017';
    c.strokeStyle = floorColor;
    c.lineWidth = 3;
    c.shadowBlur = 14;
    c.shadowColor = floorColor;
    c.beginPath();
    c.moveTo(0, CANVAS_HEIGHT - FLOOR_HEIGHT);
    c.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT - FLOOR_HEIGHT);
    c.stroke();
    c.restore();
}


// ==========================================================================
// MOBILE APP ENGINE: TOUCH CONTROLS, SWIPE, AUDIO, HAPTICS, PWA & LEADERBOARD
// ==========================================================================

let lowGraphicsMode = localStorage.getItem('pendekar_low_gfx') === '1';
let soundEnabled = localStorage.getItem('pendekar_sound') !== '0';
let rotateDismissed = false;
let deferredPwaPrompt = null;

// ---------------- 1. HAPTIC FEEDBACK ----------------
function triggerHaptic(pattern) {
    try {
        if (navigator && typeof navigator.vibrate === 'function') {
            navigator.vibrate(pattern);
        }
    } catch (_) {}
}

// ---------------- 2. WEB AUDIO SYNTH (SFX + NUSANTARA BGM) ----------------
const PendekarAudio = (() => {
    let ctx = null;
    let bgmTimer = null;
    let step = 0;
    // Pelog/Slendro-inspired pentatonic frequencies (Hz)
    const melody = [293.66, 329.63, 392.00, 440.00, 523.25, 440.00, 392.00, 329.63];

    function ensureContext() {
        if (!soundEnabled) return null;
        if (!ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;
            ctx = new AudioCtx();
        }
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
        return ctx;
    }

    function playTone(freq, endFreq, duration, type = 'sine', volume = 0.14) {
        const ac = ensureContext();
        if (!ac) return;
        const now = ac.currentTime;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq && endFreq !== freq) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
        }
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + duration);
    }

    function playSfx(name) {
        if (!soundEnabled) return;
        switch (name) {
            case 'swing':
                playTone(520, 190, 0.11, 'sawtooth', 0.08);
                break;
            case 'heavySwing':
                playTone(360, 110, 0.18, 'sawtooth', 0.12);
                break;
            case 'special':
                playTone(260, 880, 0.28, 'sawtooth', 0.13);
                playTone(520, 1040, 0.25, 'triangle', 0.09);
                break;
            case 'lightHit':
                playTone(220, 75, 0.1, 'square', 0.14);
                break;
            case 'heavyHit':
                playTone(160, 42, 0.2, 'sawtooth', 0.18);
                break;
            case 'block':
                playTone(920, 620, 0.09, 'triangle', 0.12);
                break;
            case 'jump':
                playTone(240, 480, 0.12, 'sine', 0.07);
                break;
            case 'ko':
                playTone(130, 35, 0.45, 'sawtooth', 0.22);
                setTimeout(() => playTone(95, 30, 0.5, 'triangle', 0.18), 140);
                break;
            case 'victory':
                [392, 440, 523.25, 659.25].forEach((f, i) => {
                    setTimeout(() => playTone(f, f * 1.01, 0.26, 'triangle', 0.12), i * 110);
                });
                break;
        }
    }

    function startBgm() {
        if (!soundEnabled || bgmTimer) return;
        ensureContext();
        bgmTimer = setInterval(() => {
            if (!soundEnabled || !gameActive || isPaused) return;
            const note = melody[step % melody.length];
            // Soft gamelan metallic chime
            playTone(note, note * 0.995, 0.32, 'triangle', 0.045);
            // Low gong pulse every 4 beats
            if (step % 4 === 0) {
                playTone(98, 82, 0.42, 'sine', 0.06);
            }
            step++;
        }, 380);
    }

    function stopBgm() {
        if (bgmTimer) {
            clearInterval(bgmTimer);
            bgmTimer = null;
        }
    }

    function unlock() {
        ensureContext();
    }

    return { playSfx, startBgm, stopBgm, unlock };
})();

// Unlock audio on first user interaction (iOS Safari / Android Chrome)
['pointerdown', 'touchstart', 'keydown'].forEach((evt) => {
    window.addEventListener(evt, () => PendekarAudio.unlock(), { once: true, passive: true });
});

function updateSoundButtonUI() {
    const btn = document.getElementById('btnSoundToggle');
    if (!btn) return;
    btn.textContent = soundEnabled ? '🔊' : '🔇';
    btn.classList.toggle('is-off', !soundEnabled);
}

function toggleSound() {
    soundEnabled = !soundEnabled;
    localStorage.setItem('pendekar_sound', soundEnabled ? '1' : '0');
    updateSoundButtonUI();
    if (soundEnabled) {
        PendekarAudio.unlock();
        PendekarAudio.playSfx('block');
        if (gameActive) PendekarAudio.startBgm();
    } else {
        PendekarAudio.stopBgm();
    }
}

// ---------------- 3. GRAPHICS QUALITY (LOW-END PHONE MODE) ----------------
function applyGraphicsQuality() {
    document.body.classList.toggle('low-graphics', lowGraphicsMode);
    const btn = document.getElementById('btnGraphicsToggle');
    if (btn) {
        btn.textContent = lowGraphicsMode ? '⚡' : '✨';
        btn.title = lowGraphicsMode ? 'Grafik: Rendah (Lancar)' : 'Grafik: Tinggi';
        btn.classList.toggle('is-off', lowGraphicsMode);
    }
}

function toggleGraphicsQuality() {
    lowGraphicsMode = !lowGraphicsMode;
    localStorage.setItem('pendekar_low_gfx', lowGraphicsMode ? '1' : '0');
    applyGraphicsQuality();
    triggerHaptic(15);
}

// Periodically cap particles in low-graphics mode for smooth mobile FPS
setInterval(() => {
    if (lowGraphicsMode && Array.isArray(particles) && particles.length > 16) {
        particles.splice(0, particles.length - 16);
    }
}, 250);

// ---------------- 4. FULLSCREEN & LANDSCAPE ORIENTATION ----------------
function isTouchDevice() {
    return ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || window.matchMedia('(pointer: coarse)').matches;
}

function updateRotateOverlayVisibility() {
    const overlay = document.getElementById('rotateOverlay');
    if (!overlay) return;
    const isPortrait = window.innerHeight > window.innerWidth;
    const shouldShow = isTouchDevice() && isPortrait && !rotateDismissed && document.body.classList.contains('in-battle');
    overlay.classList.toggle('visible', shouldShow);
    overlay.setAttribute('aria-hidden', shouldShow ? 'false' : 'true');
}

function dismissRotateOverlay() {
    rotateDismissed = true;
    updateRotateOverlayVisibility();
}

async function enterFullscreenLandscape() {
    try {
        const el = document.documentElement;
        if (!document.fullscreenElement) {
            if (el.requestFullscreen) await el.requestFullscreen();
            else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
        }
        if (screen.orientation && screen.orientation.lock) {
            await screen.orientation.lock('landscape').catch(() => {});
        }
    } catch (_) {}
    rotateDismissed = true;
    updateRotateOverlayVisibility();
}

async function toggleFullscreenApp() {
    try {
        if (!document.fullscreenElement) {
            await enterFullscreenLandscape();
        } else {
            if (document.exitFullscreen) await document.exitFullscreen();
            else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        }
    } catch (_) {}
}

window.addEventListener('resize', updateRotateOverlayVisibility);
window.addEventListener('orientationchange', () => {
    if (window.innerWidth > window.innerHeight) rotateDismissed = false;
    setTimeout(updateRotateOverlayVisibility, 150);
});

// ---------------- 5. DYNAMIC 1-TAP SPECIAL BUTTON ----------------
function updateTouchSpecialButton(charKey) {
    const norm = typeof normalizeCharKey === 'function' ? normalizeCharKey(charKey) : 'awang';
    const btn = document.getElementById('touchSpecial');
    const lbl = document.getElementById('touchSpecialLabel');
    if (!btn || !lbl) return;
    const map = {
        awang:    { label: 'TEBASAN', color: '#c040ff' },
        seri:     { label: 'SAMBAR',  color: '#00ff88' },
        bujang:   { label: 'LARIAN',  color: '#ffd700' },
        sangsaka: { label: 'SAKA',    color: '#ff3333' }
    };
    const cfg = map[norm] || map.awang;
    lbl.textContent = cfg.label;
    btn.style.setProperty('--special-color', cfg.color);
}

// ---------------- 6. ADJUSTABLE TOUCH CONTROL SIZE ----------------
const TOUCH_SIZES = ['size-normal', 'size-large', 'size-compact'];
let currentTouchSizeIdx = Math.max(0, TOUCH_SIZES.indexOf(localStorage.getItem('pendekar_ctrl_size') || 'size-normal'));

function applyTouchControlSize() {
    const tc = document.getElementById('touchControls');
    if (!tc) return;
    TOUCH_SIZES.forEach((cls) => tc.classList.remove(cls));
    tc.classList.add(TOUCH_SIZES[currentTouchSizeIdx]);
}

function cycleTouchControlSize() {
    currentTouchSizeIdx = (currentTouchSizeIdx + 1) % TOUCH_SIZES.length;
    localStorage.setItem('pendekar_ctrl_size', TOUCH_SIZES[currentTouchSizeIdx]);
    applyTouchControlSize();
    triggerHaptic(15);
}

// ---------------- 7. VIRTUAL JOYSTICK, ACTION BUTTONS & SWIPE GESTURES ----------------
function initMobileTouchControls() {
    if (isTouchDevice()) {
        document.body.classList.add('is-touch');
    }
    applyTouchControlSize();

    // Virtual Joystick (multi-touch safe)
    const joy = document.getElementById('virtualJoystick');
    const knob = document.getElementById('joystickKnob');
    if (joy && knob) {
        let joyTouchId = null;
        const maxDist = 42;

        const resetJoy = () => {
            joyTouchId = null;
            knob.style.transform = 'translate(0px, 0px)';
            keysPressed['a'] = false;
            keysPressed['d'] = false;
            keysPressed['w'] = false;
            keysPressed['s'] = false;
        };

        const updateJoy = (clientX, clientY) => {
            const rect = joy.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            let dx = clientX - cx;
            let dy = clientY - cy;
            const dist = Math.hypot(dx, dy);
            if (dist > maxDist) {
                dx = (dx / dist) * maxDist;
                dy = (dy / dist) * maxDist;
            }
            knob.style.transform = `translate(${dx}px, ${dy}px)`;

            const dead = 14;
            keysPressed['a'] = dx < -dead;
            keysPressed['d'] = dx > dead;
            keysPressed['w'] = dy < -24;
            keysPressed['s'] = dy > 22;
        };

        joy.addEventListener('touchstart', (e) => {
            e.preventDefault();
            if (joyTouchId !== null) return;
            const t = e.changedTouches[0];
            joyTouchId = t.identifier;
            updateJoy(t.clientX, t.clientY);
        }, { passive: false });

        joy.addEventListener('touchmove', (e) => {
            e.preventDefault();
            for (let i = 0; i < e.changedTouches.length; i++) {
                const t = e.changedTouches[i];
                if (t.identifier === joyTouchId) {
                    updateJoy(t.clientX, t.clientY);
                    break;
                }
            }
        }, { passive: false });

        const endJoy = (e) => {
            for (let i = 0; i < e.changedTouches.length; i++) {
                if (e.changedTouches[i].identifier === joyTouchId) {
                    resetJoy();
                    break;
                }
            }
        };
        joy.addEventListener('touchend', endJoy, { passive: false });
        joy.addEventListener('touchcancel', endJoy, { passive: false });
    }

    // Action Buttons (Light, Heavy, Block, 1-Tap Special)
    const bindActionBtn = (id, keyName, holdable = false) => {
        const el = document.getElementById(id);
        if (!el) return;
        const onDown = (e) => {
            e.preventDefault();
            el.classList.add('pressed');
            keysPressed[keyName] = true;
            triggerHaptic(keyName === 'r' ? [18, 12, 24] : 14);
        };
        const onUp = (e) => {
            e.preventDefault();
            el.classList.remove('pressed');
            if (holdable) keysPressed[keyName] = false;
        };
        el.addEventListener('touchstart', onDown, { passive: false });
        el.addEventListener('touchend', onUp, { passive: false });
        el.addEventListener('touchcancel', onUp, { passive: false });
        el.addEventListener('mousedown', onDown);
        el.addEventListener('mouseup', onUp);
        el.addEventListener('mouseleave', onUp);
    };

    bindActionBtn('touchLight', 'f', false);
    bindActionBtn('touchHeavy', 'g', false);
    bindActionBtn('touchSpecial', 'r', false);
    bindActionBtn('touchBlock', 'block', true);

    // Swipe gestures directly on game canvas (Swipe Up = Jump, Swipe Forward = Dash)
    const cvs = document.getElementById('gameCanvas');
    if (cvs) {
        let sx = 0, sy = 0, st = 0;
        cvs.addEventListener('touchstart', (e) => {
            if (e.touches.length !== 1) return;
            sx = e.touches[0].clientX;
            sy = e.touches[0].clientY;
            st = Date.now();
        }, { passive: true });

        cvs.addEventListener('touchend', (e) => {
            if (!gameActive || isPaused || !player1) return;
            const dt = Date.now() - st;
            if (dt > 350 || e.changedTouches.length === 0) return;
            const dx = e.changedTouches[0].clientX - sx;
            const dy = e.changedTouches[0].clientY - sy;
            if (Math.abs(dy) > 48 && Math.abs(dy) > Math.abs(dx) && dy < 0) {
                // Swipe Up -> Jump
                keysPressed['w'] = true;
                setTimeout(() => { keysPressed['w'] = false; }, 120);
            } else if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) {
                // Swipe Horizontal -> Quick Dash burst
                const dir = dx > 0 ? 1 : -1;
                player1.velocity.x = dir * (player1.speed * 2.4);
                player1.facing = dir > 0 ? 'right' : 'left';
                triggerHaptic(12);
            }
        }, { passive: true });
    }
}

// ---------------- 8. LOCAL LEADERBOARD (GITHUB PAGES STATIC PERSISTENCE) ----------------
const LOCAL_LB_KEY = 'pendekar_leaderboard_v1';

function saveMatchLocal(matchData) {
    try {
        const map = JSON.parse(localStorage.getItem(LOCAL_LB_KEY) || '{}');
        const p1 = matchData.player1 || 'Pahlawan';
        if (!map[p1]) map[p1] = { name: p1, wins: 0, losses: 0, total_matches: 0 };
        map[p1].total_matches += 1;
        if (matchData.winner === p1) map[p1].wins += 1;
        else map[p1].losses += 1;
        localStorage.setItem(LOCAL_LB_KEY, JSON.stringify(map));
    } catch (_) {}
}

function getLocalLeaderboard() {
    try {
        const map = JSON.parse(localStorage.getItem(LOCAL_LB_KEY) || '{}');
        return Object.values(map).sort((a, b) => (b.wins - a.wins) || (b.total_matches - a.total_matches));
    } catch (_) {
        return [];
    }
}

// ---------------- 9. PWA SERVICE WORKER & INSTALL PROMPT ----------------
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPwaPrompt = e;
    const btn = document.getElementById('btnInstallPwa');
    if (btn) btn.style.display = 'inline-flex';
});

async function installPwaApp() {
    if (!deferredPwaPrompt) return;
    deferredPwaPrompt.prompt();
    try { await deferredPwaPrompt.userChoice; } catch (_) {}
    deferredPwaPrompt = null;
    const btn = document.getElementById('btnInstallPwa');
    if (btn) btn.style.display = 'none';
}

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
}

// Initialize Mobile App UI on DOM ready
window.addEventListener('DOMContentLoaded', () => {
    updateSoundButtonUI();
    applyGraphicsQuality();
    initMobileTouchControls();
    updateRotateOverlayVisibility();
});
