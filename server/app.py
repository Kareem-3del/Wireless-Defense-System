"""
============================================================================
DRONE DEFENSE SYSTEM - PYTHON SERVER
============================================================================
Author: Kareem-3del
Engineering College Project - Military Grade Drone Detection

This server:
- Serves the web dashboard
- Proxies requests to ESP8266
- Provides additional processing and logging
- Handles WebSocket for real-time updates
============================================================================
"""

import asyncio
import json
import logging
import os
import time
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional

import aiohttp
from aiohttp import web, ClientSession, ClientTimeout
import aiohttp_cors

# Firebase support (optional)
try:
    from firebase_manager import firebase_manager, FIREBASE_AVAILABLE
except ImportError:
    FIREBASE_AVAILABLE = False
    firebase_manager = None

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s | %(levelname)s | %(message)s',
    datefmt='%Y-%m-%d %H:%M:%S'
)
logger = logging.getLogger(__name__)

# ============================================================================
# CONFIGURATION
# ============================================================================

class Config:
    """Server configuration"""
    HOST = '0.0.0.0'
    PORT = 5000
    ESP_IP = '192.168.4.1'  # ESP8266 AP IP
    ESP_PORT = 80
    STATIC_PATH = Path(__file__).parent / 'static'
    TEMPLATES_PATH = Path(__file__).parent / 'templates'
    UPDATE_INTERVAL = 0.1  # seconds
    CONNECTION_TIMEOUT = 5  # seconds


# ============================================================================
# DATA MODELS
# ============================================================================

class DetectedObject:
    """Represents a detected object"""
    def __init__(self, angle: int, distance: int, moving: bool = False):
        self.angle = angle
        self.distance = distance
        self.moving = moving
        self.first_seen = datetime.now()
        self.last_seen = datetime.now()
        self.threat_level = self._calculate_threat()

    def _calculate_threat(self) -> str:
        if self.distance < 30:
            return 'critical'
        elif self.distance < 60:
            return 'high'
        elif self.distance < 100:
            return 'medium'
        return 'low'

    def to_dict(self) -> dict:
        return {
            'angle': self.angle,
            'distance': self.distance,
            'moving': self.moving,
            'threat': self.threat_level,
            'duration': (datetime.now() - self.first_seen).seconds
        }


class WiFiNetwork:
    """Represents a detected WiFi network"""
    def __init__(self, ssid: str, bssid: str, channel: int, rssi: int, is_drone: bool):
        self.ssid = ssid
        self.bssid = bssid
        self.channel = channel
        self.rssi = rssi
        self.is_drone = is_drone
        self.first_seen = datetime.now()

    def to_dict(self) -> dict:
        return {
            'ssid': self.ssid,
            'bssid': self.bssid,
            'channel': self.channel,
            'rssi': self.rssi,
            'isDrone': self.is_drone
        }


class SystemState:
    """Global system state"""
    def __init__(self):
        self.armed = True
        self.radar_enabled = True
        self.deauth_active = False
        self.deauth_target = None
        self.current_angle = 90
        self.objects: List[DetectedObject] = []
        self.networks: List[WiFiNetwork] = []
        self.logs: List[dict] = []
        self.radar_data = [400] * 180  # Initialize with max distance
        self.esp_connected = False
        self.firebase_connected = False
        self.start_time = datetime.now()
        self.total_detections = 0
        self.alerts_triggered = 0


# ============================================================================
# DRONE DEFENSE SERVER
# ============================================================================

