// PANNs Audio Analysis - Interactive Demo
// This file handles all interactive functionality for the web interface

document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
});

function initializeApp() {
    setupUploadArea();
    setupOptionButtons();
    setupSampleButtons();
    setupCopyButtons();
    addInteractiveEffects();
}

// Upload Area Functionality
function setupUploadArea() {
    const uploadArea = document.getElementById('uploadArea');
    const fileInput = document.getElementById('fileInput');

    uploadArea.addEventListener('click', () => {
        fileInput.click();
    });

    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.style.borderColor = 'var(--primary-color)';
        uploadArea.style.background = 'rgba(99, 102, 241, 0.1)';
    });

    uploadArea.addEventListener('dragleave', () => {
        uploadArea.style.borderColor = 'var(--border-color)';
        uploadArea.style.background = 'transparent';
    });

    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.style.borderColor = 'var(--border-color)';
        uploadArea.style.background = 'transparent';

        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFileUpload(files[0]);
        }
    });

    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFileUpload(e.target.files[0]);
        }
    });
}

// Handle File Upload
async function handleFileUpload(file) {
    // Validate file type
    const validTypes = ['audio/wav', 'audio/mpeg', 'audio/mp3', 'audio/flac'];
    if (!validTypes.includes(file.type) && !file.name.match(/\.(wav|mp3|flac)$/i)) {
        showNotification('Please upload a valid audio file (WAV, MP3, or FLAC)', 'error');
        return;
    }

    // Validate file size (20MB max)
    const maxSize = 20 * 1024 * 1024;
    if (file.size > maxSize) {
        showNotification('File size must be less than 20MB', 'error');
        return;
    }

    showNotification(`Processing: ${file.name}...`, 'info');

    // Prepare form data
    const activeMode = document.querySelector('.option-btn.active').dataset.mode;
    const formData = new FormData();
    formData.append('audio', file);
    formData.append('mode', activeMode);

    try {
        const response = await fetch('http://localhost:5001/api/analyze', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) throw new Error('Backend error');

        const data = await response.json();
        const resultsSection = document.getElementById('resultsSection');
        const audioPlayer = document.getElementById('audioPlayer');
        const audioSource = document.getElementById('audioSource');

        // Set audio source
        const fileURL = URL.createObjectURL(file);
        audioSource.src = fileURL;
        audioPlayer.load();

        // Show results section
        resultsSection.style.display = 'block';
        resultsSection.scrollIntoView({ behavior: 'smooth' });

        if (data.tags) {
            displayTags(data.tags.map(t => ({ name: t.label, confidence: t.confidence })));
        }

        if (data.anomaly_analysis) {
            displayAnomalies(data.anomaly_analysis);
        }

        if (data.sed_summary) {
            displaySed(data.sed_summary);
        }

        // Toggle visibility based on mode
        const tagsResults = document.getElementById('tagsResults');
        const detectionResults = document.getElementById('detectionResults');

        if (activeMode === 'tagging') {
            tagsResults.style.display = 'block';
            detectionResults.style.display = 'none';
        } else if (activeMode === 'detection') {
            tagsResults.style.display = 'none';
            detectionResults.style.display = 'block';
        } else {
            tagsResults.style.display = 'block';
            detectionResults.style.display = 'block';
        }

        showNotification('Analysis complete!', 'success');
    } catch (error) {
        console.error(error);
        showNotification('Failed to connect to backend. Make sure server.py is running.', 'error');
    }
}

// Option Buttons
function setupOptionButtons() {
    const optionButtons = document.querySelectorAll('.option-btn');

    optionButtons.forEach(button => {
        button.addEventListener('click', () => {
            optionButtons.forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');
        });
    });
}

