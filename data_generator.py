import socket
import time
import json
import random
from datetime import datetime

HOST = '127.0.0.1'
PORT = 9999

def start_server():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind((HOST, PORT))
        s.listen()
        print(f"Data Generator listening on {HOST}:{PORT}")
        conn, addr = s.accept()
        with conn:
            print(f"Connected by {addr}")
            # Base logic
            cpu_usage = 30.0
            memory_usage = 40.0
            
            while True:
                # Add some random walk
                cpu_usage = max(0.0, min(100.0, cpu_usage + random.uniform(-2, 2)))
                memory_usage = max(0.0, min(100.0, memory_usage + random.uniform(-1, 1)))

                # Introduce random anomalies (~2% chance)
                is_anomaly = random.random() < 0.02
                if is_anomaly:
                    cpu_usage = random.uniform(85, 100) # Spike
                    
                data = {
                    "timestamp": datetime.utcnow().isoformat() + "Z",
                    "cpu_usage": round(cpu_usage, 2),
                    "memory_usage": round(memory_usage, 2)
                }
                
                msg = json.dumps(data) + "\n"
                try:
                    conn.sendall(msg.encode('utf-8'))
                    print(f"Sent: {data}")
                    time.sleep(1) # Send 1 record per second
                except Exception as e:
                    print(f"Connection lost: {e}")
                    break

if __name__ == "__main__":
    while True:
        try:
            start_server()
        except KeyboardInterrupt:
            print("Shutting down generator...")
            break
        except Exception as e:
            print(f"Server error: {e}, restarting in 2 seconds...")
            time.sleep(2)
