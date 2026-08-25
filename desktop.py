import threading
import uvicorn
import time
import requests
import webbrowser
import sys
from backend.main import app

def start_server():
    uvicorn.run(app, host="127.0.0.1", port=8123, log_level="error")

if __name__ == '__main__':
    print("Starting Auto Subtitle Pro AI Server...")
    
    # Start the FastAPI server in a background thread
    server_thread = threading.Thread(target=start_server, daemon=True)
    server_thread.start()
    
    # Wait for the server to be ready before opening the window
    server_ready = False
    for _ in range(30):
        try:
            response = requests.get("http://127.0.0.1:8123/")
            if response.status_code == 200:
                server_ready = True
                break
        except requests.ConnectionError:
            time.sleep(0.5)
            
    if not server_ready:
        print("Failed to start local server.")
        sys.exit(1)
        
    print("Server ready! Opening in your browser...")
    webbrowser.open('http://127.0.0.1:8123')
    
    # Keep the main thread alive so the daemon server doesn't die
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("Shutting down...")
        sys.exit(0)
