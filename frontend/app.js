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
    if (!videoInput.files[0]) {
        alert("Please select a video file first.");
        return;
    }

    const file = videoInput.files[0];
    const formData = new FormData();
    formData.append("video", file);

    transcribeBtn.disabled = true;
    uploadStatus.textContent = "Uploading and transcribing... This may take a few minutes.";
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
        uploadStatus.textContent = "Error: " + err.message;
    } finally {
        transcribeBtn.disabled = false;
    }
});

function renderTranscript() {
    transcriptEditor.innerHTML = '';
    
    currentTranscript.forEach((segment, index) => {
        const div = document.createElement('div');
        div.className = 'transcript-segment';
        
        const timeLabel = document.createElement('span');
        timeLabel.className = 'time-label';
        timeLabel.textContent = `[${segment.start_format} - ${segment.end_format}]`;
        
        const input = document.createElement('input');
        input.type = 'text';
        input.value = segment.text;
        input.addEventListener('input', (e) => {
            currentTranscript[index].text = e.target.value;
        });
        
        div.appendChild(timeLabel);
        div.appendChild(input);
        transcriptEditor.appendChild(div);
    });
}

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
    formData.append("outline_color", document.getElementById('outlineColor').value);
    formData.append("outline_size", document.getElementById('outlineSize').value);
    formData.append("shadow_size", document.getElementById('shadowSize').value);
    
    if (previewOnly) {
        formData.append("preview_only", "true");
    }

    const btn = previewOnly ? previewBtn : processBtn;
    btn.disabled = true;
    processStatus.textContent = previewOnly ? "Generating instant preview frame..." : "Burning subtitles into full video... Please wait.";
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
        processStatus.textContent = "Error: " + err.message;
    } finally {
        btn.disabled = false;
    }
}

previewBtn.addEventListener('click', () => handleProcessing(true));
processBtn.addEventListener('click', () => handleProcessing(false));
