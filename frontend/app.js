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

document.getElementById('srtInputStep2')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
        const text = event.target.result;
        const blocks = text.trim().replace(/\r\n/g, '\n').split('\n\n');
        const newTranscript = [];
        
        blocks.forEach((block, index) => {
            const lines = block.split('\n');
            if (lines.length >= 3) {
                const timeLine = lines[1];
                const textLines = lines.slice(2).join(' ');
                
                const match = timeLine.match(/(\d{2}:\d{2}:\d{2},\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2},\d{3})/);
                if (match) {
                    const start_format = match[1];
                    const end_format = match[2];
                    
                    const timeToSec = (t) => {
                        const [h,m,s_ms] = t.split(':');
                        const [s,ms] = s_ms.split(',');
                        return parseInt(h)*3600 + parseInt(m)*60 + parseInt(s) + parseInt(ms)/1000;
                    };
                    
                    newTranscript.push({
                        id: index,
                        start: timeToSec(start_format),
                        end: timeToSec(end_format),
                        text: textLines,
                        start_format: start_format,
                        end_format: end_format
                    });
                }
            }
        });
        
        if (newTranscript.length > 0) {
            currentTranscript = newTranscript;
            renderTranscript();
            // Reset input so it can be used again
            e.target.value = '';
        } else {
            alert("Could not parse valid subtitles from this file.");
        }
    };
    reader.readAsText(file);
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
    if (e.target.value === 'box') {
        document.getElementById('bgColorContainer').classList.remove('hidden');
        document.getElementById('outlineColorContainer').classList.add('hidden');
        document.getElementById('shadowSizeContainer').classList.add('hidden');
        document.getElementById('outlineSizeLabel').textContent = 'Box Padding';
    } else {
        document.getElementById('bgColorContainer').classList.add('hidden');
        document.getElementById('outlineColorContainer').classList.remove('hidden');
        document.getElementById('shadowSizeContainer').classList.remove('hidden');
        document.getElementById('outlineSizeLabel').textContent = 'Border Size';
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
    formData.append("primary_color", document.getElementById('primaryColor').value);
    
    const styleMode = document.getElementById('styleMode').value;
    formData.append("style_mode", styleMode);
    
    if (styleMode === 'box') {
        formData.append("bg_color", document.getElementById('bgColor').value);
        // outline size is used as box padding in ASS borderstyle=3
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
