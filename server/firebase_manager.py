"""
============================================================================
DRONE DEFENSE SYSTEM - FIREBASE MANAGER
============================================================================
Author: Kareem-3del

Handles all Firebase Realtime Database operations:
- Push radar data to cloud
- Sync system state
- Listen for remote commands
- Store detection logs
============================================================================
"""

import asyncio
import json
import logging
import time
from datetime import datetime
from typing import Any, Callable, Dict, List, Optional
from pathlib import Path

try:
    import firebase_admin
    from firebase_admin import credentials, db
    FIREBASE_AVAILABLE = True
except ImportError:
    FIREBASE_AVAILABLE = False
    print("Firebase not installed. Run: pip install firebase-admin")

from firebase_config import (
    FIREBASE_URL,
    FIREBASE_CREDENTIALS_PATH,
    FirebasePaths
)

logger = logging.getLogger(__name__)


class FirebaseManager:
    """Manages Firebase Realtime Database connection and operations"""

    def __init__(self):
        self.initialized = False
        self.app = None
        self.listeners = {}
        self.command_callbacks = {}
        self._last_radar_update = 0
        self._radar_update_interval = 0.2  # Update radar every 200ms

    def initialize(self) -> bool:
        """Initialize Firebase connection"""
        if not FIREBASE_AVAILABLE:
            logger.error("Firebase Admin SDK not installed")
            return False

        if not FIREBASE_CREDENTIALS_PATH.exists():
            logger.error(f"Firebase credentials not found at {FIREBASE_CREDENTIALS_PATH}")
            logger.info("Please download credentials from Firebase Console")
            return False

        try:
            cred = credentials.Certificate(str(FIREBASE_CREDENTIALS_PATH))
            self.app = firebase_admin.initialize_app(cred, {
                'databaseURL': FIREBASE_URL
            })
            self.initialized = True
            logger.info("Firebase initialized successfully")

            # Initialize database structure
            self._init_database_structure()

            return True

        except Exception as e:
            logger.error(f"Firebase initialization failed: {e}")
            return False

    def _init_database_structure(self):
        """Initialize database with default structure"""
        try:
            ref = db.reference(FirebasePaths.ROOT)

            # Check if already initialized
            if ref.get() is None:
                ref.set({
                    'system': {
                        'armed': True,
                        'radar_enabled': True,
                        'deauth_active': False,
                        'deauth_target': None,
                        'esp_connected': False
                    },
                    'radar': {
                        'current_angle': 90,
                        'data': [400] * 180
                    },
                    'detections': {
                        'objects': [],
                        'networks': []
                    },
                    'commands': {
                        'arm': None,
                        'scan': None,
                        'deauth': None
                    },
                    'logs': [],
                    'stats': {
                        'total_detections': 0,
                        'alerts_triggered': 0,
                        'uptime': 0,
                        'last_update': int(time.time())
                    }
                })
                logger.info("Database structure initialized")

        except Exception as e:
            logger.error(f"Failed to initialize database structure: {e}")

    # ========================================================================
    # WRITE OPERATIONS
    # ========================================================================

    def update_system_state(self, armed: bool, radar_enabled: bool,
                           deauth_active: bool, deauth_target: Optional[dict],
                           esp_connected: bool):
        """Update system state in Firebase"""
        if not self.initialized:
            return

        try:
            ref = db.reference(FirebasePaths.SYSTEM)
            ref.update({
                'armed': armed,
                'radar_enabled': radar_enabled,
                'deauth_active': deauth_active,
                'deauth_target': deauth_target,
                'esp_connected': esp_connected
            })
        except Exception as e:
            logger.debug(f"Failed to update system state: {e}")

    def update_radar_data(self, current_angle: int, radar_data: List[int]):
        """Update radar data in Firebase (throttled)"""
        if not self.initialized:
            return

        # Throttle updates
        now = time.time()
        if now - self._last_radar_update < self._radar_update_interval:
            return
        self._last_radar_update = now

        try:
            ref = db.reference(FirebasePaths.RADAR)
            ref.update({
                'current_angle': current_angle,
                'data': radar_data
            })
        except Exception as e:
            logger.debug(f"Failed to update radar data: {e}")

    def update_detections(self, objects: List[dict], networks: List[dict]):
        """Update detected objects and networks"""
        if not self.initialized:
            return

        try:
            ref = db.reference(FirebasePaths.DETECTIONS)
            ref.update({
                'objects': objects,
                'networks': networks
            })
        except Exception as e:
            logger.debug(f"Failed to update detections: {e}")

    def add_log(self, level: str, message: str):
        """Add log entry to Firebase"""
        if not self.initialized:
            return

        try:
            ref = db.reference(FirebasePaths.LOGS)
            logs = ref.get() or []

            log_entry = {
                'time': datetime.now().strftime('%H:%M:%S'),
                'level': level,
                'message': message,
                'timestamp': int(time.time())
            }

            logs.append(log_entry)

            # Keep last 100 logs
            if len(logs) > 100:
                logs = logs[-100:]

            ref.set(logs)

        except Exception as e:
            logger.debug(f"Failed to add log: {e}")

    def update_stats(self, total_detections: int, alerts_triggered: int, uptime: int):
        """Update statistics"""
        if not self.initialized:
            return

        try:
            ref = db.reference(FirebasePaths.STATS)
            ref.update({
                'total_detections': total_detections,
                'alerts_triggered': alerts_triggered,
                'uptime': uptime,
                'last_update': int(time.time())
            })
        except Exception as e:
            logger.debug(f"Failed to update stats: {e}")

    # ========================================================================
    # COMMAND LISTENERS
    # ========================================================================

    def start_command_listener(self, on_arm: Callable, on_scan: Callable, on_deauth: Callable):
        """Start listening for remote commands"""
        if not self.initialized:
            return

        self.command_callbacks = {
            'arm': on_arm,
            'scan': on_scan,
            'deauth': on_deauth
        }

        # Listen for arm commands
        def arm_listener(event):
            if event.data and self.command_callbacks.get('arm'):
                action = event.data.get('action')
                if action in ['arm', 'disarm']:
                    logger.info(f"Remote command received: {action}")
                    asyncio.create_task(self.command_callbacks['arm'](action == 'arm'))
                    # Clear command after processing
                    db.reference(FirebasePaths.CMD_ARM).set(None)

        # Listen for scan commands
        def scan_listener(event):
            if event.data and self.command_callbacks.get('scan'):
                if event.data.get('action') == 'scan':
                    logger.info("Remote scan command received")
                    asyncio.create_task(self.command_callbacks['scan']())
                    db.reference(FirebasePaths.CMD_SCAN).set(None)

        # Listen for deauth commands
        def deauth_listener(event):
            if event.data and self.command_callbacks.get('deauth'):
                action = event.data.get('action')
                if action == 'start':
                    target = event.data.get('target')
                    channel = event.data.get('channel')
                    logger.info(f"Remote deauth command: {target}")
                    asyncio.create_task(self.command_callbacks['deauth'](action, target, channel))
                elif action == 'stop':
                    asyncio.create_task(self.command_callbacks['deauth']('stop', None, None))
                db.reference(FirebasePaths.CMD_DEAUTH).set(None)

        try:
            db.reference(FirebasePaths.CMD_ARM).listen(arm_listener)
            db.reference(FirebasePaths.CMD_SCAN).listen(scan_listener)
            db.reference(FirebasePaths.CMD_DEAUTH).listen(deauth_listener)
            logger.info("Command listeners started")
        except Exception as e:
            logger.error(f"Failed to start command listeners: {e}")

    # ========================================================================
    # READ OPERATIONS
    # ========================================================================

    def get_system_state(self) -> Optional[dict]:
        """Get current system state from Firebase"""
        if not self.initialized:
            return None

        try:
            ref = db.reference(FirebasePaths.SYSTEM)
            return ref.get()
        except Exception as e:
            logger.debug(f"Failed to get system state: {e}")
            return None

    def get_commands(self) -> Optional[dict]:
        """Get pending commands"""
        if not self.initialized:
            return None

        try:
            ref = db.reference(FirebasePaths.COMMANDS)
            return ref.get()
        except Exception as e:
            logger.debug(f"Failed to get commands: {e}")
            return None

    # ========================================================================
    # CLEANUP
    # ========================================================================

    def cleanup(self):
        """Cleanup Firebase connection"""
        if self.initialized and self.app:
            try:
                firebase_admin.delete_app(self.app)
                logger.info("Firebase connection closed")
            except:
                pass


# Global instance
firebase_manager = FirebaseManager()
