from fastapi import FastAPI, File, UploadFile, Form, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
import os
import shutil
import uuid
from backend.transcriber import transcribe_video
from backend.video_processor import generate_ass_file, burn_subtitles
import json

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UPLOADS_DIR = os.path.join(BASE_DIR, "uploads")
OUTPUTS_DIR = os.path.join(BASE_DIR, "outputs")
FONTS_DIR = os.path.join(BASE_DIR, "fonts")
FRONTEND_DIR = os.path.join(BASE_DIR, "frontend")

# Ensure directories exist
for d in [UPLOADS_DIR, OUTPUTS_DIR, FONTS_DIR]:
    os.makedirs(d, exist_ok=True)

# Mount frontend files
app.mount("/static", StaticFiles(directory=FRONTEND_DIR), name="static")

@app.get("/")
def index():
    return FileResponse(os.path.join(FRONTEND_DIR, "index.html"))

@app.post("/api/transcribe")
async def api_transcribe(video: UploadFile = File(...)):
    if not video.filename.endswith((".mp4", ".mov", ".mkv")):
        raise HTTPException(status_code=400, detail="Invalid video format")
        
    task_id = str(uuid.uuid4())
    video_path = os.path.join(UPLOADS_DIR, f"{task_id}_{video.filename}")
    
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)
        
    transcript = transcribe_video(video_path)
    
    return {
        "task_id": task_id,
        "video_filename": video.filename,
        "transcript": transcript
    }

@app.post("/api/process")
async def api_process(
    task_id: str = Form(...),
    video_filename: str = Form(...),
    transcript_json: str = Form(...),
    font_file: UploadFile = File(None),
    font_name: str = Form("Arial"),
    font_size: int = Form(24),
    primary_color: str = Form("#FFFFFF"),
    outline_color: str = Form("#000000"),
    outline_size: int = Form(2),
    shadow_size: int = Form(0),
    preview_only: bool = Form(False)
):
    video_path = os.path.join(UPLOADS_DIR, f"{task_id}_{video_filename}")
    if not os.path.exists(video_path):
        raise HTTPException(status_code=404, detail="Video not found")
        
    try:
        transcript = json.loads(transcript_json)
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid transcript format")
        
    if font_file:
        font_path = os.path.join(FONTS_DIR, font_file.filename)
        with open(font_path, "wb") as buffer:
            shutil.copyfileobj(font_file.file, buffer)
        font_name = os.path.splitext(font_file.filename)[0]

    style_opts = {
        "fontName": font_name,
        "fontSize": font_size,
        "primaryColor": primary_color,
        "outlineColor": outline_color,
        "outlineSize": outline_size,
        "shadowSize": shadow_size
    }
    
    prefix = "preview_" if preview_only else "subtitled_"
    ass_path = os.path.join(OUTPUTS_DIR, f"{prefix}{task_id}.ass")
    generate_ass_file(transcript, ass_path, style_opts)
    
    # Generate an image (.jpg) for preview, or video (.mp4) for final
    ext = ".jpg" if preview_only else ".mp4"
    output_filename = f"{prefix}{task_id}{ext}"
    output_path = os.path.join(OUTPUTS_DIR, output_filename)
    
    preview_timestamp = None
    if preview_only:
        # Pick the middle of the first transcript segment, or default to 5 seconds
        if transcript and len(transcript) > 0:
            midpoint = (transcript[0]["start"] + transcript[0]["end"]) / 2.0
        else:
            midpoint = 5.0
        
        # format seconds to HH:MM:SS.mmm
        h = int(midpoint // 3600)
        m = int((midpoint % 3600) // 60)
        s = midpoint % 60
        preview_timestamp = f"{h:02d}:{m:02d}:{s:06.3f}"
    
    burn_subtitles(video_path, ass_path, output_path, fonts_dir=FONTS_DIR, preview_timestamp=preview_timestamp)
    
    return {"download_url": f"/api/download/{output_filename}"}

@app.get("/api/download/{filename}")
def download_file(filename: str):
    file_path = os.path.join(OUTPUTS_DIR, filename)
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="File not found")
    
    import mimetypes
    mime_type, _ = mimetypes.guess_type(file_path)
    return FileResponse(file_path, media_type=mime_type, filename=filename)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