class DroneDefenseServer:
    """Main server class"""

    def __init__(self):
        self.config = Config()
        self.state = SystemState()
        self.app = web.Application()
        self.websockets: List[web.WebSocketResponse] = []
        self.session: Optional[ClientSession] = None
        self._setup_routes()
        self._setup_cors()

    def _setup_routes(self):
        """Configure server routes"""
        # Static files
        self.app.router.add_static('/static', self.config.STATIC_PATH)

        # API routes
        self.app.router.add_get('/', self.handle_index)
        self.app.router.add_get('/ws', self.handle_websocket)
        self.app.router.add_get('/api/status', self.handle_status)
        self.app.router.add_get('/api/radar', self.handle_radar)
        self.app.router.add_get('/api/networks', self.handle_networks)
        self.app.router.add_post('/api/scan', self.handle_scan)
        self.app.router.add_post('/api/arm', self.handle_arm)
        self.app.router.add_post('/api/disarm', self.handle_disarm)
        self.app.router.add_post('/api/deauth/start', self.handle_deauth_start)
        self.app.router.add_post('/api/deauth/stop', self.handle_deauth_stop)
        self.app.router.add_get('/api/logs', self.handle_logs)

        # ESP8266 proxy routes
        self.app.router.add_get('/esp/{path:.*}', self.proxy_esp)
        self.app.router.add_post('/esp/{path:.*}', self.proxy_esp)

    def _setup_cors(self):
        """Configure CORS"""
        cors = aiohttp_cors.setup(self.app, defaults={
            "*": aiohttp_cors.ResourceOptions(
                allow_credentials=True,
                expose_headers="*",
                allow_headers="*",
                allow_methods="*"
            )
        })

        for route in list(self.app.router.routes()):
            cors.add(route)

    # ========================================================================
    # HTTP HANDLERS
    # ========================================================================

    async def handle_index(self, request: web.Request) -> web.Response:
        """Serve main dashboard page"""
        index_path = self.config.TEMPLATES_PATH / 'index.html'
        return web.FileResponse(index_path)

    async def handle_status(self, request: web.Request) -> web.Response:
        """Return current system status"""
        uptime = (datetime.now() - self.state.start_time).seconds

        data = {
            'armed': self.state.armed,
            'radarEnabled': self.state.radar_enabled,
            'deauthActive': self.state.deauth_active,
            'deauthTarget': self.state.deauth_target,
            'currentAngle': self.state.current_angle,
            'espConnected': self.state.esp_connected,
            'firebaseConnected': self.state.firebase_connected,
            'objectCount': len(self.state.objects),
            'networkCount': len(self.state.networks),
            'objects': [obj.to_dict() for obj in self.state.objects],
            'uptime': uptime,
            'totalDetections': self.state.total_detections,
            'alertsTriggered': self.state.alerts_triggered
        }

        return web.json_response(data)

    async def handle_radar(self, request: web.Request) -> web.Response:
        """Return radar scan data"""
        data = {
            'angle': self.state.current_angle,
            'data': [{'a': i, 'd': d} for i, d in enumerate(self.state.radar_data)]
        }
        return web.json_response(data)

    async def handle_networks(self, request: web.Request) -> web.Response:
        """Return detected networks"""
        data = {
            'networks': [net.to_dict() for net in self.state.networks],
            'count': len(self.state.networks)
        }
        return web.json_response(data)

    async def handle_scan(self, request: web.Request) -> web.Response:
        """Trigger WiFi scan"""
        self._add_log('info', 'WiFi scan initiated')

        try:
            esp_data = await self._fetch_esp('/scan')
            if esp_data:
                self.state.networks = [
                    WiFiNetwork(
                        ssid=n.get('ssid', ''),
                        bssid=n.get('bssid', ''),
                        channel=n.get('channel', 0),
                        rssi=n.get('rssi', -100),
                        is_drone=n.get('isDrone', False)
                    )
                    for n in esp_data.get('networks', [])
                ]

                drone_count = sum(1 for n in self.state.networks if n.is_drone)
                self._add_log('info', f'Scan complete: {len(self.state.networks)} networks, {drone_count} potential drones')

                if drone_count > 0:
                    self._add_log('alert', 'DRONE SIGNATURE DETECTED!')
                    self.state.alerts_triggered += 1

                return web.json_response({'status': 'success', 'networks': [n.to_dict() for n in self.state.networks]})
        except Exception as e:
            self._add_log('error', f'Scan failed: {str(e)}')

        return web.json_response({'status': 'error', 'message': 'Scan failed'}, status=500)

    async def handle_arm(self, request: web.Request) -> web.Response:
        """Arm the system"""
        self.state.armed = True
        self._add_log('info', 'System ARMED')

        try:
            await self._fetch_esp('/arm')
        except:
            pass

        await self._broadcast({'type': 'status', 'armed': True})
        return web.json_response({'armed': True})

    async def handle_disarm(self, request: web.Request) -> web.Response:
        """Disarm the system"""
        self.state.armed = False
        self.state.deauth_active = False
        self._add_log('info', 'System DISARMED')

        try:
            await self._fetch_esp('/disarm')
        except:
            pass

        await self._broadcast({'type': 'status', 'armed': False})
        return web.json_response({'armed': False})

    async def handle_deauth_start(self, request: web.Request) -> web.Response:
        """Start deauthentication attack"""
        data = await request.json()
        bssid = data.get('bssid')
        channel = data.get('channel')
        ssid = data.get('ssid', 'Unknown')

        if not bssid or not channel:
            return web.json_response({'error': 'Missing bssid or channel'}, status=400)

        self.state.deauth_active = True
        self.state.deauth_target = {'bssid': bssid, 'channel': channel, 'ssid': ssid}
        self._add_log('alert', f'Deauth attack started on {ssid} ({bssid})')

        try:
            await self._post_esp('/deauth/start', {'bssid': bssid, 'channel': channel})
        except:
            pass

        await self._broadcast({'type': 'deauth', 'active': True, 'target': self.state.deauth_target})
        return web.json_response({'status': 'started', 'target': bssid})

    async def handle_deauth_stop(self, request: web.Request) -> web.Response:
        """Stop deauthentication attack"""
        self.state.deauth_active = False
        target = self.state.deauth_target
        self.state.deauth_target = None
        self._add_log('info', 'Deauth attack stopped')

        try:
            await self._fetch_esp('/deauth/stop')
        except:
            pass

        await self._broadcast({'type': 'deauth', 'active': False})
        return web.json_response({'status': 'stopped'})

    async def handle_logs(self, request: web.Request) -> web.Response:
        """Return activity logs"""
        return web.json_response({'logs': self.state.logs[-100:]})

    # ========================================================================
    # WEBSOCKET
    # ========================================================================

    async def handle_websocket(self, request: web.Request) -> web.WebSocketResponse:
        """Handle WebSocket connections for real-time updates"""
        ws = web.WebSocketResponse()
        await ws.prepare(request)

        self.websockets.append(ws)
        logger.info(f'WebSocket client connected. Total: {len(self.websockets)}')

        # Send initial state
        await ws.send_json({
            'type': 'init',
            'state': {
                'armed': self.state.armed,
                'radarEnabled': self.state.radar_enabled,
                'currentAngle': self.state.current_angle,
                'objects': [obj.to_dict() for obj in self.state.objects]
            }
        })

        try:
            async for msg in ws:
                if msg.type == aiohttp.WSMsgType.TEXT:
                    data = json.loads(msg.data)
                    await self._handle_ws_message(ws, data)
                elif msg.type == aiohttp.WSMsgType.ERROR:
                    logger.error(f'WebSocket error: {ws.exception()}')
        finally:
            self.websockets.remove(ws)
            logger.info(f'WebSocket client disconnected. Total: {len(self.websockets)}')

        return ws

    async def _handle_ws_message(self, ws: web.WebSocketResponse, data: dict):
        """Handle incoming WebSocket messages"""
        msg_type = data.get('type')

        if msg_type == 'ping':
            await ws.send_json({'type': 'pong'})
        elif msg_type == 'arm':
            await self.handle_arm(None)
        elif msg_type == 'disarm':
            await self.handle_disarm(None)

    async def _broadcast(self, data: dict):
        """Broadcast message to all connected WebSocket clients"""
        if not self.websockets:
            return

        for ws in self.websockets[:]:  # Copy list to avoid modification during iteration
            try:
                await ws.send_json(data)
            except:
                self.websockets.remove(ws)

    # ========================================================================
    # ESP8266 COMMUNICATION
    # ========================================================================

    async def _fetch_esp(self, path: str) -> Optional[dict]:
        """Fetch data from ESP8266"""
        if not self.session:
            return None

        url = f'http://{self.config.ESP_IP}:{self.config.ESP_PORT}{path}'

        try:
            async with self.session.get(url) as response:
                if response.status == 200:
                    self.state.esp_connected = True
                    return await response.json()
        except Exception as e:
            self.state.esp_connected = False
            logger.debug(f'ESP communication error: {e}')

        return None

    async def _post_esp(self, path: str, data: dict) -> Optional[dict]:
        """Post data to ESP8266"""
        if not self.session:
            return None

        url = f'http://{self.config.ESP_IP}:{self.config.ESP_PORT}{path}'

        try:
            async with self.session.post(url, data=data) as response:
                if response.status == 200:
                    return await response.json()
        except Exception as e:
            logger.debug(f'ESP POST error: {e}')

        return None

    async def proxy_esp(self, request: web.Request) -> web.Response:
        """Proxy requests to ESP8266"""
        path = request.match_info.get('path', '')
        url = f'http://{self.config.ESP_IP}:{self.config.ESP_PORT}/{path}'

        try:
            if request.method == 'GET':
                async with self.session.get(url) as response:
                    data = await response.read()
                    return web.Response(
                        body=data,
                        content_type=response.content_type,
                        status=response.status
                    )
            elif request.method == 'POST':
                body = await request.read()
                async with self.session.post(url, data=body) as response:
                    data = await response.read()
                    return web.Response(
                        body=data,
                        content_type=response.content_type,
                        status=response.status
                    )
        except Exception as e:
            return web.json_response({'error': str(e)}, status=502)

    # ========================================================================
    # BACKGROUND TASKS
    # ========================================================================

    async def _poll_esp(self):
        """Continuously poll ESP8266 for updates"""
        while True:
            try:
                # Fetch radar data
                radar_data = await self._fetch_esp('/radar')
                if radar_data:
                    self.state.current_angle = radar_data.get('angle', 90)
                    for point in radar_data.get('data', []):
                        angle = point.get('a', 0)
                        distance = point.get('d', 400)
                        if 0 <= angle < 180:
                            self.state.radar_data[angle] = distance

                # Fetch status
                status_data = await self._fetch_esp('/status')
                if status_data:
                    self.state.armed = status_data.get('armed', True)

                    # Update objects
                    new_objects = []
                    for obj in status_data.get('objects', []):
                        new_objects.append(DetectedObject(
                            angle=obj.get('angle', 0),
                            distance=obj.get('distance', 400),
                            moving=obj.get('moving', False)
                        ))

                    # Check for new detections
                    if len(new_objects) > len(self.state.objects):
                        self.state.total_detections += len(new_objects) - len(self.state.objects)
                        self._add_log('warning', f'New object detected! Total: {len(new_objects)}')

                    self.state.objects = new_objects

                # Broadcast updates
                await self._broadcast({
                    'type': 'update',
                    'angle': self.state.current_angle,
                    'objects': [obj.to_dict() for obj in self.state.objects],
                    'radarData': self.state.radar_data,
                    'armed': self.state.armed,
                    'deauthActive': self.state.deauth_active
                })

            except Exception as e:
                logger.debug(f'Poll error: {e}')

            await asyncio.sleep(self.config.UPDATE_INTERVAL)

    # ========================================================================
    # LOGGING
    # ========================================================================

    def _add_log(self, level: str, message: str):
        """Add log entry"""
        log_entry = {
            'time': datetime.now().strftime('%H:%M:%S'),
            'level': level,
            'message': message
        }
        self.state.logs.append(log_entry)

        # Keep last 500 logs
        if len(self.state.logs) > 500:
            self.state.logs = self.state.logs[-500:]

        # Also log to console
        if level == 'error':
            logger.error(message)
        elif level == 'alert':
            logger.warning(message)
        else:
            logger.info(message)

    # ========================================================================
    # SERVER LIFECYCLE
    # ========================================================================

    async def start(self):
        """Start the server"""
        # Create HTTP session
        timeout = ClientTimeout(total=self.config.CONNECTION_TIMEOUT)
        self.session = ClientSession(timeout=timeout)

        # Initialize Firebase if available
        if firebase_manager:
            self.state.firebase_connected = firebase_manager.initialize()
            if self.state.firebase_connected:
                self._add_log('info', 'Firebase connected - Remote control enabled!')
                # Start Firebase sync task
                asyncio.create_task(self._sync_firebase())
            else:
                self._add_log('warning', 'Firebase not configured - Running in local mode')

        # Start background tasks
        asyncio.create_task(self._poll_esp())

        self._add_log('info', 'Drone Defense Server starting...')
        self._add_log('info', f'Dashboard: http://localhost:{self.config.PORT}')
        self._add_log('info', f'ESP8266 target: {self.config.ESP_IP}')

    async def _sync_firebase(self):
        """Sync state to Firebase periodically"""
        while True:
            try:
                if firebase_manager and self.state.firebase_connected:
                    # Update system state
                    firebase_manager.update_system_state(
                        armed=self.state.armed,
                        radar_enabled=self.state.radar_enabled,
                        deauth_active=self.state.deauth_active,
                        deauth_target=self.state.deauth_target,
                        esp_connected=self.state.esp_connected
                    )

                    # Update radar data
                    firebase_manager.update_radar_data(
                        current_angle=self.state.current_angle,
                        radar_data=self.state.radar_data
                    )

                    # Update detections
                    firebase_manager.update_detections(
                        objects=[obj.to_dict() for obj in self.state.objects],
                        networks=[net.to_dict() for net in self.state.networks]
                    )

                    # Update stats
                    uptime = (datetime.now() - self.state.start_time).seconds
                    firebase_manager.update_stats(
                        total_detections=self.state.total_detections,
                        alerts_triggered=self.state.alerts_triggered,
                        uptime=uptime
                    )

            except Exception as e:
                logger.debug(f'Firebase sync error: {e}')

            await asyncio.sleep(0.2)  # Sync every 200ms

    async def cleanup(self):
        """Cleanup on shutdown"""
        if self.session:
            await self.session.close()

        for ws in self.websockets:
            await ws.close()

        # Cleanup Firebase
        if firebase_manager:
            firebase_manager.cleanup()

        self._add_log('info', 'Server shutdown complete')


