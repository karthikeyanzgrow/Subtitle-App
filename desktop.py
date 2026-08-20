import webview
import threading
import uvicorn
import time
import requests
from backend.main import app

def start_server():
    uvicorn.run(app, host="127.0.0.1", port=8123, log_level="error")

if __name__ == '__main__':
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
        exit(1)
        
    # Open the native desktop window pointing to our local server
    webview.create_window(
        title='Auto Subtitle Pro', 
        url='http://127.0.0.1:8123', 
        width=1200, 
        height=800,
        background_color='#000000'
    )
    webview.start()
