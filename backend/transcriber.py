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

def parse_srt(srt_content: str) -> list:
    """
    Parses SRT file content into the same list of dictionary format 
    used by the Whisper transcription.
    """
    import re
    
    transcript = []
    # Split by double newline to get blocks
    blocks = srt_content.strip().replace('\r\n', '\n').split('\n\n')
    
    for block in blocks:
        lines = block.split('\n')
        if len(lines) >= 3:
            # line 0 is index, line 1 is timestamps, line 2+ is text
            time_line = lines[1]
            text = " ".join(lines[2:]).strip()
            
            # 00:00:00,000 --> 00:00:02,080
            match = re.search(r'(\d{2}:\d{2}:\d{2},\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2},\d{3})', time_line)
            if match:
                start_str, end_str = match.groups()
                
                # Convert to seconds
                def time_to_sec(t_str):
                    h, m, s_ms = t_str.split(':')
                    s, ms = s_ms.split(',')
                    return int(h)*3600 + int(m)*60 + int(s) + int(ms)/1000.0
                
                transcript.append({
                    "id": len(transcript),
                    "start": time_to_sec(start_str),
                    "end": time_to_sec(end_str),
                    "text": text,
                    "start_format": start_str,
                    "end_format": end_str
                })
                
    return transcript
