import os
import whisper
from datetime import timedelta
import torch

# Initialize the model globally to avoid loading it on every request
MODEL_SIZE = "small" 
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
print(f"Loading Whisper model '{MODEL_SIZE}' on {DEVICE}...")
model = whisper.load_model(MODEL_SIZE, device=DEVICE)

def format_timestamp(seconds: float):
    td = timedelta(seconds=seconds)
    hours, remainder = divmod(td.seconds, 3600)
    minutes, seconds = divmod(remainder, 60)
    milliseconds = td.microseconds // 1000
    return f"{hours:02d}:{minutes:02d}:{seconds:02d},{milliseconds:03d}"

def transcribe_video(video_path: str) -> list:
    """
    Transcribes the video and returns a list of short, dynamic dictionaries with start, end, and text.
    """
    print(f"Transcribing {video_path} on {DEVICE}...")
    result = model.transcribe(video_path, word_timestamps=True)
    
    transcript = []
    current_chunk = []
    current_start = None
    
    # We group words into small chunks (max 3-4 words) for professional, dynamic subtitles
    for segment in result.get("segments", []):
        for word_info in segment.get("words", []):
            word = word_info["word"].strip()
            if not word:
                continue
                
            start = word_info["start"]
            end = word_info["end"]
            
            if not current_chunk:
                current_start = start
                
            current_chunk.append(word)
            
            # Break chunk if it reaches 7 words, or if it ends with punctuation
            if len(current_chunk) >= 7 or word.endswith(('.', ',', '!', '?')):
                transcript.append({
                    "id": len(transcript),
                    "start": current_start,
                    "end": end,
                    "text": " ".join(current_chunk),
                    "start_format": format_timestamp(current_start),
                    "end_format": format_timestamp(end)
                })
                current_chunk = []
                
    # Add any remaining words
    if current_chunk:
        transcript.append({
            "id": len(transcript),
            "start": current_start,
            "end": end,
            "text": " ".join(current_chunk),
            "start_format": format_timestamp(current_start),
            "end_format": format_timestamp(end)
        })
        
    return transcript