// Display Anomaly Results
function displayAnomalies(analysis) {
    const section = document.getElementById('anomalyResults');
    const gaugeFill = document.getElementById('anomalyGaugeFill');
    const scoreVal = document.getElementById('anomalyScoreValue');
    const statusText = document.getElementById('anomalyStatusText');
    const list = document.getElementById('anomalyList');

    if (!section) return;

    section.style.display = 'block';

    // Update Gauge
    const score = Math.round(analysis.score);
    scoreVal.textContent = `${score}%`;
    const circumference = 157;
    const dash = (score / 100) * circumference;
    gaugeFill.style.strokeDasharray = `${dash} ${circumference}`;

    if (score > 70) gaugeFill.style.stroke = 'var(--error-color)';
    else if (score > 40) gaugeFill.style.stroke = 'var(--warning-color)';
    else gaugeFill.style.stroke = 'var(--success-color)';

    // Update Status
    statusText.textContent = analysis.is_anomalous ? '⚠️ ANOMALY DETECTED' : '✅ NORMAL AUDIO';
    statusText.className = 'anomaly-status ' + (analysis.is_anomalous ? 'anomalous' : 'normal');

    // Update List
    list.innerHTML = '';
    if (analysis.detected_anomalies.length === 0) {
        list.innerHTML = '<li class="anomaly-item" style="border-left-color: var(--success-color)">No specific anomalies found.</li>';
    } else {
        analysis.detected_anomalies.forEach(item => {
            const li = document.createElement('li');
            li.className = 'anomaly-item';
            li.innerHTML = `
                <div>
                    <div class="type">${item.type}</div>
                    <div class="label">${item.label}</div>
                </div>
                <div class="confidence">${(item.confidence * 100).toFixed(1)}%</div>
            `;
            list.appendChild(li);
        });
    }
}

// Display SED Results
function displaySed(events) {
    const vizContainer = document.getElementById('detectionViz');
    if (!vizContainer) return;

    vizContainer.innerHTML = '';

    events.forEach((event, index) => {
        const item = document.createElement('div');
        item.className = 'sed-item';
        item.style.opacity = '0';
        item.style.transform = 'translateY(10px)';

        item.innerHTML = `
            <div class="sed-icon">🔍</div>
            <div class="sed-content">
                <div class="sed-label">${event}</div>
                <div class="sed-description">Detected as a significant event in this clip</div>
            </div>
            <div class="sed-badge">Detected</div>
        `;

        vizContainer.appendChild(item);

        setTimeout(() => {
            item.style.transition = 'all 0.5s ease';
            item.style.opacity = '1';
            item.style.transform = 'translateY(0)';
        }, index * 100);
    });
}

// Sample Buttons
function setupSampleButtons() {
    const sampleButtons = document.querySelectorAll('.sample-btn');

    sampleButtons.forEach(button => {
        button.addEventListener('click', () => {
            const sample = button.dataset.sample;
            showNotification(`Loading sample: ${sample}`, 'info');

            setTimeout(() => {
                displaySampleResults();
            }, 1000);
        });
    });
}

// Copy Buttons
function setupCopyButtons() {
    const copyButtons = document.querySelectorAll('.copy-btn');

    copyButtons.forEach(button => {
        button.addEventListener('click', () => {
            const copyType = button.dataset.copy;
            let textToCopy = '';

            switch (copyType) {
                case 'install':
                    textToCopy = document.getElementById('installCode').textContent;
                    break;
                case 'tagging':
                    textToCopy = document.getElementById('taggingCode').textContent;
                    break;
                case 'detection':
                    textToCopy = document.getElementById('detectionCode').textContent;
                    break;
            }

            navigator.clipboard.writeText(textToCopy).then(() => {
                button.textContent = '✅ Copied!';
                setTimeout(() => {
                    button.textContent = '📋 Copy';
                }, 2000);
            });
        });
    });
}

// Display Mock Results
function displayMockResults(file) {
    const resultsSection = document.getElementById('resultsSection');
    const audioPlayer = document.getElementById('audioPlayer');
    const audioSource = document.getElementById('audioSource');

    // Set audio source
    const fileURL = URL.createObjectURL(file);
    audioSource.src = fileURL;
    audioPlayer.load();

    // Show results section
    resultsSection.style.display = 'block';
    resultsSection.scrollIntoView({ behavior: 'smooth' });

    // Display mock tags
    displayMockTags();
}

// Display Sample Results
function displaySampleResults() {
    const resultsSection = document.getElementById('resultsSection');
    const audioPlayer = document.getElementById('audioPlayer');
    const audioSource = document.getElementById('audioSource');

    // Set sample audio
    audioSource.src = '../resources/R9_ZSCveAHg_7s.wav';
    audioPlayer.load();

    // Show results section
    resultsSection.style.display = 'block';
    resultsSection.scrollIntoView({ behavior: 'smooth' });

    // Display actual sample results
    displaySampleTags();
}

