/**
 * ============================================================================
 * DRONE DEFENSE SYSTEM - DASHBOARD APPLICATION
 * ============================================================================
 * Author: Kareem-3del
 * Military-grade radar visualization and control system
 * Enhanced with mouse/touch controls
 * ============================================================================
 */

class DroneDefenseSystem {
    constructor() {
        this.canvas = document.getElementById('radarCanvas');
        this.ctx = this.canvas.getContext('2d');

        // Configuration
        this.config = {
            espIP: '192.168.4.1',
            serverIP: window.location.host,
            updateInterval: 100,
            maxDistance: 100,        // 1 meter ultrasonic range
            detectionThreshold: 80
        };

        // State
        this.state = {
            armed: true,
            radarEnabled: true,
            deauthActive: false,
            deauthTarget: null,
            currentAngle: 0,
            sweepDirection: 1,
            objects: [],
            networks: [],
            logs: [],
            radarData: new Array(181).fill(this.config.maxDistance),
            radarHistory: new Array(181).fill(null).map(() => []),  // History for smoothing
            manualMode: false,
            manualAngle: 0,
            // Attack state
            attackMode: 'none',
            attackActive: false,
            attackTarget: null,
            // Radar range (180° servo)
            rangeStart: 0,
            rangeEnd: 180,
            maxAngle: 180,
            rangeSelectMode: 'full',
            isSelectingRange: false,
            rangeSelectionStart: null,
            // System stats
            cpuUsage: 0,
            memUsage: 0,
            signalStrength: 100,
            // Big select mode
            bigSelectMode: false,
            bigSelectDragging: false,
            bigSelectStartAngle: null,
            // Enemy tracking
            markedEnemies: JSON.parse(localStorage.getItem('markedEnemies') || '[]'),
            trackedObjects: []
        };

        // Mouse interaction state
        this.mouse = {
            x: 0,
            y: 0,
            isDown: false,
            isDragging: false,
            hoverAngle: null,
            hoverDistance: null,
            selectedObject: null
        };

        // Animation
        this.animationFrame = null;
        this.lastUpdate = 0;

        // Sound effects
        this.sounds = {
            enabled: true,
            beep: null,
            alert: null,
            scan: null
        };

        // Tooltips
        this.tooltip = null;

        // Context menu
        this.contextMenu = null;

        // Initialize
        this.init();
    }

    async init() {
        this.setupCanvas();
        this.setupEventListeners();
        this.setupMouseControls();
        this.setupContextMenu();
        this.setupTooltip();
        this.setupSounds();
        this.setupServoControl();
        this.setupSpeedControl();
        this.setupAttackControls();
        this.setupRangeControls();
        this.setupBigSelectMode();
        this.setupEnemyPanel();
        this.startAnimation();
        this.startDataPolling();
        this.updateEnemyList();
        this.addLog('info', 'System initialized');
        this.addLog('info', 'Click on radar to point servo');
        this.addLog('info', 'Click on objects to mark as enemy');
    }

    // ========================================================================
    // ENEMY PANEL SETUP
    // ========================================================================
    setupEnemyPanel() {
        document.getElementById('btnClearEnemies')?.addEventListener('click', () => {
            this.clearAllEnemies();
            this.updateEnemyList();
        });
    }

    updateEnemyList() {
        const container = document.getElementById('enemyList');
        if (!container) return;

        if (this.state.markedEnemies.length === 0) {
            container.innerHTML = '<div class="no-enemies">No enemies marked. Click on detected objects to mark them.</div>';
            return;
        }

        container.innerHTML = this.state.markedEnemies.map((enemy, idx) => {
            const timeAgo = this.formatTimeAgo(enemy.time);
            return `
                <div class="enemy-item">
                    <div class="enemy-item-info">
                        <span class="enemy-item-coords">${enemy.angle}° @ ${enemy.distance}cm</span>
                        <span class="enemy-item-time">Marked ${timeAgo}</span>
                    </div>
                    <div class="enemy-item-actions">
                        <button class="btn btn-sm btn-primary" onclick="droneDefense.pointToAngle(${enemy.angle})">Point</button>
                        <button class="btn btn-sm btn-danger" onclick="droneDefense.removeEnemy(${idx})">X</button>
                    </div>
                </div>
            `;
        }).join('');
    }

    removeEnemy(index) {
        this.state.markedEnemies.splice(index, 1);
        localStorage.setItem('markedEnemies', JSON.stringify(this.state.markedEnemies));
        this.updateEnemyList();
        this.addLog('info', 'Enemy removed');
    }

    formatTimeAgo(timestamp) {
        const seconds = Math.floor((Date.now() - timestamp) / 1000);
        if (seconds < 60) return 'just now';
        if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
        if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
        return `${Math.floor(seconds / 86400)}d ago`;
    }

    // ========================================================================
    // CANVAS SETUP - 180° RADAR (semi-circle)
    // ========================================================================
    setupCanvas() {
        const container = this.canvas.parentElement;
        const rect = container.getBoundingClientRect();

        const dpr = window.devicePixelRatio || 1;
        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;
        this.ctx.scale(dpr, dpr);

        this.canvas.style.width = rect.width + 'px';
        this.canvas.style.height = rect.height + 'px';

        // Semi-circle layout (180°)
        this.centerX = rect.width / 2;
        this.centerY = rect.height;
        this.radius = Math.min(rect.width / 2, rect.height) - 20;
    }

