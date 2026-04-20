from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from typing import List, Dict, Any

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        print(f"Client connected. Total clients: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
            print(f"Client disconnected...")

    async def broadcast(self, message: Dict[str, Any]):
        disconnected = []
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except Exception as e:
                print(f"Error sending to client: {e}")
                disconnected.append(connection)
                
        for dead_conn in disconnected:
            self.disconnect(dead_conn)

manager = ConnectionManager()

import logging
import os

# Setup anomaly logger
os.makedirs("logs", exist_ok=True)
logging.basicConfig(
    filename="logs/anomalies.log",
    level=logging.INFO,
    format="%(asctime)s - %(message)s"
)
anomaly_logger = logging.getLogger("anomaly_logger")

@app.post("/ingest")
async def ingest_data(payload: List[Dict[str, Any]]):
    print(f"Received batch of size: {len(payload)}")
    for record in payload:
        if record.get("is_anomaly"):
            anomaly_logger.info(f"ANOMALY DETECTED: {record}")
        await manager.broadcast(record)
    return {"status": "ok", "processed_records": len(payload)}

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)
