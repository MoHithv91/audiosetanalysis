import os
import sys
import uuid
import numpy as np
import librosa
import torch
from flask import Flask, request, jsonify
from flask_cors import CORS

# Add core paths to sys.path
current_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(1, os.path.join(current_dir, 'utils'))
sys.path.insert(1, os.path.join(current_dir, 'pytorch'))

from models import Cnn14, Cnn14_DecisionLevelMax
from pytorch_utils import move_data_to_device
import config

app = Flask(__name__)
CORS(app)

# Configuration
UPLOAD_FOLDER = os.path.join(current_dir, 'uploads')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# Preload models
device = torch.device('cuda') if torch.cuda.is_available() else torch.device('cpu')
TAGGING_MODEL_PATH = os.path.join(current_dir, 'Cnn14_mAP=0.431.pth')
SED_MODEL_PATH = os.path.join(current_dir, 'Cnn14_DecisionLevelMax_mAP=0.385.pth')

def load_tagging_model():
    model = Cnn14(sample_rate=32000, window_size=1024, hop_size=320, 
                  mel_bins=64, fmin=50, fmax=14000, classes_num=config.classes_num)
    checkpoint = torch.load(TAGGING_MODEL_PATH, map_location=device)
    model.load_state_dict(checkpoint['model'])
    model.to(device)
    model.eval()
    return model

def load_sed_model():
    model = Cnn14_DecisionLevelMax(sample_rate=32000, window_size=1024, hop_size=320, 
                                  mel_bins=64, fmin=50, fmax=14000, classes_num=config.classes_num)
    checkpoint = torch.load(SED_MODEL_PATH, map_location=device)
    model.load_state_dict(checkpoint['model'])
    model.to(device)
    model.eval()
    return model

print("Loading models into memory...")
tagging_model = load_tagging_model()
sed_model = load_sed_model()
print("Models loaded successfully!")

@app.route('/')
def index():
    return jsonify({
        'status': 'PANNs API is running',
        'endpoints': {
            '/api/analyze': 'POST - Upload audio for analysis'
        }
    })

ANOMALY_CLASSES = [
    "Siren", "Alarm", "Screaming", "Explosion", "Shout", "Glass", "Smash, crash",
    "Car alarm", "Police car (siren)", "Ambulance (siren)", "Fire engine, fire truck (siren)",
    "Smoke detector, smoke alarm", "Fire alarm", "Emergency vehicle"
]

@app.route('/api/analyze', methods=['POST'])
def analyze():
    if 'audio' not in request.files:
        return jsonify({'error': 'No audio file provided'}), 400
    
    audio_file = request.files['audio']
    mode = request.form.get('mode', 'both')
    
    # Save file temporarily
    filename = str(uuid.uuid4()) + "_" + audio_file.filename
    filepath = os.path.join(UPLOAD_FOLDER, filename)
    audio_file.save(filepath)
    
    try:
        # Load audio
        sample_rate = 32000
        waveform, _ = librosa.load(filepath, sr=sample_rate, mono=True)
        waveform_tensor = waveform[None, :]
        waveform_tensor = move_data_to_device(waveform_tensor, device)
        
        results = {}
        
        # Run Tagging
        with torch.no_grad():
            output_dict = tagging_model(waveform_tensor, None)
        
        clipwise_output = output_dict['clipwise_output'].data.cpu().numpy()[0]
        sorted_indexes = np.argsort(clipwise_output)[::-1]
        
        # Standard tags
        top_tags = []
        for k in range(5):
            top_tags.append({
                'label': config.labels[sorted_indexes[k]],
                'confidence': float(clipwise_output[sorted_indexes[k]])
            })
        results['tags'] = top_tags

        # Anomaly Detection Logic
        anomalies = []
        anomaly_score = 0
        
        # Check all high-confidence tags for anomalies (even those beyond top 5)
        # to ensure we don't miss alerts just because they are ranked lower
        for k in range(min(15, len(sorted_indexes))):
            label = config.labels[sorted_indexes[k]]
            confidence = float(clipwise_output[sorted_indexes[k]])
            
            # 1. Direct Alert Classes (Screams, Sirens, etc)
            if any(alert.lower() in label.lower() for alert in ANOMALY_CLASSES):
                if confidence > 0.05: # Reasonable threshold for alert
                    anomalies.append({
                        'type': 'Alert Class',
                        'label': label,
                        'confidence': confidence
                    })
                    anomaly_score = max(anomaly_score, confidence * 100)

        # 2. Uncertainty/Novelty check (High entropy/Low max confidence)
        # If the top confidence is very low, it might be an 'unknown' or strange sound
        if clipwise_output[sorted_indexes[0]] < 0.1:
            anomaly_score = max(anomaly_score, 40) # Baseline for "UFO" sound
            anomalies.append({
                'type': 'Low Confidence / Novelty',
                'label': 'Unknown Sound Pattern',
                'confidence': float(clipwise_output[sorted_indexes[0]])
            })

        results['anomaly_analysis'] = {
            'score': float(anomaly_score),
            'detected_anomalies': anomalies,
            'is_anomalous': anomaly_score > 40
        }
            
        # Run SED (Summary)
        if mode in ['detection', 'both']:
            with torch.no_grad():
                output_dict = sed_model(waveform_tensor, None)
            
            framewise_output = output_dict['framewise_output'].data.cpu().numpy()[0]
            top_sed_indices = np.argsort(np.max(framewise_output, axis=0))[::-1][:5]
            top_sed = [config.labels[i] for i in top_sed_indices]
            results['sed_summary'] = top_sed
            
        return jsonify(results)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    finally:
        if os.path.exists(filepath):
            os.remove(filepath)

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5001, debug=False)