    // ========================================================================
    // MOUSE CONTROLS
    // ========================================================================
    setupMouseControls() {
        // Mouse move - track position and show hover effects
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));

        // Mouse down - start drag or click
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));

        // Mouse up - end drag or trigger click
        this.canvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));

        // Mouse leave - reset hover state
        this.canvas.addEventListener('mouseleave', () => this.handleMouseLeave());

        // Click - point servo to clicked angle
        this.canvas.addEventListener('click', (e) => this.handleClick(e));

        // Double click - scan at position
        this.canvas.addEventListener('dblclick', (e) => this.handleDoubleClick(e));

        // Mouse wheel - zoom or adjust sensitivity
        this.canvas.addEventListener('wheel', (e) => this.handleWheel(e));

        // Touch support
        this.canvas.addEventListener('touchstart', (e) => this.handleTouchStart(e));
        this.canvas.addEventListener('touchmove', (e) => this.handleTouchMove(e));
        this.canvas.addEventListener('touchend', (e) => this.handleTouchEnd(e));

        // Change cursor style
        this.canvas.style.cursor = 'crosshair';
    }

    getMouseAngleAndDistance(e) {
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left - this.centerX;
        const y = this.centerY - (e.clientY - rect.top);

        // Calculate angle (0-180 degrees for semi-circle)
        let angle = Math.atan2(y, x) * (180 / Math.PI);
        if (angle < 0) angle = 0;
        if (angle > 180) angle = 180;

        // Calculate distance from center
        const distance = Math.sqrt(x * x + y * y);
        const normalizedDistance = (distance / this.radius) * this.config.maxDistance;

        return {
            angle: Math.round(angle),
            distance: Math.min(Math.round(normalizedDistance), this.config.maxDistance),
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
            inRadar: y >= 0 && distance <= this.radius
        };
    }

    handleMouseMove(e) {
        const pos = this.getMouseAngleAndDistance(e);
        this.mouse.x = pos.x;
        this.mouse.y = pos.y;

        if (pos.inRadar) {
            this.mouse.hoverAngle = pos.angle;
            this.mouse.hoverDistance = pos.distance;
            this.canvas.style.cursor = 'crosshair';

            // Show tooltip
            this.showTooltip(e.clientX, e.clientY, `${pos.angle}° / ${pos.distance}cm`);

            // Check if hovering over a detected object
            this.mouse.selectedObject = this.findObjectAtPosition(pos.angle, pos.distance);
            if (this.mouse.selectedObject) {
                this.canvas.style.cursor = 'pointer';
            }
        } else {
            this.mouse.hoverAngle = null;
            this.mouse.hoverDistance = null;
            this.hideTooltip();
            this.canvas.style.cursor = 'default';
        }

        // Handle dragging
        if (this.mouse.isDown && this.mouse.isDragging && pos.inRadar) {
            this.setServoAngle(pos.angle);
        }

        // Handle range selection
        if (this.state.rangeSelectMode === 'select' && this.state.isSelectingRange && pos.inRadar) {
            this.handleRangeSelection(e);
        }
    }

    handleMouseDown(e) {
        if (e.button === 0) { // Left click
            this.mouse.isDown = true;
            const pos = this.getMouseAngleAndDistance(e);
            if (pos.inRadar) {
                // Check if in range select mode
                if (this.state.rangeSelectMode === 'select') {
                    this.handleRangeSelection(e);
                } else {
                    this.mouse.isDragging = true;
                }
            }
        }
    }

    handleMouseUp(e) {
        // Handle range selection
        if (this.state.rangeSelectMode === 'select' && this.state.isSelectingRange) {
            this.handleRangeSelection(e);
        }
        this.mouse.isDown = false;
        this.mouse.isDragging = false;
    }

    handleMouseLeave() {
        this.mouse.hoverAngle = null;
        this.mouse.hoverDistance = null;
        this.mouse.isDown = false;
        this.mouse.isDragging = false;
        this.hideTooltip();
    }

    handleClick(e) {
        if (e.button !== 0) return; // Only left click

        const pos = this.getMouseAngleAndDistance(e);
        if (!pos.inRadar) return;

        // Check if clicking on a detected object
        const obj = this.findObjectAtPosition(pos.angle, pos.distance);
        if (obj) {
            this.showObjectDetails(obj);
            return;
        }

        // Point servo to clicked angle
        this.pointToAngle(pos.angle);
        this.playSound('beep');
    }

    handleDoubleClick(e) {
        const pos = this.getMouseAngleAndDistance(e);
        if (!pos.inRadar) return;

        // Point and scan at this angle
        this.pointToAngle(pos.angle);
        setTimeout(() => this.singleScan(), 300);
        this.addLog('info', `Quick scan at ${pos.angle}°`);
    }

    handleWheel(e) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -5 : 5;
        if (this.state.manualMode) {
            this.adjustServo(delta);
        }
    }

    // Touch handlers
    handleTouchStart(e) {
        e.preventDefault();
        const touch = e.touches[0];
        this.handleMouseDown({ clientX: touch.clientX, clientY: touch.clientY, button: 0 });
    }

    handleTouchMove(e) {
        e.preventDefault();
        const touch = e.touches[0];
        this.handleMouseMove({ clientX: touch.clientX, clientY: touch.clientY });
    }

    handleTouchEnd(e) {
        this.handleMouseUp({ button: 0 });
    }

    findObjectAtPosition(angle, distance) {
        const tolerance = 15; // degrees and cm
        return this.state.objects.find(obj =>
            Math.abs(obj.angle - angle) < tolerance &&
            Math.abs(obj.distance - distance) < tolerance * 2
        );
    }

    async pointToAngle(angle) {
        // Enable manual mode if not already
        if (!this.state.manualMode) {
            const toggle = document.getElementById('manualModeToggle');
            if (toggle) {
                toggle.checked = true;
                toggle.dispatchEvent(new Event('change'));
            }
        }

        await this.setServoAngle(angle);
    }

    // ========================================================================
    // CONTEXT MENU
    // ========================================================================
    setupContextMenu() {
        // Prevent default context menu
        this.canvas.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            this.showContextMenu(e);
        });

        // Close context menu on click outside
        document.addEventListener('click', (e) => {
            if (this.contextMenu && !this.contextMenu.contains(e.target)) {
                this.hideContextMenu();
            }
        });
    }

    showContextMenu(e) {
        const pos = this.getMouseAngleAndDistance(e);

        // Remove existing menu
        this.hideContextMenu();

        // Create menu
        this.contextMenu = document.createElement('div');
        this.contextMenu.className = 'radar-context-menu';
        this.contextMenu.innerHTML = `
            <div class="context-menu-header">Radar Control</div>
            <div class="context-menu-item" data-action="point">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4zm8.94 3c-.46-4.17-3.77-7.48-7.94-7.94V1h-2v2.06C6.83 3.52 3.52 6.83 3.06 11H1v2h2.06c.46 4.17 3.77 7.48 7.94 7.94V23h2v-2.06c4.17-.46 7.48-3.77 7.94-7.94H23v-2h-2.06zM12 19c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z"/>
                </svg>
                Point to ${pos.angle}°
            </div>
            <div class="context-menu-item" data-action="scan">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/>
                </svg>
                Scan at ${pos.angle}°
            </div>
            <div class="context-menu-item" data-action="sweep">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 14l-5-5 1.41-1.41L12 14.17l7.59-7.59L21 8l-9 9z"/>
                </svg>
                Sweep 0° - 180°
            </div>
            <div class="context-menu-divider"></div>
            <div class="context-menu-item ${this.state.manualMode ? 'active' : ''}" data-action="manual">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M9 11.75c-.69 0-1.25.56-1.25 1.25s.56 1.25 1.25 1.25 1.25-.56 1.25-1.25-.56-1.25-1.25-1.25zm6 0c-.69 0-1.25.56-1.25 1.25s.56 1.25 1.25 1.25 1.25-.56 1.25-1.25-.56-1.25-1.25-1.25zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8 0-.29.02-.58.05-.86 2.36-1.05 4.23-2.98 5.21-5.37C11.07 8.33 14.05 10 17.42 10c.78 0 1.53-.09 2.25-.26.21.71.33 1.47.33 2.26 0 4.41-3.59 8-8 8z"/>
                </svg>
                ${this.state.manualMode ? 'Disable' : 'Enable'} Manual Mode
            </div>
            <div class="context-menu-item" data-action="arm">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8z"/>
                </svg>
                ${this.state.armed ? 'DISARM' : 'ARM'} System
            </div>
            <div class="context-menu-divider"></div>
            <div class="context-menu-item" data-action="wifi">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M1 9l2 2c4.97-4.97 13.03-4.97 18 0l2-2C16.93 2.93 7.08 2.93 1 9zm8 8l3 3 3-3c-1.65-1.66-4.34-1.66-6 0zm-4-4l2 2c2.76-2.76 7.24-2.76 10 0l2-2C15.14 9.14 8.87 9.14 5 13z"/>
                </svg>
                Scan WiFi Networks
            </div>
            <div class="context-menu-item ${this.sounds.enabled ? 'active' : ''}" data-action="sound">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
                </svg>
                Sound ${this.sounds.enabled ? 'ON' : 'OFF'}
            </div>
        `;

        // Position menu
        this.contextMenu.style.left = `${e.clientX}px`;
        this.contextMenu.style.top = `${e.clientY}px`;

        document.body.appendChild(this.contextMenu);

        // Handle menu clicks
        this.contextMenu.querySelectorAll('.context-menu-item').forEach(item => {
            item.addEventListener('click', () => {
                const action = item.dataset.action;
                this.handleContextMenuAction(action, pos);
                this.hideContextMenu();
            });
        });
    }

    hideContextMenu() {
        if (this.contextMenu) {
            this.contextMenu.remove();
            this.contextMenu = null;
        }
    }

    handleContextMenuAction(action, pos) {
        switch (action) {
            case 'point':
                this.pointToAngle(pos.angle);
                break;
            case 'scan':
                this.pointToAngle(pos.angle);
                setTimeout(() => this.singleScan(), 300);
                break;
            case 'sweep':
                this.performFullSweep();
                break;
            case 'manual':
                this.toggleManualMode();
                break;
            case 'arm':
                this.toggleArm();
                break;
            case 'wifi':
                this.scanNetworks();
                break;
            case 'sound':
                this.toggleSound();
                break;
        }
    }

    toggleManualMode() {
        const toggle = document.getElementById('manualModeToggle');
        if (toggle) {
            toggle.checked = !toggle.checked;
            toggle.dispatchEvent(new Event('change'));
        }
    }

    async performFullSweep() {
        this.addLog('info', 'Performing full 180° sweep...');

        // Enable manual mode
        if (!this.state.manualMode) {
            this.toggleManualMode();
        }

        // Sweep from 0 to 180
        for (let angle = 0; angle <= 180; angle += 5) {
            await this.setServoAngle(angle);
            await new Promise(resolve => setTimeout(resolve, 50));
        }

        // Return to center
        await this.setServoAngle(90);
        this.addLog('info', 'Sweep complete');
    }

    // ========================================================================
    // TOOLTIP
    // ========================================================================
    setupTooltip() {
        this.tooltip = document.createElement('div');
        this.tooltip.className = 'radar-tooltip';
        this.tooltip.style.display = 'none';
        document.body.appendChild(this.tooltip);
    }

    showTooltip(x, y, text) {
        if (!this.tooltip) return;
        this.tooltip.textContent = text;
        this.tooltip.style.left = `${x + 15}px`;
        this.tooltip.style.top = `${y - 10}px`;
        this.tooltip.style.display = 'block';
    }

    hideTooltip() {
        if (this.tooltip) {
            this.tooltip.style.display = 'none';
        }
    }

    // ========================================================================
    // SOUNDS
    // ========================================================================
    setupSounds() {
        // Create audio context for sound effects
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            console.log('Audio not available');
        }
        this.attackSoundInterval = null;
    }

    playSound(type) {
        if (!this.sounds.enabled || !this.audioContext) return;

        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        switch (type) {
            case 'beep':
                oscillator.frequency.value = 800;
                gainNode.gain.value = 0.1;
                oscillator.start();
                oscillator.stop(this.audioContext.currentTime + 0.1);
                break;
            case 'alert':
                oscillator.frequency.value = 440;
                gainNode.gain.value = 0.2;
                oscillator.start();
                setTimeout(() => {
                    oscillator.frequency.value = 880;
                }, 100);
                oscillator.stop(this.audioContext.currentTime + 0.3);
                break;
            case 'scan':
                oscillator.frequency.value = 1200;
                gainNode.gain.value = 0.1;
                oscillator.start();
                oscillator.stop(this.audioContext.currentTime + 0.05);
                break;
        }
    }

    startAttackSound() {
        if (!this.sounds.enabled || !this.audioContext) return;
        this.stopAttackSound();

        const playAlarm = () => {
            if (!this.state.attackActive) return;

            const osc = this.audioContext.createOscillator();
            const gain = this.audioContext.createGain();
            osc.connect(gain);
            gain.connect(this.audioContext.destination);

            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(300, this.audioContext.currentTime);
            osc.frequency.linearRampToValueAtTime(600, this.audioContext.currentTime + 0.15);
            gain.gain.setValueAtTime(0.08, this.audioContext.currentTime);
            gain.gain.linearRampToValueAtTime(0, this.audioContext.currentTime + 0.3);

            osc.start();
            osc.stop(this.audioContext.currentTime + 0.3);
        };

        playAlarm();
        this.attackSoundInterval = setInterval(playAlarm, 500);
    }

    stopAttackSound() {
        if (this.attackSoundInterval) {
            clearInterval(this.attackSoundInterval);
            this.attackSoundInterval = null;
        }
    }

    toggleSound() {
        this.sounds.enabled = !this.sounds.enabled;
        this.addLog('info', `Sound ${this.sounds.enabled ? 'enabled' : 'disabled'}`);
        if (!this.sounds.enabled) {
            this.stopAttackSound();
        }
    }

    // ========================================================================
    // OBJECT DETAILS POPUP - WITH ENEMY MARKING
    // ========================================================================
    showObjectDetails(obj) {
        let threatClass = 'low';
        if (obj.distance < 30) threatClass = 'critical';
        else if (obj.distance < 60) threatClass = 'high';
        else if (obj.distance < 100) threatClass = 'medium';

        const isEnemy = this.isMarkedEnemy(obj.angle, obj.distance);

        const modal = document.createElement('div');
        modal.className = 'object-modal';
        modal.innerHTML = `
            <div class="object-modal-content ${isEnemy ? 'enemy-modal' : ''}">
                <div class="object-modal-header threat-${threatClass}">
                    <h3>${isEnemy ? 'ENEMY TARGET' : 'Detected Object'}</h3>
                    <button class="modal-close">&times;</button>
                </div>
                <div class="object-modal-body">
                    <div class="object-detail">
                        <span class="label">Angle:</span>
                        <span class="value">${obj.angle}°</span>
                    </div>
                    <div class="object-detail">
                        <span class="label">Distance:</span>
                        <span class="value">${obj.distance} cm</span>
                    </div>
                    <div class="object-detail">
                        <span class="label">Status:</span>
                        <span class="value">${obj.moving ? 'Moving' : 'Stationary'}</span>
                    </div>
                    <div class="object-detail">
                        <span class="label">Threat Level:</span>
                        <span class="value threat-badge ${threatClass}">${threatClass.toUpperCase()}</span>
                    </div>
                    <div class="object-detail">
                        <span class="label">Classification:</span>
                        <span class="value ${isEnemy ? 'enemy-tag' : 'friendly-tag'}">${isEnemy ? 'ENEMY' : 'UNKNOWN'}</span>
                    </div>
                </div>
                <div class="object-modal-actions">
                    <button class="btn btn-secondary" id="btnTrack">Track</button>
                    <button class="btn btn-primary" id="btnPoint">Point To</button>
                    <button class="btn ${isEnemy ? 'btn-success' : 'btn-danger'}" id="btnMark">
                        ${isEnemy ? 'Unmark Enemy' : 'Mark as ENEMY'}
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // Button handlers
        modal.querySelector('#btnTrack').addEventListener('click', () => {
            this.trackObject(obj.angle);
            modal.remove();
        });
        modal.querySelector('#btnPoint').addEventListener('click', () => {
            this.pointToAngle(obj.angle);
            modal.remove();
        });
        modal.querySelector('#btnMark').addEventListener('click', () => {
            if (isEnemy) {
                this.unmarkEnemy(obj);
            } else {
                this.markAsEnemy(obj);
            }
            modal.remove();
        });

        // Close handlers
        modal.querySelector('.modal-close').addEventListener('click', () => modal.remove());
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });

        this.playSound('beep');
    }

    trackObject(angle) {
        this.addLog('info', `Tracking object at ${angle}°`);
        this.pointToAngle(angle);
        // Close any open modals
        document.querySelectorAll('.object-modal').forEach(m => m.remove());
    }

    // ========================================================================
    // ATTACK CONTROLS
    // ========================================================================
    setupAttackControls() {
        // Attack buttons
        document.getElementById('btnBeaconFlood')?.addEventListener('click', () => this.startAttack('beacon'));
        document.getElementById('btnProbeFlood')?.addEventListener('click', () => this.startAttack('probe'));
        document.getElementById('btnDeauthAll')?.addEventListener('click', () => this.startAttack('deauth_all'));
        document.getElementById('btnCloneAP')?.addEventListener('click', () => this.showCloneModal());
        document.getElementById('btnStopAttack')?.addEventListener('click', () => this.stopAllAttacks());

        // Poll attack status
        setInterval(() => this.fetchAttackStatus(), 1000);
    }

    async startAttack(type) {
        const channel = document.getElementById('attackChannel')?.value || 6;

        if (this.state.attackActive) {
            this.addLog('warning', 'Stop current attack first');
            return;
        }

        let endpoint = '';
        let body = `channel=${channel}`;

        switch (type) {
            case 'beacon':
                endpoint = '/attack/beacon';
                break;
            case 'probe':
                endpoint = '/attack/probe';
                break;
            case 'deauth_all':
                if (!confirm('Deauth ALL detected networks?\n\nWARNING: This affects ALL WiFi in range!')) {
                    return;
                }
                endpoint = '/attack/deauth-all';
                break;
            default:
                return;
        }

        try {
            const response = await fetch(`http://${this.config.espIP}${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: body
            });

            const data = await response.json();

            if (data.status === 'started') {
                this.state.attackMode = type;
                this.state.attackActive = true;
                this.playSound('alert');
                this.addLog('alert', `Attack started: ${this.getAttackName(type)}`);
                this.updateAttackUI();
            }
        } catch (error) {
            this.addLog('alert', 'Failed to start attack');
        }
    }

    showCloneModal() {
        if (this.state.attackActive) {
            this.addLog('warning', 'Stop current attack first');
            return;
        }

        const modal = document.createElement('div');
        modal.className = 'clone-modal';
        modal.innerHTML = `
            <div class="clone-modal-content">
                <h3>Clone Access Point</h3>
                <input type="text" id="cloneSSID" placeholder="Enter SSID to clone" maxlength="32">
                <div class="clone-modal-actions">
                    <button class="btn btn-secondary" id="btnCloneCancel">Cancel</button>
                    <button class="btn btn-primary" id="btnCloneStart">Start Clone</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // Pre-fill with selected network if any
        const ssidInput = modal.querySelector('#cloneSSID');
        if (this.state.networks.length > 0) {
            const droneNet = this.state.networks.find(n => n.isDrone);
            if (droneNet) {
                ssidInput.value = droneNet.ssid;
            }
        }

        modal.querySelector('#btnCloneCancel').addEventListener('click', () => modal.remove());
        modal.querySelector('#btnCloneStart').addEventListener('click', async () => {
            const ssid = ssidInput.value.trim();
            if (!ssid) {
                this.addLog('warning', 'Enter an SSID to clone');
                return;
            }

            const channel = document.getElementById('attackChannel')?.value || 6;

            try {
                const response = await fetch(`http://${this.config.espIP}/attack/clone`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: `ssid=${encodeURIComponent(ssid)}&channel=${channel}`
                });

                const data = await response.json();

                if (data.status === 'started') {
                    this.state.attackMode = 'clone';
                    this.state.attackActive = true;
                    this.state.attackTarget = ssid;
                    this.playSound('alert');
                    this.addLog('alert', `Clone AP started: ${ssid}`);
                    this.updateAttackUI();
                    modal.remove();
                }
            } catch (error) {
                this.addLog('alert', 'Failed to start clone AP');
            }
        });

        ssidInput.focus();
    }

    async stopAllAttacks() {
        try {
            await fetch(`http://${this.config.espIP}/attack/stop`);
            this.state.attackMode = 'none';
            this.state.attackActive = false;
            this.state.attackTarget = null;
            this.addLog('info', 'All attacks stopped');
            this.updateAttackUI();
        } catch (error) {
            this.addLog('alert', 'Failed to stop attacks');
        }
    }

    async fetchAttackStatus() {
        try {
            const response = await fetch(`http://${this.config.espIP}/attack/status`);
            const data = await response.json();

            this.state.attackMode = data.attack || 'none';
            this.state.attackActive = data.active || false;

            if (data.target) this.state.attackTarget = data.target;
            if (data.ssid) this.state.attackTarget = data.ssid;

            this.updateAttackUI();
        } catch (error) {
            // Silent fail
        }
    }

    updateAttackUI() {
        const statusBadge = document.getElementById('attackStatus');
        const modeDisplay = document.getElementById('attackModeStatus');
        const activeName = document.getElementById('activeAttackName');
        const attackButtons = document.querySelectorAll('.btn-attack');

        if (this.state.attackActive) {
            statusBadge?.classList.add('active');
            if (statusBadge) statusBadge.textContent = 'ACTIVE';
            if (modeDisplay) modeDisplay.style.display = 'block';
            if (activeName) {
                let name = this.getAttackName(this.state.attackMode);
                if (this.state.attackTarget) {
                    name += `: ${this.state.attackTarget}`;
                }
                activeName.textContent = name;
            }

            // Highlight active button
            attackButtons.forEach(btn => {
                btn.classList.remove('active');
                if (btn.dataset.attack === this.state.attackMode) {
                    btn.classList.add('active');
                }
            });

            // Add attack mode visual effects
            document.body.classList.add('attack-mode');
            this.ensureAttackOverlay();
            this.startAttackSound();
        } else {
            statusBadge?.classList.remove('active');
            if (statusBadge) statusBadge.textContent = 'IDLE';
            if (modeDisplay) modeDisplay.style.display = 'none';
            attackButtons.forEach(btn => btn.classList.remove('active'));

            // Remove attack mode visual effects
            document.body.classList.remove('attack-mode');
            this.removeAttackOverlay();
            this.stopAttackSound();
        }
    }

    ensureAttackOverlay() {
        if (!document.querySelector('.attack-warning-overlay')) {
            const overlay = document.createElement('div');
            overlay.className = 'attack-warning-overlay';
            document.body.appendChild(overlay);
        }
    }

    removeAttackOverlay() {
        document.querySelector('.attack-warning-overlay')?.remove();
    }

    getAttackName(mode) {
        const names = {
            'none': 'None',
            'deauth': 'Deauth',
            'beacon': 'Beacon Flood',
            'probe': 'Probe Flood',
            'deauth_all': 'Deauth ALL',
            'clone': 'Clone AP'
        };
        return names[mode] || mode;
    }

    // ========================================================================
    // EVENT LISTENERS
    // ========================================================================
    setupEventListeners() {
        window.addEventListener('resize', () => this.setupCanvas());

        document.getElementById('btnArm')?.addEventListener('click', () => this.toggleArm());
        document.getElementById('btnScan')?.addEventListener('click', () => this.scanNetworks());
        document.getElementById('btnStopDeauth')?.addEventListener('click', () => this.stopDeauth());
        document.getElementById('btnClearLog')?.addEventListener('click', () => this.clearLogs());

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            // Escape closes menus
            if (e.key === 'Escape') {
                this.hideContextMenu();
                document.querySelectorAll('.object-modal').forEach(m => m.remove());
            }

            if (e.key === 'a' && e.ctrlKey) {
                e.preventDefault();
                this.toggleArm();
            }
            if (e.key === 's' && e.ctrlKey) {
                e.preventDefault();
                this.scanNetworks();
            }
            if (e.key === 'm' && e.ctrlKey) {
                e.preventDefault();
                this.toggleManualMode();
            }
            if (e.key === ' ' && this.state.manualMode) {
                e.preventDefault();
                this.singleScan();
            }
            if (this.state.manualMode) {
                if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    this.adjustServo(-20);
                }
                if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    this.adjustServo(20);
                }
                // Number keys for quick angles
                if (e.key >= '0' && e.key <= '9') {
                    const angle = parseInt(e.key) * 20;
                    this.setServoAngle(angle);
                }
            }
        });
    }

    // ========================================================================
    // MANUAL SERVO CONTROL
    // ========================================================================
    setupServoControl() {
        const toggle = document.getElementById('manualModeToggle');
        const controlBody = document.getElementById('servoControlBody');
        const slider = document.getElementById('servoSlider');
        const angleDisplay = document.getElementById('manualAngleValue');

        toggle?.addEventListener('change', (e) => {
            this.state.manualMode = e.target.checked;

            if (this.state.manualMode) {
                controlBody?.classList.add('active');
                this.enableServoControls(true);
                this.addLog('info', 'Manual mode ON - Click radar to point');
                this.setRadarMode(false);
            } else {
                controlBody?.classList.remove('active');
                this.enableServoControls(false);
                this.addLog('info', 'Auto sweep resumed');
                this.setRadarMode(true);
            }
        });

        slider?.addEventListener('input', (e) => {
            const angle = parseInt(e.target.value);
            this.state.manualAngle = angle;
            if (angleDisplay) angleDisplay.textContent = angle;
        });

        slider?.addEventListener('change', (e) => {
            const angle = parseInt(e.target.value);
            this.setServoAngle(angle);
        });

        document.getElementById('btnServo0')?.addEventListener('click', () => this.setServoAngle(0));
        document.getElementById('btnServo45')?.addEventListener('click', () => this.setServoAngle(45));
        document.getElementById('btnServo90')?.addEventListener('click', () => this.setServoAngle(90));
        document.getElementById('btnServo135')?.addEventListener('click', () => this.setServoAngle(135));
        document.getElementById('btnServo180')?.addEventListener('click', () => this.setServoAngle(180));

        document.getElementById('btnServoLeft')?.addEventListener('click', () => this.adjustServo(-20));
        document.getElementById('btnServoRight')?.addEventListener('click', () => this.adjustServo(20));
        document.getElementById('btnServoScan')?.addEventListener('click', () => this.singleScan());
    }

    enableServoControls(enabled) {
        const controls = [
            'servoSlider',
            'btnServo0', 'btnServo45', 'btnServo90', 'btnServo135', 'btnServo180',
            'btnServoLeft', 'btnServoRight', 'btnServoScan'
        ];

        controls.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.disabled = !enabled;
        });
    }

    async setServoAngle(angle) {
        angle = Math.max(0, Math.min(this.state.maxAngle, angle));
        this.state.manualAngle = angle;

        const slider = document.getElementById('servoSlider');
        const display = document.getElementById('manualAngleValue');
        if (slider) slider.value = angle;
        if (display) display.textContent = angle;

        try {
            await fetch(`http://${this.config.espIP}/servo?angle=${angle}`);
        } catch (error) {
            // Silent fail
        }
    }

    adjustServo(delta) {
        const newAngle = this.state.manualAngle + delta;
        this.setServoAngle(newAngle);
    }

    // ========================================================================
    // RADAR SPEED CONTROL
    // ========================================================================
    setupSpeedControl() {
        const slider = document.getElementById('speedSlider');
        const valueDisplay = document.getElementById('speedValue');
        const applyBtn = document.getElementById('btnApplySpeed');

        slider?.addEventListener('input', (e) => {
            const speed = parseInt(e.target.value);
            if (valueDisplay) valueDisplay.textContent = `${speed}ms`;
        });

        applyBtn?.addEventListener('click', () => {
            const speed = parseInt(slider?.value || 50);
            this.setRadarSpeed(speed);
        });
    }

    async setRadarSpeed(speed) {
        speed = Math.max(10, Math.min(500, speed));
        try {
            await fetch(`http://${this.config.espIP}/config`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: `speed=${speed}`
            });
            this.addLog('info', `Radar speed set to ${speed}ms`);
            this.playSound('beep');
        } catch (error) {
            this.addLog('alert', 'Failed to set speed');
        }
    }

    async singleScan() {
        this.playSound('scan');

        try {
            const response = await fetch(`http://${this.config.espIP}/scan-single`);
            const data = await response.json();

            if (data.distance !== undefined) {
                this.addLog('info', `Scan: ${data.distance}cm at ${this.state.manualAngle}°`);
                this.state.radarData[this.state.manualAngle] = data.distance;

                if (data.distance < this.config.detectionThreshold) {
                    this.playSound('alert');
                    this.addLog('warning', `Object detected at ${data.distance}cm!`);
                }
            }
        } catch (error) {
            // Silent fail
        }
    }

    async setRadarMode(autoSweep) {
        try {
            const mode = autoSweep ? 'auto' : 'manual';
            await fetch(`http://${this.config.espIP}/radar-mode?mode=${mode}`);
        } catch (error) {
            // Silent fail
        }
    }

    // ========================================================================
    // ANIMATION LOOP
    // ========================================================================
    startAnimation() {
        const animate = (timestamp) => {
            if (timestamp - this.lastUpdate > 33) {
                this.render();
                this.lastUpdate = timestamp;
            }
            this.animationFrame = requestAnimationFrame(animate);
        };
        this.animationFrame = requestAnimationFrame(animate);
    }

    // ========================================================================
    // RENDER RADAR
    // ========================================================================
    render() {
        const ctx = this.ctx;
        const width = this.canvas.width / (window.devicePixelRatio || 1);
        const height = this.canvas.height / (window.devicePixelRatio || 1);

        // Red tint when attack is active
        if (this.state.attackActive) {
            ctx.fillStyle = 'rgba(30, 5, 5, 1)';
        } else {
            ctx.fillStyle = '#0a0e14';
        }
        ctx.fillRect(0, 0, width, height);

        this.drawRangeSelection();
        this.drawGrid();
        this.drawSweepTrail();
        this.drawDetections();
        this.drawSweepLine();
        this.drawHoverIndicator();
        this.drawLabels();
    }

    drawRangeSelection() {
        const ctx = this.ctx;

        // Draw the selected range as a highlighted arc
        if (this.state.rangeStart !== 0 || this.state.rangeEnd !== 180) {
            const startRad = (this.state.rangeStart * Math.PI) / 180;
            const endRad = (this.state.rangeEnd * Math.PI) / 180;

            // Fill the range area
            ctx.fillStyle = 'rgba(0, 170, 255, 0.1)';
            ctx.beginPath();
            ctx.moveTo(this.centerX, this.centerY);
            ctx.arc(this.centerX, this.centerY, this.radius,
                Math.PI - endRad, Math.PI - startRad, false);
            ctx.closePath();
            ctx.fill();

            // Draw range boundaries
            ctx.strokeStyle = 'rgba(0, 170, 255, 0.6)';
            ctx.lineWidth = 2;

            // Start line
            ctx.beginPath();
            ctx.moveTo(this.centerX, this.centerY);
            ctx.lineTo(
                this.centerX + Math.cos(Math.PI - startRad) * this.radius,
                this.centerY - Math.sin(Math.PI - startRad) * this.radius
            );
            ctx.stroke();

            // End line
            ctx.beginPath();
            ctx.moveTo(this.centerX, this.centerY);
            ctx.lineTo(
                this.centerX + Math.cos(Math.PI - endRad) * this.radius,
                this.centerY - Math.sin(Math.PI - endRad) * this.radius
            );
            ctx.stroke();

            // Arc
            ctx.beginPath();
            ctx.arc(this.centerX, this.centerY, this.radius,
                Math.PI - endRad, Math.PI - startRad, false);
            ctx.stroke();
        }

        // Draw current range selection (when mouse selecting)
        if (this.state.isSelectingRange && this.state.rangeSelectMode === 'select') {
            const startRad = (this.state.rangeStart * Math.PI) / 180;
            const endRad = (this.state.rangeEnd * Math.PI) / 180;

            ctx.fillStyle = 'rgba(255, 200, 0, 0.2)';
            ctx.beginPath();
            ctx.moveTo(this.centerX, this.centerY);
            ctx.arc(this.centerX, this.centerY, this.radius,
                Math.PI - endRad, Math.PI - startRad, false);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = 'rgba(255, 200, 0, 0.8)';
            ctx.lineWidth = 3;
            ctx.setLineDash([10, 5]);
            ctx.beginPath();
            ctx.arc(this.centerX, this.centerY, this.radius,
                Math.PI - endRad, Math.PI - startRad, false);
            ctx.stroke();
            ctx.setLineDash([]);
        }
    }

    drawGrid() {
        const ctx = this.ctx;

        ctx.strokeStyle = 'rgba(0, 255, 136, 0.15)';
        ctx.lineWidth = 1;

        // Draw semi-circle grid rings
        for (let i = 1; i <= 4; i++) {
            ctx.beginPath();
            ctx.arc(this.centerX, this.centerY, (this.radius / 4) * i, Math.PI, 0, false);
            ctx.stroke();
        }

        // Draw angle lines every 30° for 180°
        for (let angle = 0; angle <= 180; angle += 30) {
            const rad = (angle * Math.PI) / 180;
            ctx.beginPath();
            ctx.moveTo(this.centerX, this.centerY);
            ctx.lineTo(
                this.centerX + Math.cos(Math.PI - rad) * this.radius,
                this.centerY - Math.sin(Math.PI - rad) * this.radius
            );
            ctx.stroke();
        }

        // Draw base line
        ctx.strokeStyle = 'rgba(0, 255, 136, 0.4)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(this.centerX - this.radius, this.centerY);
        ctx.lineTo(this.centerX + this.radius, this.centerY);
        ctx.stroke();
    }

    drawSweepLine() {
        const ctx = this.ctx;
        const rad = (this.state.currentAngle * Math.PI) / 180;

        const endX = this.centerX + Math.cos(Math.PI - rad) * this.radius;
        const endY = this.centerY - Math.sin(Math.PI - rad) * this.radius;

        const gradient = ctx.createLinearGradient(
            this.centerX, this.centerY, endX, endY
        );
        gradient.addColorStop(0, 'rgba(0, 255, 136, 0.8)');
        gradient.addColorStop(1, 'rgba(0, 255, 136, 0.1)');

        ctx.strokeStyle = gradient;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(this.centerX, this.centerY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        // Sweep line tip glow
        ctx.fillStyle = '#00ff88';
        ctx.shadowColor = '#00ff88';
        ctx.shadowBlur = 20;
        ctx.beginPath();
        ctx.arc(endX, endY, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
    }

    drawHoverIndicator() {
        if (this.mouse.hoverAngle === null) return;

        const ctx = this.ctx;
        const rad = (this.mouse.hoverAngle * Math.PI) / 180;

        // Draw hover line
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(this.centerX, this.centerY);
        ctx.lineTo(
            this.centerX + Math.cos(Math.PI - rad) * this.radius,
            this.centerY - Math.sin(Math.PI - rad) * this.radius
        );
        ctx.stroke();
        ctx.setLineDash([]);

        // Draw hover point
        const r = (this.mouse.hoverDistance / this.config.maxDistance) * this.radius;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.beginPath();
        ctx.arc(
            this.centerX + Math.cos(Math.PI - rad) * r,
            this.centerY - Math.sin(Math.PI - rad) * r,
            6, 0, Math.PI * 2
        );
        ctx.fill();
    }

    drawSweepTrail() {
        const ctx = this.ctx;
        const trailLength = 30;

        for (let i = 0; i < trailLength; i++) {
            let angle = this.state.currentAngle - (i * this.state.sweepDirection);
            if (angle < 0) angle += 180;
            if (angle > 180) angle -= 180;

            const rad = (angle * Math.PI) / 180;
            const alpha = (1 - i / trailLength) * 0.4;

            const distance = this.state.radarData[angle] || this.config.maxDistance;
            if (distance < this.config.maxDistance) {
                const r = (distance / this.config.maxDistance) * this.radius;

                ctx.fillStyle = `rgba(0, 255, 136, ${alpha})`;
                ctx.beginPath();
                ctx.arc(
                    this.centerX + Math.cos(Math.PI - rad) * r,
                    this.centerY - Math.sin(Math.PI - rad) * r,
                    4, 0, Math.PI * 2
                );
                ctx.fill();
            }
        }
    }

    drawDetections() {
        const ctx = this.ctx;

        this.state.objects.forEach((obj, index) => {
            const rad = (obj.angle * Math.PI) / 180;
            const r = (obj.distance / this.config.maxDistance) * this.radius;
            const x = this.centerX + Math.cos(Math.PI - rad) * r;
            const y = this.centerY - Math.sin(Math.PI - rad) * r;

            // Check if marked as enemy
            const isEnemy = this.isMarkedEnemy(obj.angle, obj.distance);

            let color;
            if (isEnemy) {
                color = '#ff0000';  // Red for enemy
            } else if (obj.distance < 30) {
                color = '#ff4444';
            } else if (obj.distance < 60) {
                color = '#ffaa00';
            } else {
                color = '#00aaff';
            }

            const pulseScale = 1 + Math.sin(Date.now() / 200 + index) * 0.2;

            // Check if this is hovered
            const isHovered = this.mouse.selectedObject === obj;

            // Draw outer pulse ring
            const rgb = this.hexToRgb(color);
            ctx.fillStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.3)`;
            ctx.beginPath();
            ctx.arc(x, y, (isHovered ? 25 : 20) * pulseScale, 0, Math.PI * 2);
            ctx.fill();

            // Draw enemy crosshair
            if (isEnemy) {
                ctx.strokeStyle = '#ff0000';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(x - 15, y);
                ctx.lineTo(x + 15, y);
                ctx.moveTo(x, y - 15);
                ctx.lineTo(x, y + 15);
                ctx.stroke();
            }

            ctx.fillStyle = color;
            ctx.shadowColor = color;
            ctx.shadowBlur = isHovered ? 25 : 15;
            ctx.beginPath();
            ctx.arc(x, y, isHovered ? 10 : 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;

            // Labels
            ctx.fillStyle = '#fff';
            ctx.font = `${isHovered ? '14px' : '12px'} JetBrains Mono, monospace`;
            ctx.textAlign = 'center';
            ctx.fillText(`${obj.distance}cm`, x, y - 28);
            ctx.fillText(`${obj.angle}°`, x, y - 14);
            if (isEnemy) {
                ctx.fillStyle = '#ff0000';
                ctx.fillText('ENEMY', x, y + 22);
            }
        });
    }

    hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : { r: 255, g: 255, b: 255 };
    }

    isMarkedEnemy(angle, distance) {
        return this.state.markedEnemies.some(e =>
            Math.abs(e.angle - angle) < 15 && Math.abs(e.distance - distance) < 30
        );
    }

    markAsEnemy(obj) {
        const enemy = { angle: obj.angle, distance: obj.distance, time: Date.now() };
        this.state.markedEnemies.push(enemy);
        localStorage.setItem('markedEnemies', JSON.stringify(this.state.markedEnemies));
        this.addLog('alert', `Marked ENEMY at ${obj.angle}° ${obj.distance}cm`);
        this.playSound('alert');
        this.updateEnemyList();
    }

    unmarkEnemy(obj) {
        this.state.markedEnemies = this.state.markedEnemies.filter(e =>
            !(Math.abs(e.angle - obj.angle) < 15 && Math.abs(e.distance - obj.distance) < 30)
        );
        localStorage.setItem('markedEnemies', JSON.stringify(this.state.markedEnemies));
        this.addLog('info', `Unmarked enemy at ${obj.angle}°`);
        this.updateEnemyList();
    }

    clearAllEnemies() {
        this.state.markedEnemies = [];
        localStorage.setItem('markedEnemies', '[]');
        this.addLog('info', 'Cleared all enemy markers');
    }

    drawLabels() {
        const ctx = this.ctx;

        ctx.fillStyle = 'rgba(0, 255, 136, 0.6)';
        ctx.font = '11px JetBrains Mono, monospace';
        ctx.textAlign = 'center';

        // Distance labels
        for (let i = 1; i <= 4; i++) {
            const r = (this.radius / 4) * i;
            const distance = Math.round((this.config.maxDistance / 4) * i);
            ctx.fillText(`${distance}cm`, this.centerX, this.centerY - r - 5);
        }

        // Angle labels for 180°
        ctx.fillStyle = 'rgba(0, 255, 136, 0.8)';
        for (let angle = 0; angle <= 180; angle += 30) {
            const rad = (angle * Math.PI) / 180;
            const x = this.centerX + Math.cos(Math.PI - rad) * (this.radius + 15);
            const y = this.centerY - Math.sin(Math.PI - rad) * (this.radius + 15);
            ctx.fillText(`${angle}°`, x, y);
        }
    }

    // ========================================================================
    // DATA POLLING
    // ========================================================================
    async startDataPolling() {
        setInterval(() => this.fetchRadarData(), this.config.updateInterval);
        setInterval(() => this.fetchStatus(), 500);
        setInterval(() => this.updateSystemStats(), 1000);
        setTimeout(() => this.scanNetworks(), 1000);
    }

    updateSystemStats() {
        // Simulate system stats (in real implementation, get from server)
        // CPU usage simulation based on activity
        let cpuBase = 15;
        if (this.state.radarEnabled) cpuBase += 20;
        if (this.state.attackActive) cpuBase += 35;
        if (this.state.objects.length > 0) cpuBase += 10;
        this.state.cpuUsage = Math.min(99, cpuBase + Math.random() * 10);

        // Memory usage
        this.state.memUsage = 40 + (this.state.networks.length * 0.5) + (this.state.objects.length * 2) + Math.random() * 5;

        // Update UI
        const cpuEl = document.getElementById('cpuUsage');
        const memEl = document.getElementById('memUsage');

        if (cpuEl) {
            cpuEl.textContent = Math.round(this.state.cpuUsage) + '%';
            cpuEl.className = 'stat-value';
            if (this.state.cpuUsage > 80) cpuEl.classList.add('danger');
            else if (this.state.cpuUsage > 60) cpuEl.classList.add('warning');
        }

        if (memEl) {
            memEl.textContent = Math.round(this.state.memUsage) + '%';
            memEl.className = 'stat-value';
            if (this.state.memUsage > 80) memEl.classList.add('danger');
            else if (this.state.memUsage > 60) memEl.classList.add('warning');
        }

        // Update ESP signal strength
        this.updateSignalStrength();
    }

    updateSignalStrength() {
        // Calculate signal based on response times
        const signalEl = document.getElementById('espSignal');
        if (!signalEl) return;

        const bars = signalEl.querySelectorAll('.signal-bar');
        const strength = Math.min(4, Math.max(0, Math.ceil(this.state.signalStrength / 25)));

        bars.forEach((bar, i) => {
            bar.className = 'signal-bar';
            if (i < strength) {
                if (strength <= 1) bar.classList.add('weak');
                else if (strength <= 2) bar.classList.add('medium');
            } else {
                bar.classList.add('inactive');
            }
        });
    }

    async fetchRadarData() {
        const startTime = Date.now();
        try {
            const response = await fetch(`http://${this.config.espIP}/radar`);
            const data = await response.json();
            const responseTime = Date.now() - startTime;

            // Update signal strength based on response time
            this.state.signalStrength = Math.max(0, Math.min(100, 100 - (responseTime / 10)));

            this.state.currentAngle = data.angle;
            this.state.sweepDirection = data.direction;

            data.data.forEach(point => {
                this.state.radarData[point.a] = point.d;
            });

            this.updateRadarStats();
        } catch (error) {
            this.state.signalStrength = Math.max(0, this.state.signalStrength - 20);
        }
    }

    async fetchStatus() {
        try {
            const response = await fetch(`http://${this.config.espIP}/status`);
            const data = await response.json();

            const hadObjects = this.state.objects.length;
            this.state.armed = data.armed;
            this.state.radarEnabled = data.radarEnabled;
            this.state.deauthActive = data.deauthActive;
            this.state.objects = data.objects || [];

            // Alert sound on new detection
            if (this.state.objects.length > hadObjects) {
                this.playSound('alert');
            }

            this.updateUI();
            this.updateObjectsList();
        } catch (error) {}
    }

    // ========================================================================
    // NETWORK SCANNING
    // ========================================================================
    async scanNetworks() {
        this.addLog('info', 'Scanning WiFi...');
        this.playSound('scan');

        const networkList = document.getElementById('networkList');
        if (networkList) {
            networkList.innerHTML = '<div class="loading"><div class="loading-spinner"></div>Scanning...</div>';
        }

        try {
            const response = await fetch(`http://${this.config.espIP}/scan`);
            const data = await response.json();

            this.state.networks = data.networks || [];
            this.renderNetworks();

            const droneCount = this.state.networks.filter(n => n.isDrone).length;
            this.addLog('info', `Found ${data.count} networks`);

            if (droneCount > 0) {
                this.playSound('alert');
                this.addLog('alert', `${droneCount} DRONE(S) DETECTED!`);
            }
        } catch (error) {
            this.addLog('alert', 'Scan failed');
            if (networkList) {
                networkList.innerHTML = '<div class="loading">Connection error</div>';
            }
        }
    }

    renderNetworks() {
        const networkList = document.getElementById('networkList');
        if (!networkList) return;

        if (this.state.networks.length === 0) {
            networkList.innerHTML = '<div class="loading">No networks</div>';
            return;
        }

        const sorted = [...this.state.networks].sort((a, b) => {
            if (a.isDrone !== b.isDrone) return b.isDrone - a.isDrone;
            return b.rssi - a.rssi;
        });

        networkList.innerHTML = sorted.map(net => `
            <div class="network-item ${net.isDrone ? 'drone' : ''}"
                 onclick="droneDefense.selectNetwork('${net.bssid}', ${net.channel}, '${net.ssid}')">
                <div class="network-info">
                    <div class="network-ssid">${net.isDrone ? '⚠ ' : ''}${net.ssid || '[Hidden]'}</div>
                    <div class="network-details">CH:${net.channel} | ${net.bssid}</div>
                </div>
                ${this.renderSignalBars(net.rssi)}
            </div>
        `).join('');
    }

    renderSignalBars(rssi) {
        // RSSI typically ranges from -100 (weak) to -30 (strong)
        const percentage = Math.min(100, Math.max(0, Math.round((rssi + 100) * 1.43)));
        const bars = Math.min(5, Math.max(1, Math.ceil(percentage / 20)));

        let strengthClass = 'active';
        if (percentage < 30) strengthClass = 'weak';
        else if (percentage < 60) strengthClass = 'medium';

        return `
            <div class="network-signal-indicator">
                <span class="signal-percentage ${strengthClass}">${percentage}%</span>
                <div class="network-signal-bars">
                    ${[1, 2, 3, 4, 5].map(i =>
                        `<div class="bar ${i <= bars ? strengthClass : 'inactive'}"></div>`
                    ).join('')}
                </div>
            </div>
        `;
    }

    // ========================================================================
    // RADAR RANGE CONTROLS
    // ========================================================================
    setupRangeControls() {
        // Mode toggle buttons
        document.querySelectorAll('.range-mode-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.range-mode-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.state.rangeSelectMode = btn.dataset.mode;

                const hint = document.getElementById('mouseSelectHint');
                if (hint) {
                    hint.style.display = btn.dataset.mode === 'select' ? 'flex' : 'none';
                }

                if (btn.dataset.mode === 'full') {
                    this.setRange(0, 180);
                }
            });
        });

        // Number inputs
        const startInput = document.getElementById('rangeStart');
        const endInput = document.getElementById('rangeEnd');

        startInput?.addEventListener('change', () => {
            this.state.rangeStart = parseInt(startInput.value) || 0;
            this.updateRangeVisual();
        });

        endInput?.addEventListener('change', () => {
            this.state.rangeEnd = parseInt(endInput.value) || 180;
            this.updateRangeVisual();
        });

        // Preset buttons
        document.querySelectorAll('.preset-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const start = parseInt(btn.dataset.start);
                const end = parseInt(btn.dataset.end);
                this.setRange(start, end);

                document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });

        // Apply button
        document.getElementById('btnApplyRange')?.addEventListener('click', () => {
            this.applyRange();
        });

        // Range bar dragging
        this.setupRangeBarDragging();

        // Initial update
        this.updateRangeVisual();
    }

    setupRangeBarDragging() {
        const handleStart = document.getElementById('rangeHandleStart');
        const handleEnd = document.getElementById('rangeHandleEnd');
        const bar = document.querySelector('.range-bar');

        if (!handleStart || !handleEnd || !bar) return;

        let dragging = null;

        const getAngleFromX = (x) => {
            const rect = bar.getBoundingClientRect();
            const percent = Math.max(0, Math.min(1, (x - rect.left) / rect.width));
            return Math.round(percent * 180);
        };

        const onMouseMove = (e) => {
            if (!dragging) return;
            const angle = getAngleFromX(e.clientX);

            if (dragging === 'start') {
                this.state.rangeStart = Math.min(angle, this.state.rangeEnd - 1);
            } else {
                this.state.rangeEnd = Math.max(angle, this.state.rangeStart + 1);
            }
            this.updateRangeVisual();
        };

        const onMouseUp = () => {
            dragging = null;
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
        };

        handleStart.addEventListener('mousedown', () => {
            dragging = 'start';
            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
        });

        handleEnd.addEventListener('mousedown', () => {
            dragging = 'end';
            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
        });
    }

    setRange(start, end) {
        this.state.rangeStart = Math.max(0, Math.min(179, start));
        this.state.rangeEnd = Math.max(1, Math.min(180, end));
        this.updateRangeVisual();
    }

    updateRangeVisual() {
        const startInput = document.getElementById('rangeStart');
        const endInput = document.getElementById('rangeEnd');
        const fill = document.getElementById('rangeFill');
        const handleStart = document.getElementById('rangeHandleStart');
        const handleEnd = document.getElementById('rangeHandleEnd');
        const spanText = document.getElementById('rangeSpan');

        if (startInput) startInput.value = this.state.rangeStart;
        if (endInput) endInput.value = this.state.rangeEnd;

        const startPercent = (this.state.rangeStart / 180) * 100;
        const endPercent = (this.state.rangeEnd / 180) * 100;

        if (fill) {
            fill.style.left = startPercent + '%';
            fill.style.width = (endPercent - startPercent) + '%';
        }

        if (handleStart) handleStart.style.left = startPercent + '%';
        if (handleEnd) handleEnd.style.left = endPercent + '%';

        const span = this.state.rangeEnd - this.state.rangeStart;
        if (spanText) spanText.textContent = `Range: ${span}° (${this.state.rangeStart}° - ${this.state.rangeEnd}°)`;
    }

    async applyRange() {
        this.addLog('info', `Setting scan range: ${this.state.rangeStart}° - ${this.state.rangeEnd}°`);

        try {
            await fetch(`http://${this.config.espIP}/config`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: `rangeStart=${this.state.rangeStart}&rangeEnd=${this.state.rangeEnd}`
            });
            this.playSound('beep');
            this.addLog('info', 'Range applied successfully');
        } catch (error) {
            this.addLog('alert', 'Failed to apply range');
        }
    }

    // Mouse selection on radar for range
    handleRangeSelection(e) {
        if (this.state.rangeSelectMode !== 'select') return;

        const pos = this.getMouseAngleAndDistance(e);
        if (!pos.inRadar) return;

        if (e.type === 'mousedown') {
            this.state.isSelectingRange = true;
            this.state.rangeSelectionStart = pos.angle;
            this.state.rangeStart = pos.angle;
            this.state.rangeEnd = pos.angle;
        } else if (e.type === 'mousemove' && this.state.isSelectingRange) {
            const start = Math.min(this.state.rangeSelectionStart, pos.angle);
            const end = Math.max(this.state.rangeSelectionStart, pos.angle);
            this.state.rangeStart = start;
            this.state.rangeEnd = end;
            this.updateRangeVisual();
        } else if (e.type === 'mouseup' && this.state.isSelectingRange) {
            this.state.isSelectingRange = false;
            this.updateRangeVisual();
            this.playSound('beep');
            this.addLog('info', `Selected range: ${this.state.rangeStart}° - ${this.state.rangeEnd}°`);
        }
    }

    // ========================================================================
    // BIG SELECT MODE
    // ========================================================================
    setupBigSelectMode() {
        const btnBigSelect = document.getElementById('btnBigSelect');
        const btnCancelBigSelect = document.getElementById('btnCancelBigSelect');
        const overlay = document.getElementById('bigSelectOverlay');
        const radarContainer = document.querySelector('.radar-container');

        // Toggle big select mode
        btnBigSelect?.addEventListener('click', () => {
            this.enterBigSelectMode();
        });

        // Cancel button
        btnCancelBigSelect?.addEventListener('click', () => {
            this.exitBigSelectMode();
        });

        // Handle overlay click/drag for selection
        overlay?.addEventListener('mousedown', (e) => this.handleBigSelectStart(e));
        overlay?.addEventListener('mousemove', (e) => this.handleBigSelectMove(e));
        overlay?.addEventListener('mouseup', (e) => this.handleBigSelectEnd(e));
        overlay?.addEventListener('mouseleave', (e) => this.handleBigSelectEnd(e));

        // Touch support
        overlay?.addEventListener('touchstart', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            this.handleBigSelectStart({ clientX: touch.clientX, clientY: touch.clientY });
        });
        overlay?.addEventListener('touchmove', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            this.handleBigSelectMove({ clientX: touch.clientX, clientY: touch.clientY });
        });
        overlay?.addEventListener('touchend', (e) => {
            this.handleBigSelectEnd(e);
        });

        // ESC key to cancel
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.state.bigSelectMode) {
                this.exitBigSelectMode();
            }
        });
    }

    enterBigSelectMode() {
        this.state.bigSelectMode = true;
        this.state.bigSelectDragging = false;
        this.state.bigSelectStartAngle = null;

        const overlay = document.getElementById('bigSelectOverlay');
        const btn = document.getElementById('btnBigSelect');
        const radarContainer = document.querySelector('.radar-container');
        const instructions = overlay?.querySelector('.big-select-instructions');

        if (overlay) {
            overlay.style.display = 'flex';
        }
        if (btn) {
            btn.classList.add('active');
        }
        if (radarContainer) {
            radarContainer.classList.add('big-select-active');
        }

        // Show instructions initially
        if (instructions) {
            instructions.style.display = 'flex';
        }

        this.playSound('beep');
        this.addLog('info', 'Big select mode: Click and drag to select area');
    }

    exitBigSelectMode() {
        this.state.bigSelectMode = false;
        this.state.bigSelectDragging = false;

        const overlay = document.getElementById('bigSelectOverlay');
        const btn = document.getElementById('btnBigSelect');
        const radarContainer = document.querySelector('.radar-container');
        const angleDisplay = document.getElementById('bigSelectAngleDisplay');

        if (overlay) {
            overlay.style.display = 'none';
        }
        if (btn) {
            btn.classList.remove('active');
        }
        if (radarContainer) {
            radarContainer.classList.remove('big-select-active');
        }
        if (angleDisplay) {
            angleDisplay.remove();
        }

        this.playSound('beep');
    }

    handleBigSelectStart(e) {
        if (!this.state.bigSelectMode) return;

        // Hide instructions when starting to drag
        const instructions = document.querySelector('.big-select-instructions');
        if (instructions) {
            instructions.style.display = 'none';
        }

        const pos = this.getMouseAngleAndDistance(e);
        if (!pos.inRadar) return;

        this.state.bigSelectDragging = true;
        this.state.bigSelectStartAngle = pos.angle;
        this.state.rangeStart = pos.angle;
        this.state.rangeEnd = pos.angle;

        // Create angle display
        this.createBigSelectAngleDisplay();
        this.updateBigSelectAngleDisplay(pos.angle, pos.angle);

        this.playSound('scan');
    }

    handleBigSelectMove(e) {
        if (!this.state.bigSelectMode || !this.state.bigSelectDragging) return;

        const pos = this.getMouseAngleAndDistance(e);
        if (!pos.inRadar) return;

        const startAngle = this.state.bigSelectStartAngle;
        const currentAngle = pos.angle;

        this.state.rangeStart = Math.min(startAngle, currentAngle);
        this.state.rangeEnd = Math.max(startAngle, currentAngle);

        // Update visual
        this.updateRangeVisual();
        this.updateBigSelectAngleDisplay(this.state.rangeStart, this.state.rangeEnd);
    }

    handleBigSelectEnd(e) {
        if (!this.state.bigSelectMode || !this.state.bigSelectDragging) return;

        this.state.bigSelectDragging = false;

        // Ensure we have a valid range
        if (this.state.rangeEnd - this.state.rangeStart < 5) {
            // If selection is too small, expand it a bit
            const center = (this.state.rangeStart + this.state.rangeEnd) / 2;
            this.state.rangeStart = Math.max(0, center - 10);
            this.state.rangeEnd = Math.min(180, center + 10);
        }

        this.updateRangeVisual();
        this.playSound('alert');
        this.addLog('info', `Selected range: ${this.state.rangeStart}° - ${this.state.rangeEnd}°`);

        // Exit big select mode
        setTimeout(() => {
            this.exitBigSelectMode();
            // Auto-apply the range
            this.applyRange();
        }, 300);
    }

    createBigSelectAngleDisplay() {
        // Remove existing if any
        const existing = document.getElementById('bigSelectAngleDisplay');
        if (existing) existing.remove();

        const display = document.createElement('div');
        display.id = 'bigSelectAngleDisplay';
        display.className = 'big-select-angle-display';
        display.textContent = '0° - 0°';

        const overlay = document.getElementById('bigSelectOverlay');
        if (overlay) {
            overlay.appendChild(display);
        }
    }

    updateBigSelectAngleDisplay(start, end) {
        const display = document.getElementById('bigSelectAngleDisplay');
        if (display) {
            const span = end - start;
            display.innerHTML = `${Math.round(start)}° - ${Math.round(end)}° <small>(${Math.round(span)}° span)</small>`;
        }
    }

    // ========================================================================
    // DEAUTH CONTROL
    // ========================================================================
    selectNetwork(bssid, channel, ssid) {
        if (this.state.deauthActive) {
            this.addLog('warning', 'Stop current attack first');
            return;
        }

        if (confirm(`Attack ${ssid || bssid}?\n\nWARNING: Educational use only!`)) {
            this.startDeauth(bssid, channel, ssid);
        }
    }

    async startDeauth(bssid, channel, ssid) {
        try {
            const response = await fetch(`http://${this.config.espIP}/deauth/start`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: `bssid=${bssid}&channel=${channel}`
            });

            const data = await response.json();

            if (data.status === 'started') {
                this.state.deauthActive = true;
                this.state.deauthTarget = { bssid, channel, ssid };
                this.playSound('alert');
                this.addLog('alert', `Attacking ${ssid || bssid}`);
                this.updateDeauthUI();
            }
        } catch (error) {
            this.addLog('alert', 'Attack failed');
        }
    }

    async stopDeauth() {
        try {
            await fetch(`http://${this.config.espIP}/deauth/stop`);
            this.state.deauthActive = false;
            this.state.deauthTarget = null;
            this.addLog('info', 'Attack stopped');
            this.updateDeauthUI();
        } catch (error) {}
    }

    updateDeauthUI() {
        const status = document.getElementById('deauthStatus');
        if (!status) return;

        if (this.state.deauthActive && this.state.deauthTarget) {
            status.innerHTML = `
                <div class="deauth-status active">
                    <span class="pulse-dot"></span>
                    <div class="deauth-target">
                        Attacking: <strong>${this.state.deauthTarget.ssid || this.state.deauthTarget.bssid}</strong>
                    </div>
                    <button class="btn btn-secondary" onclick="droneDefense.stopDeauth()">Stop</button>
                </div>
            `;
            status.style.display = 'block';
        } else {
            status.style.display = 'none';
        }
    }

    // ========================================================================
    // SYSTEM CONTROL
    // ========================================================================
    async toggleArm() {
        const endpoint = this.state.armed ? 'disarm' : 'arm';

        try {
            await fetch(`http://${this.config.espIP}/${endpoint}`);
            this.state.armed = !this.state.armed;
            this.playSound('beep');
            this.addLog('info', `System ${this.state.armed ? 'ARMED' : 'DISARMED'}`);
            this.updateUI();
        } catch (error) {
            this.addLog('alert', 'Command failed');
        }
    }

    // ========================================================================
    // UI UPDATES
    // ========================================================================
    updateUI() {
        const btnArm = document.getElementById('btnArm');
        if (btnArm) {
            btnArm.textContent = this.state.armed ? 'DISARM' : 'ARM';
            btnArm.className = `btn btn-full ${this.state.armed ? 'btn-danger' : 'btn-primary'}`;
        }

        const statusArm = document.getElementById('statusArm');
        if (statusArm) {
            statusArm.textContent = this.state.armed ? 'ARMED' : 'DISARMED';
            statusArm.parentElement.querySelector('.status-indicator').className =
                `status-indicator ${this.state.armed ? '' : 'warning'}`;
        }

        const alertBanner = document.getElementById('alertBanner');
        if (alertBanner) {
            if (this.state.objects.length > 0 && this.state.armed) {
                alertBanner.classList.add('active');
                alertBanner.innerHTML = `<span class="pulse-dot"></span> ${this.state.objects.length} OBJECT(S) DETECTED`;
            } else {
                alertBanner.classList.remove('active');
            }
        }
    }

    updateRadarStats() {
        const statAngle = document.getElementById('statAngle');
        const statObjects = document.getElementById('statObjects');
        const statNetworks = document.getElementById('statNetworks');
        const statNearest = document.getElementById('statNearest');

        if (statAngle) statAngle.textContent = `${this.state.currentAngle}°`;
        if (statObjects) statObjects.textContent = this.state.objects.length;
        if (statNetworks) statNetworks.textContent = this.state.networks.length;

        if (statNearest) {
            if (this.state.objects.length > 0) {
                const nearest = Math.min(...this.state.objects.map(o => o.distance));
                statNearest.textContent = `${nearest}cm`;
            } else {
                statNearest.textContent = '---';
            }
        }
    }

    updateObjectsList() {
        const objectList = document.getElementById('objectList');
        if (!objectList) return;

        if (this.state.objects.length === 0) {
            objectList.innerHTML = '<div class="loading">No objects</div>';
            return;
        }

        objectList.innerHTML = this.state.objects.map(obj => {
            let threatClass = 'low';
            if (obj.distance < 30) threatClass = 'high';
            else if (obj.distance < 60) threatClass = 'medium';

            return `
                <div class="object-item" onclick="droneDefense.showObjectDetails({angle:${obj.angle},distance:${obj.distance},moving:${obj.moving}})">
                    <div class="object-info">
                        <div class="object-type">${obj.moving ? 'Moving' : 'Static'}</div>
                        <div class="object-coords">${obj.angle}° / ${obj.distance}cm</div>
                    </div>
                    <span class="object-threat ${threatClass}">${threatClass}</span>
                </div>
            `;
        }).join('');
    }

    // ========================================================================
    // LOGGING
    // ========================================================================
    addLog(type, message) {
        const time = new Date().toLocaleTimeString();
        this.state.logs.unshift({ type, message, time });

        if (this.state.logs.length > 50) {
            this.state.logs.pop();
        }

        this.renderLogs();
    }

    renderLogs() {
        const logList = document.getElementById('logList');
        if (!logList) return;

        logList.innerHTML = this.state.logs.map(log => `
            <div class="log-item ${log.type}">
                <span class="log-time">${log.time}</span>
                <span class="log-message">${log.message}</span>
            </div>
        `).join('');
    }

    clearLogs() {
        this.state.logs = [];
        this.renderLogs();
    }
}

// Initialize
let droneDefense;
document.addEventListener('DOMContentLoaded', () => {
    droneDefense = new DroneDefenseSystem();
});
