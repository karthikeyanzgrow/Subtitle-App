import os
import subprocess

def hex_to_ass_color(hex_color: str) -> str:
    """
    Converts #RRGGBB to ASS color format &H00BBGGRR
    """
    hex_color = hex_color.lstrip('#')
    if len(hex_color) != 6:
        return "&H00FFFFFF" # Default white
    r, g, b = hex_color[0:2], hex_color[2:4], hex_color[4:6]
    return f"&H00{b}{g}{r}"

def format_ass_time(seconds: float) -> str:
    """
    Format time for ASS: H:MM:SS.cs (centiseconds)
    """
    hours = int(seconds // 3600)
    minutes = int((seconds % 3600) // 60)
    secs = seconds % 60
    return f"{hours}:{minutes:02d}:{secs:05.2f}"

def generate_ass_file(transcript: list, output_path: str, style_opts: dict):
    """
    Generates an ASS subtitle file with custom styling.
    """
    font_name = style_opts.get("fontName", "Arial")
    font_size = style_opts.get("fontSize", 24)
    primary_color = hex_to_ass_color(style_opts.get("primaryColor", "#FFFFFF"))
    outline_color = hex_to_ass_color(style_opts.get("outlineColor", "#000000"))
    outline_size = style_opts.get("outlineSize", 1)
    shadow_size = style_opts.get("shadowSize", 0)
    
    style_mode = style_opts.get("styleMode", "outline")
    bg_color = hex_to_ass_color(style_opts.get("bgColor", "#000000"))
    margin_v = style_opts.get("marginV", 50)
    
    if style_mode == "box":
        border_style = 3
        ass_outline = bg_color
        ass_back = bg_color
    elif style_mode == "rounded":
        border_style = 1
        ass_outline = bg_color
        ass_back = bg_color # technically shadow color in mode 1, but we forced shadow=0 in frontend
    else:
        border_style = 1
        ass_outline = outline_color
        ass_back = "&H80000000" # default shadow color fallback
    
    ass_header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,{font_name},{font_size},{primary_color},&H000000FF,{ass_outline},{ass_back},0,0,0,0,100,100,0,0,{border_style},{outline_size},{shadow_size},2,10,10,{margin_v},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    with open(output_path, "w", encoding="utf-8") as f:
        f.write(ass_header)
        remove_punct = style_opts.get("removePunctuation", False)
        for segment in transcript:
            start_t = format_ass_time(segment["start"])
            end_t = format_ass_time(segment["end"])
            text = segment["text"].strip()
            if remove_punct:
                text = text.replace(".", "").replace(",", "")
            text = text.replace("\n", "\\N")
            f.write(f"Dialogue: 0,{start_t},{end_t},Default,,0,0,0,,{text}\n")


def burn_subtitles(video_path: str, ass_path: str, output_path: str, fonts_dir: str = None, preview_timestamp: str = None):
    """
    Uses ffmpeg to burn the ASS subtitles into the video.
    If preview_timestamp is provided, it extracts a single image frame at that timestamp for instant preview.
    """
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    
    rel_video_path = os.path.relpath(video_path, base_dir)
    rel_ass_path = os.path.relpath(ass_path, base_dir)
    rel_output_path = os.path.relpath(output_path, base_dir)
    
    rel_ass_path_unix = rel_ass_path.replace('\\', '/')
    
    vf_arg = f"ass='{rel_ass_path_unix}'"
    if fonts_dir:
        rel_fonts_dir = os.path.relpath(fonts_dir, base_dir)
        rel_fonts_dir_unix = rel_fonts_dir.replace('\\', '/')
        vf_arg += f":fontsdir='{rel_fonts_dir_unix}'"
        
    import imageio_ffmpeg
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    
    if preview_timestamp:
        # Fast seeking and extract a 15-second clip using ultra-fast NVIDIA hardware encoding
        cmd = [
            ffmpeg_exe, "-y", 
            "-ss", preview_timestamp,
            "-i", rel_video_path, 
            "-t", "15",
            "-vf", vf_arg,
            "-c:v", "h264_nvenc",
            "-preset", "p1",  # Fastest setting for instant preview
            "-c:a", "copy",
            rel_output_path
        ]
    else:
        # Full render using high-quality NVIDIA hardware encoding
        cmd = [
            ffmpeg_exe, "-y", 
            "-i", rel_video_path, 
            "-vf", vf_arg,
            "-c:v", "h264_nvenc",
            "-preset", "p4",  # High quality balanced setting
            "-c:a", "copy",
            rel_output_path
        ]
    
    print(f"Running ffmpeg from {base_dir}: {' '.join(cmd)}")
    subprocess.run(cmd, check=True, cwd=base_dir)
