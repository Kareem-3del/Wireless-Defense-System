/**
 * ============================================================================
 * DRONE DEFENSE SYSTEM - FIREBASE CLIENT
 * ============================================================================
 * Author: Kareem-3del
 *
 * Firebase Realtime Database client for web dashboard.
 * Enables real-time updates and remote control from anywhere.
 * ============================================================================
 */

class FirebaseClient {
    constructor(config) {
        this.config = config;
        this.db = null;
        this.connected = false;
        this.listeners = {};
        this.callbacks = {
            onRadarUpdate: null,
            onSystemUpdate: null,
            onDetectionUpdate: null,
            onLogUpdate: null,
            onStatsUpdate: null
        };
    }

    /**
     * Initialize Firebase connection
     */
    async initialize() {
        if (!this.config.apiKey || this.config.apiKey === 'YOUR_API_KEY') {
            console.log('Firebase not configured - running in local mode');
            return false;
        }

        try {
            // Initialize Firebase
            if (!firebase.apps.length) {
                firebase.initializeApp(this.config);
            }

            this.db = firebase.database();
            this.connected = true;

            console.log('Firebase connected!');

            // Setup listeners
            this.setupListeners();

            return true;
        } catch (error) {
            console.error('Firebase initialization failed:', error);
            return false;
        }
    }

    /**
     * Setup realtime listeners
     */
    setupListeners() {
        if (!this.db) return;

        // Listen for radar updates
        this.listeners.radar = this.db.ref('drone_defense/radar').on('value', (snapshot) => {
            const data = snapshot.val();
            if (data && this.callbacks.onRadarUpdate) {
                this.callbacks.onRadarUpdate(data);
            }
        });

        // Listen for system state updates
        this.listeners.system = this.db.ref('drone_defense/system').on('value', (snapshot) => {
            const data = snapshot.val();
            if (data && this.callbacks.onSystemUpdate) {
                this.callbacks.onSystemUpdate(data);
            }
        });

        // Listen for detection updates
        this.listeners.detections = this.db.ref('drone_defense/detections').on('value', (snapshot) => {
            const data = snapshot.val();
            if (data && this.callbacks.onDetectionUpdate) {
                this.callbacks.onDetectionUpdate(data);
            }
        });

        // Listen for log updates
        this.listeners.logs = this.db.ref('drone_defense/logs').on('value', (snapshot) => {
            const data = snapshot.val();
            if (data && this.callbacks.onLogUpdate) {
                this.callbacks.onLogUpdate(data);
            }
        });

        // Listen for stats updates
        this.listeners.stats = this.db.ref('drone_defense/stats').on('value', (snapshot) => {
            const data = snapshot.val();
            if (data && this.callbacks.onStatsUpdate) {
                this.callbacks.onStatsUpdate(data);
            }
        });

        // Connection state
        this.db.ref('.info/connected').on('value', (snapshot) => {
            this.connected = snapshot.val() === true;
            console.log('Firebase connection:', this.connected ? 'online' : 'offline');
        });
    }

    /**
     * Send ARM command
     */
    async sendArmCommand(arm = true) {
        if (!this.db) return false;

        try {
            await this.db.ref('drone_defense/commands/arm').set({
                action: arm ? 'arm' : 'disarm',
                timestamp: firebase.database.ServerValue.TIMESTAMP
            });
            console.log(`Sent ${arm ? 'ARM' : 'DISARM'} command`);
            return true;
        } catch (error) {
            console.error('Failed to send arm command:', error);
            return false;
        }
    }

    /**
     * Send SCAN command
     */
    async sendScanCommand() {
        if (!this.db) return false;

        try {
            await this.db.ref('drone_defense/commands/scan').set({
                action: 'scan',
                timestamp: firebase.database.ServerValue.TIMESTAMP
            });
            console.log('Sent SCAN command');
            return true;
        } catch (error) {
            console.error('Failed to send scan command:', error);
            return false;
        }
    }

    /**
     * Send DEAUTH command
     */
    async sendDeauthCommand(action, target = null, channel = null) {
        if (!this.db) return false;

        try {
            const command = {
                action: action,
                timestamp: firebase.database.ServerValue.TIMESTAMP
            };

            if (action === 'start' && target && channel) {
                command.target = target;
                command.channel = channel;
            }

            await this.db.ref('drone_defense/commands/deauth').set(command);
            console.log(`Sent DEAUTH ${action} command`);
            return true;
        } catch (error) {
            console.error('Failed to send deauth command:', error);
            return false;
        }
    }

    /**
     * Add log entry
     */
    async addLog(level, message) {
        if (!this.db) return;

        try {
            const logsRef = this.db.ref('drone_defense/logs');
            const snapshot = await logsRef.once('value');
            let logs = snapshot.val() || [];

            logs.push({
                time: new Date().toLocaleTimeString(),
                level: level,
                message: message,
                timestamp: Date.now()
            });

            // Keep last 100 logs
            if (logs.length > 100) {
                logs = logs.slice(-100);
            }

            await logsRef.set(logs);
        } catch (error) {
            console.error('Failed to add log:', error);
        }
    }

    /**
     * Cleanup listeners
     */
    cleanup() {
        if (!this.db) return;

        Object.keys(this.listeners).forEach(key => {
            this.db.ref(`drone_defense/${key}`).off();
        });

        this.connected = false;
    }
}

// Firebase configuration template
const FIREBASE_CONFIG = {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_PROJECT.firebaseapp.com",
    databaseURL: "https://YOUR_PROJECT.firebaseio.com",
    projectId: "YOUR_PROJECT",
    storageBucket: "YOUR_PROJECT.appspot.com",
    messagingSenderId: "YOUR_SENDER_ID",
    appId: "YOUR_APP_ID"
};

// Export for use in main app
window.FirebaseClient = FirebaseClient;
window.FIREBASE_CONFIG = FIREBASE_CONFIG;