// Display Mock Tags
function displayMockTags() {
    const mockTags = [
        { name: 'Music', confidence: 0.892 },
        { name: 'Speech', confidence: 0.756 },
        { name: 'Guitar', confidence: 0.634 },
        { name: 'Singing', confidence: 0.521 },
        { name: 'Rock music', confidence: 0.487 }
    ];

    displayTags(mockTags);
}

// Display Sample Tags (actual results from the demo)
function displaySampleTags() {
    const sampleTags = [
        { name: 'Speech', confidence: 0.893 },
        { name: 'Telephone bell ringing', confidence: 0.754 },
        { name: 'Inside, small room', confidence: 0.235 },
        { name: 'Telephone', confidence: 0.183 },
        { name: 'Music', confidence: 0.092 }
    ];

    displayTags(sampleTags);
}

// Display Tags
function displayTags(tags) {
    const tagsList = document.getElementById('tagsList');
    tagsList.innerHTML = '';

    tags.forEach((tag, index) => {
        const tagItem = document.createElement('div');
        tagItem.className = 'tag-item';
        tagItem.style.opacity = '0';
        tagItem.style.transform = 'translateX(-20px)';

        tagItem.innerHTML = `
            <div class="tag-rank">${index + 1}</div>
            <div class="tag-name">${tag.name}</div>
            <div class="tag-confidence">${(tag.confidence * 100).toFixed(1)}%</div>
            <div class="tag-bar">
                <div class="tag-bar-fill" style="width: 0%"></div>
            </div>
        `;

        tagsList.appendChild(tagItem);

        // Animate in
        setTimeout(() => {
            tagItem.style.transition = 'all 0.5s ease';
            tagItem.style.opacity = '1';
            tagItem.style.transform = 'translateX(0)';

            // Animate bar
            setTimeout(() => {
                const barFill = tagItem.querySelector('.tag-bar-fill');
                barFill.style.width = `${tag.confidence * 100}%`;
            }, 100);
        }, index * 100);
    });
}

// Show Notification
function showNotification(message, type = 'info') {
    // Remove existing notifications
    const existingNotification = document.querySelector('.notification');
    if (existingNotification) {
        existingNotification.remove();
    }

    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;

    const colors = {
        success: 'var(--success-color)',
        error: 'var(--error-color)',
        info: 'var(--primary-color)',
        warning: 'var(--warning-color)'
    };

    const icons = {
        success: '✅',
        error: '❌',
        info: 'ℹ️',
        warning: '⚠️'
    };

    notification.innerHTML = `
        <span style="margin-right: 0.5rem;">${icons[type]}</span>
        ${message}
    `;

    notification.style.cssText = `
        position: fixed;
        top: 2rem;
        right: 2rem;
        background: var(--bg-card);
        backdrop-filter: blur(20px);
        border: 1px solid ${colors[type]};
        border-left: 4px solid ${colors[type]};
        color: var(--text-primary);
        padding: 1rem 1.5rem;
        border-radius: var(--radius-lg);
        box-shadow: var(--shadow-xl);
        z-index: 1000;
        animation: slideInRight 0.3s ease;
        max-width: 400px;
    `;

    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// Add Interactive Effects
function addInteractiveEffects() {
    // Add parallax effect to background
    document.addEventListener('mousemove', (e) => {
        const moveX = (e.clientX - window.innerWidth / 2) * 0.01;
        const moveY = (e.clientY - window.innerHeight / 2) * 0.01;

        document.body.style.backgroundPosition = `${moveX}px ${moveY}px`;
    });

    // Add scroll animations
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -100px 0px'
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
            }
        });
    }, observerOptions);

    // Observe all sections
    document.querySelectorAll('section').forEach(section => {
        section.style.opacity = '0';
        section.style.transform = 'translateY(20px)';
        section.style.transition = 'all 0.6s ease';
        observer.observe(section);
    });
}

// Add CSS animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInRight {
        from {
            opacity: 0;
            transform: translateX(100px);
        }
        to {
            opacity: 1;
            transform: translateX(0);
        }
    }
    
    @keyframes slideOutRight {
        from {
            opacity: 1;
            transform: translateX(0);
        }
        to {
            opacity: 0;
            transform: translateX(100px);
        }
    }
`;
document.head.appendChild(style);

// Console welcome message
console.log('%c🎵 PANNs Audio Analysis Demo', 'font-size: 20px; font-weight: bold; color: #6366f1;');
console.log('%cWelcome to the interactive demo!', 'font-size: 14px; color: #94a3b8;');