let currentTaskId = null;
let currentVideoFilename = null;
let currentTranscript = null;

const videoInput = document.getElementById('videoInput');
const transcribeBtn = document.getElementById('transcribeBtn');
const uploadStatus = document.getElementById('uploadStatus');

const step1 = document.getElementById('step1');
const step2 = document.getElementById('step2');
const step3 = document.getElementById('step3');

const transcriptEditor = document.getElementById('transcriptEditor');
const processBtn = document.getElementById('processBtn');
const processStatus = document.getElementById('processStatus');

transcribeBtn.addEventListener('click', async () => {
    const videoFile = document.getElementById('videoInput').files[0];
    
    if (!videoFile) {
        alert("Please select a video file first!");
        return;
    }

    const formData = new FormData();
    formData.append("video_file", videoFile);

    transcribeBtn.disabled = true;
    document.getElementById('transcribeBtnText').textContent = "Processing...";
    uploadStatus.querySelector('#uploadStatusText').textContent = "Transcribing using local AI...";
    uploadStatus.classList.remove('hidden');

    try {
        const response = await fetch('/api/transcribe', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            throw new Error(await response.text());
        }

        const data = await response.json();
        
        currentTaskId = data.task_id;
        currentVideoFilename = data.video_filename;
        currentTranscript = data.transcript;
        
        renderTranscript();
        
        step1.classList.add('hidden');
        step2.classList.remove('hidden');
    } catch (err) {
        console.error(err);
        uploadStatus.querySelector('#uploadStatusText').textContent = "Error: " + err.message;
    } finally {
        transcribeBtn.disabled = false;
        document.getElementById('transcribeBtnText').textContent = "Start Processing";
    }
});
document.getElementById('exportSrtBtn')?.addEventListener('click', () => {
    if (!currentTranscript || currentTranscript.length === 0) return;
    
    function formatSrtTime(seconds) {
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = Math.floor(seconds % 60);
        const ms = Math.floor((seconds % 1) * 1000);
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
    }

    let srtText = "";
    currentTranscript.forEach((seg, index) => {
        srtText += `${index + 1}\n`;
        srtText += `${formatSrtTime(seg.start)} --> ${formatSrtTime(seg.end)}\n`;
        srtText += `${seg.text}\n\n`;
    });
    
    const blob = new Blob([srtText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = currentVideoFilename ? currentVideoFilename.replace(/\.[^/.]+$/, "") + ".srt" : "subtitles.srt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
});
function renderTranscript() {
    transcriptEditor.innerHTML = '';
    
    currentTranscript.forEach((segment, index) => {
        const div = document.createElement('div');
        div.className = 'flex items-center gap-4 p-2 rounded-lg hover:bg-white/5 transition-colors group';
        
        const timeLabel = document.createElement('span');
        timeLabel.className = 'font-mono text-xs text-muted/70 min-w-[120px] select-none';
        timeLabel.textContent = `[${segment.start_format.substring(3, 8)} - ${segment.end_format.substring(3, 8)}]`;
        
        const input = document.createElement('input');
        input.type = 'text';
        input.value = segment.text;
        input.className = 'flex-1 w-full bg-transparent border border-transparent hover:border-white/10 focus:border-white/30 focus:bg-white/5 rounded-md px-3 py-1.5 text-sm text-white outline-none transition-all';
        
        input.addEventListener('input', (e) => {
            currentTranscript[index].text = e.target.value;
        });
        
        div.appendChild(timeLabel);
        div.appendChild(input);
        transcriptEditor.appendChild(div);
    });
}

document.getElementById('styleMode')?.addEventListener('change', (e) => {
    const outlineSize = document.getElementById('outlineSize');
    if (e.target.value === 'box') {
        document.getElementById('bgColorContainer').classList.remove('hidden');
        document.getElementById('outlineColorContainer').classList.add('hidden');
        document.getElementById('shadowSizeContainer').classList.add('hidden');
        document.getElementById('outlineSizeLabel').textContent = 'Box Padding';
        if (outlineSize.value === '20') outlineSize.value = '3';
    } else if (e.target.value === 'rounded') {
        document.getElementById('bgColorContainer').classList.remove('hidden');
        document.getElementById('outlineColorContainer').classList.add('hidden');
        document.getElementById('shadowSizeContainer').classList.add('hidden');
        document.getElementById('outlineSizeLabel').textContent = 'Corner Radius (Size)';
        outlineSize.value = '20'; // Force a massive size by default so the blob forms
    } else {
        document.getElementById('bgColorContainer').classList.add('hidden');
        document.getElementById('outlineColorContainer').classList.remove('hidden');
        document.getElementById('shadowSizeContainer').classList.remove('hidden');
        document.getElementById('outlineSizeLabel').textContent = 'Border Size';
        if (outlineSize.value === '20') outlineSize.value = '3';
    }
});

const previewBtn = document.getElementById('previewBtn');
const previewContainer = document.getElementById('previewContainer');
const previewPlayer = document.getElementById('previewPlayer');

async function handleProcessing(previewOnly) {
    const formData = new FormData();
    formData.append("task_id", currentTaskId);
    formData.append("video_filename", currentVideoFilename);
    formData.append("transcript_json", JSON.stringify(currentTranscript));
    
    const fontInput = document.getElementById('fontInput');
    if (fontInput.files[0]) {
        formData.append("font_file", fontInput.files[0]);
    }
    
    formData.append("font_size", document.getElementById('fontSize').value);
    formData.append("margin_v", document.getElementById('posY').value);
    formData.append("remove_punctuation", document.getElementById('removePunctuation').checked);
    formData.append("primary_color", document.getElementById('primaryColor').value);
    
    const styleMode = document.getElementById('styleMode').value;
    formData.append("style_mode", styleMode);
    
    if (styleMode === 'box' || styleMode === 'rounded') {
        formData.append("bg_color", document.getElementById('bgColor').value);
        // outline size is used as box padding (for box) or radius (for rounded)
        formData.append("outline_size", document.getElementById('outlineSize').value);
        formData.append("outline_color", document.getElementById('bgColor').value); // fallback
        formData.append("shadow_size", "0");
    } else {
        formData.append("outline_color", document.getElementById('outlineColor').value);
        formData.append("outline_size", document.getElementById('outlineSize').value);
        formData.append("shadow_size", document.getElementById('shadowSize').value);
    }
    
    if (previewOnly) {
        formData.append("preview_only", "true");
    }

    const btn = previewOnly ? previewBtn : processBtn;
    btn.disabled = true;
    processStatus.querySelector('#processStatusText').textContent = previewOnly ? "Generating 15-second video preview..." : "Burning subtitles into full video... Please wait.";
    processStatus.classList.remove('hidden');

    try {
        const response = await fetch('/api/process', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            throw new Error(await response.text());
        }

        const data = await response.json();
        
        if (previewOnly) {
            previewPlayer.src = data.download_url + "?t=" + new Date().getTime(); // Cache bust
            previewContainer.classList.remove('hidden');
            processStatus.classList.add('hidden');
        } else {
            document.getElementById('downloadLink').href = data.download_url;
            step2.classList.add('hidden');
            step3.classList.remove('hidden');
        }
    } catch (err) {
        console.error(err);
        processStatus.querySelector('#processStatusText').textContent = "Error: " + err.message;
    } finally {
        btn.disabled = false;
    }
}

previewBtn.addEventListener('click', () => handleProcessing(true));
processBtn.addEventListener('click', () => handleProcessing(false));