# ============================================================================
# STARTUP BANNER
# ============================================================================

def print_banner():
    """Print startup banner"""
    banner = """
    +===================================================================+
    |                                                                   |
    |        DRONE DEFENSE SYSTEM                                       |
    |                                                                   |
    |        ____  ____   ___  _   _ _____                              |
    |       |  _ \\|  _ \\ / _ \\| \\ | | ____|                             |
    |       | | | | |_) | | | |  \\| |  _|                               |
    |       | |_| |  _ <| |_| | |\\  | |___                              |
    |       |____/|_| \\_\\\\___/|_| \\_|_____|                             |
    |                                                                   |
    |        ____  _____ _____ _____ _   _ ____  _____                  |
    |       |  _ \\| ____|  ___| ____| \\ | / ___|| ____|                 |
    |       | | | |  _| | |_  |  _| |  \\| \\___ \\|  _|                   |
    |       | |_| | |___|  _| | |___| |\\  |___) | |___                  |
    |       |____/|_____|_|   |_____|_| \\_|____/|_____|                 |
    |                                                                   |
    |                   Military Grade Detection System                 |
    |                        Author: Kareem-3del                        |
    |                                                                   |
    +===================================================================+
    """
    print(banner)


# ============================================================================
# MAIN ENTRY POINT
# ============================================================================

async def init_app():
    """Initialize the application"""
    server = DroneDefenseServer()

    async def on_startup(app):
        await server.start()

    async def on_cleanup(app):
        await server.cleanup()

    server.app.on_startup.append(on_startup)
    server.app.on_cleanup.append(on_cleanup)

    return server.app


def main():
    """Main entry point"""
    print_banner()

    print("\n  Starting server...")
    print(f"  Dashboard will be available at: http://localhost:{Config.PORT}")
    print(f"  Connect to ESP8266 AP: 'DroneDefense_AP' (password: defense123)")
    print(f"  Then open the dashboard in your browser\n")

    app = asyncio.get_event_loop().run_until_complete(init_app())
    web.run_app(app, host=Config.HOST, port=Config.PORT, print=None)


if __name__ == '__main__':
    main()
