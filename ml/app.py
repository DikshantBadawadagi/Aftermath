from flask import Flask, request, jsonify
from flask_cors import CORS
from viva_tool_final import generate_viva_questions_and_answer, generate_feedback
from dotenv import load_dotenv
from quiz import generate_quiz  # Import the generate_quiz function
# from video_extraction import get_transcription  # Import the get_transcription function
from yt_notes import generate_notes_from_yt_in  # Import the generate_notes_from_yt_in function
from transcripts_from_yt_final import get_transcript_with_timestamps, get_transcript_text  # Import the functions
from keyword_identification_from_video import generate_keywords  # Import the generate_keywords function
import os
import warnings
import tempfile
import requests
import json
from collections import defaultdict
from datetime import datetime
import logging
import traceback

from qna_using_pinecone import store_embeddings, query_pinecone  # Import the functions
warnings.filterwarnings("ignore")

# Set up logging
logging.basicConfig(
    level=logging.DEBUG,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

load_dotenv()
viva_chat_history = []  # Global variable to store chat history for viva_tool_final.py
app = Flask(__name__)
CORS(app)
HUGGINGFACE_API_KEY = os.getenv("HUGGINGFACE_API_KEY")
API_URL = "https://api-inference.huggingface.co/models/ehcalabres/wav2vec2-lg-xlsr-en-speech-emotion-recognition"
headers = {"Authorization": f"Bearer {HUGGINGFACE_API_KEY}"}

def query(filename):
    print("starting query")
    with open(filename, "rb") as f:
        data = f.read()
    response = requests.post(API_URL, headers=headers, data=data)
    print("end query")
    return response.json()

@app.route('/')
def home():
    return "Welcome to the Linear Depression Prediction API!"

@app.route('/viva', methods=['POST']) #Route for viva_tool_final.py
def viva():
    try:
        global viva_chat_history
        data = request.get_json()
        topics = data.get("topics", "")

        if not topics:
            return jsonify({"error": "No topics provided"}), 400

        question, answer = generate_viva_questions_and_answer(topics, viva_chat_history)
        return jsonify({"question": question, "answer": answer}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/viva/feedback', methods=['POST']) #Route for viva_tool_final.py
def viva_feedback():
    print("Feedback endpoint called")
    global viva_chat_history
    try:
        data = request.form
        print("Received data:", data)
        question = data.get("question", "")
        answer = data.get("answer", "")
        user_answer = data.get("user_answer", "")

        if not question or not answer or not user_answer:
            print("Missing required fields")
            return jsonify({"error": "Missing required fields"}), 400

        if 'audio_file' not in request.files:
            print("No audio file provided")
            return jsonify({"error": "No audio file provided"}), 400
        audio_file = request.files['audio_file']
        print("Received audio file:", audio_file.filename)

        # Save the audio file locally
        with tempfile.NamedTemporaryFile(delete=False, suffix=".webm") as temp_audio_file:
            audio_file.save(temp_audio_file.name)
            temp_audio_file_path = temp_audio_file.name
        print("Saved audio file to:", temp_audio_file_path)
        
        # Send the filename to the query function
        # sentiment_scores = query(temp_audio_file_path)
        # print("Sentiment scores:", sentiment_scores)
        
        # Remove the locally stored audio file
        os.remove(temp_audio_file_path)
        print("Removed audio file:", temp_audio_file_path)
        
        feedback = generate_feedback(question, answer, user_answer, viva_chat_history)
        print("Feedback generated:", feedback)
        
        return jsonify({"feedback": feedback}), 200
    except Exception as e:
        print("Error:", str(e))
        return jsonify({"error": str(e)}), 500


@app.route('/quiz', methods=['POST']) # New route for generating quiz questions
def quiz():
    try:
        data = request.get_json()
        topic = data.get("topic", "")
        num_questions = data.get("num_questions", 5)

        if not topic:
            return jsonify({"error": "No topic provided"}), 400

        quiz_questions = generate_quiz(topic, num_questions)
        return jsonify({"quiz_questions": quiz_questions}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    
# @app.route('/transcribe', methods=['POST'])
# def transcribe():
#     try:
#         data = request.get_json()
#         input_file = data.get("input_file", "")

#         if not input_file:
#             return jsonify({"error": "No input path or URL provided"}), 400

#         transcript = get_transcription(input_file)
        
#         # Clear the transcripts list before adding the new transcript
#         globals.transcripts.clear()
#         globals.transcripts.append(transcript)
        
#         # Write the transcript to globals.py
#         with open('globals.py', 'w') as f:
#             f.write(f"transcripts = {globals.transcripts}\n") #can comment later
        
#         return jsonify({"transcript": transcript}), 200
#     except Exception as e:
#         return jsonify({"error": str(e)}), 500


@app.route('/transcribe_with_timestamps', methods=['POST'])
def transcribe_with_timestamps():
    try:
        data = request.get_json()
        youtube_url = data.get("youtube_url", "")

        if not youtube_url:
            return jsonify({"error": "No YouTube URL provided"}), 400

        transcript_with_timestamps = get_transcript_with_timestamps(youtube_url)
        return jsonify({"transcript_with_timestamps": transcript_with_timestamps}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    
    

    
    


@app.route('/transcribe_text', methods=['POST'])
def transcribe_text():
    try:
        data = request.get_json()
        youtube_url = data.get("youtube_url", "")

        if not youtube_url:
            return jsonify({"error": "No YouTube URL provided"}), 400

        transcript_text = get_transcript_text(youtube_url)
        return jsonify({"transcript_text": transcript_text}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

    
@app.route('/yt_notes', methods=['POST']) #Route for yt_notes.py
def yt_notes():
    try:
        data = request.get_json()
        youtube_url = data.get("youtube_url", "")

        if not youtube_url:
            return jsonify({"error": "No YouTube URL provided"}), 400

        notes = generate_notes_from_yt_in(youtube_url)
        return jsonify({"notes": notes}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    

@app.route('/generate_keywords', methods=['POST']) # New route for generating keywords
def generate_keywords_route():
    try:
        data = request.get_json()
        youtube_url = data.get("youtube_url", "")

        if not youtube_url:
            return jsonify({"error": "No YouTube URL provided"}), 400

        keywords = generate_keywords(youtube_url)
        return jsonify({"keywords": keywords}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    

@app.route('/all', methods=['POST'])
def all():
    logger.info("=" * 60)
    logger.info("📍 /all endpoint called")
    logger.info("=" * 60)
    
    try:
        # Step 1: Get the JSON data from request
        logger.info("📥 Attempting to get JSON data from request...")
        data = request.get_json()
        logger.info(f"✅ Received data: {data}")
        
        youtube_url = data.get("youtube_url", "")
        logger.info(f"📺 YouTube URL: {youtube_url}")

        if not youtube_url:
            logger.error("❌ No YouTube URL provided")
            return jsonify({"error": "No YouTube URL provided"}), 400

        # Step 2: Get transcript with timestamps
        logger.info("⏳ Step 1: Extracting transcript with timestamps...")
        try:
            transcript_with_timestamps = get_transcript_with_timestamps(youtube_url)
            logger.info("✅ Step 1 PASSED: Extracted transcript with timestamps")
        except Exception as e:
            logger.error(f"❌ Step 1 FAILED: {str(e)}")
            logger.error(f"Traceback: {traceback.format_exc()}")
            return jsonify({"error": f"Failed to get transcript with timestamps: {str(e)}"}), 500

        # Step 3: Get transcript text
        logger.info("⏳ Step 2: Extracting transcript text...")
        try:
            transcript_text = get_transcript_text(youtube_url)
            logger.info("✅ Step 2 PASSED: Extracted transcript text")
        except Exception as e:
            logger.error(f"❌ Step 2 FAILED: {str(e)}")
            logger.error(f"Traceback: {traceback.format_exc()}")
            return jsonify({"error": f"Failed to get transcript text: {str(e)}"}), 500

        # Step 4: Generate notes
        logger.info("⏳ Step 3: Generating notes from transcript...")
        try:
            notes = generate_notes_from_yt_in(transcript_text)
            logger.info("✅ Step 3 PASSED: Generated notes")
        except Exception as e:
            logger.error(f"❌ Step 3 FAILED: {str(e)}")
            logger.error(f"Traceback: {traceback.format_exc()}")
            return jsonify({"error": f"Failed to generate notes: {str(e)}"}), 500

        # Step 5: Generate keywords
        logger.info("⏳ Step 4: Generating keywords...")
        try:
            keywords = generate_keywords(transcript_text)
            logger.info("✅ Step 4 PASSED: Generated keywords")
        except Exception as e:
            logger.error(f"❌ Step 4 FAILED: {str(e)}")
            logger.error(f"Traceback: {traceback.format_exc()}")
            return jsonify({"error": f"Failed to generate keywords: {str(e)}"}), 500

        # Step 6: Store embeddings
        logger.info("⏳ Step 5: Storing embeddings...")
        try:
            store_embeddings()
            logger.info("✅ Step 5 PASSED: Stored embeddings")
        except Exception as e:
            logger.error(f"❌ Step 5 FAILED: {str(e)}")
            logger.error(f"Traceback: {traceback.format_exc()}")
            return jsonify({"error": f"Failed to store embeddings: {str(e)}"}), 500

        # Success
        logger.info("=" * 60)
        logger.info("✅ ALL STEPS COMPLETED SUCCESSFULLY!")
        logger.info("=" * 60)
        
        return jsonify({
            "transcript_with_timestamps": transcript_with_timestamps, 
            "notes": notes, 
            "keywords": keywords,
            "status": "success"
        }), 200
        
    except Exception as e:
        logger.error("=" * 60)
        logger.error(f"❌ UNEXPECTED ERROR: {str(e)}")
        logger.error(f"Traceback: {traceback.format_exc()}")
        logger.error("=" * 60)
        return jsonify({"error": f"Unexpected error: {str(e)}", "traceback": traceback.format_exc()}), 500
    
@app.route('/query', methods=['POST', 'OPTIONS'])
def query_route():
    logger.info("=" * 60)
    logger.info("📍 /query endpoint called")
    logger.info("=" * 60)
    
    if request.method == 'OPTIONS':  # Handle preflight request
        logger.info("📨 Preflight OPTIONS request received")
        return '', 200

    try:
        logger.info("📥 Attempting to get JSON data from request...")
        data = request.get_json()
        logger.info(f"✅ Received data: {data}")
        
        query_text = data.get("query", "")
        logger.info(f"❓ Query text: {query_text}")

        if not query_text:
            logger.error("❌ No query provided")
            return jsonify({"error": "No query provided"}), 400

        logger.info("⏳ Querying Pinecone...")
        response = query_pinecone(query_text)
        logger.info(f"✅ Pinecone query successful")
        
        return jsonify({"response": response}), 200
        
    except Exception as e:
        logger.error("=" * 60)
        logger.error(f"❌ ERROR IN /query: {str(e)}")
        logger.error(f"Traceback: {traceback.format_exc()}")
        logger.error("=" * 60)
        return jsonify({"error": str(e), "traceback": traceback.format_exc()}), 500
    
def load_data(filepath): 
    data=[]
    with open(filepath, 'r') as file:
        for line in file:
            data.append(json.loads(line))
    return data

def filter_and_group_data(data, keyword):
    filtered_data = [post for post in data if keyword.lower() in post['data']['selftext'].lower() or keyword.lower() in post['data']['title'].lower()]
    grouped_data = defaultdict(int)
    
    for post in filtered_data:
        date = datetime.utcfromtimestamp(post['data']['created_utc']).strftime('%Y-%m-%d')
        grouped_data[date] += 1
    
    return grouped_data

# Load data only if file exists (optional feature for /filter_posts endpoint)
data = None
data_filepath = 'C:/Users/admin/Downloads/data.jsonl'
if os.path.exists(data_filepath):
    data = load_data(data_filepath)
    logger.info(f"✅ Loaded data from {data_filepath}")
else:
    logger.warning(f"⚠️ Data file not found: {data_filepath}. /filter_posts endpoint will not work.")

@app.route('/filter_posts', methods=['GET'])
def filter_posts():
    logger.info("=" * 60)
    logger.info("📍 /filter_posts endpoint called")
    logger.info("=" * 60)
    
    try:
        if data is None:
            logger.error("❌ Data not loaded. Please provide data.jsonl file.")
            return jsonify({"error": "Data file not available. Please configure the data file path."}), 503
        
        keyword = request.args.get('keyword')
        logger.info(f"🔍 Filtering keyword: {keyword}")
        
        if not keyword:
            logger.error("❌ No keyword provided")
            return jsonify({"error": "Keyword is required"}), 400
        
        logger.info("⏳ Filtering and grouping data...")
        grouped_data = filter_and_group_data(data, keyword)
        logger.info(f"✅ Filtering complete. Found {len(grouped_data)} date groups")
        
        return jsonify(grouped_data)
    except Exception as e:
        logger.error("=" * 60)
        logger.error(f"❌ ERROR IN /filter_posts: {str(e)}")
        logger.error(f"Traceback: {traceback.format_exc()}")
        logger.error("=" * 60)
        return jsonify({"error": str(e), "traceback": traceback.format_exc()}), 500

if __name__ == '__main__':
    logger.info("🚀 " * 30)
    logger.info("🚀 STARTING FLASK SERVER 🚀")
    logger.info("SERVER PORT: 5001")
    logger.info("DEBUG MODE: OFF")
    logger.info("LOGGING LEVEL: DEBUG (Detailed logging enabled)")
    logger.info("🚀 " * 30)
    app.run(debug=False, port=5001)