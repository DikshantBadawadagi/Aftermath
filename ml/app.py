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
        context = data.get("context", "")
        related_topics = data.get("related_topics", "")

        if not topic:
            return jsonify({"error": "No topic provided"}), 400

        quiz_questions = generate_quiz(topic, num_questions, context=context, related_topics=related_topics)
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

def generate_keywords_from_transcript(transcript):
    """
    Generate meaningful topics/keywords from transcript using GROQ LLM.
    Returns comma-separated high-quality topics string.
    """
    try:
        llm = ChatGroq(temperature=0.3, groq_api_key=os.getenv("GROQ_API_KEY"), model_name="llama-3.1-8b-instant")
        
        # Ask LLM to identify main topics being discussed
        prompt = f"""Identify the 5-10 main topics, concepts, or subjects that are being taught or discussed in this transcript.

These should be:
- Actual concepts/topics being taught (not random words)
- Nouns or short noun phrases
- Things suitable for creating quiz questions about
- Representative of what the video is about

Do NOT include verbs, actions, or random words from the transcript.
Do NOT include common words like "think", "say", "make", "get", "go", etc.

Transcript:
{transcript}

Return ONLY the topic names as a comma-separated list with NO explanation or other text:"""
        
        response = llm.invoke(prompt)
        topics = response.content.strip()
        
        # Clean up the response
        topics = topics.replace("Topics:", "").replace("**", "").replace("*", "").strip()
        
        # Filter out single characters and very short non-substantial words
        topic_list = [t.strip() for t in topics.split(",")]
        filtered_topics = [t for t in topic_list if len(t) > 2 and len(t) < 50]
        
        if not filtered_topics:
            raise Exception("No valid topics extracted")
        
        # Limit to top 8 topics
        final_topics = ", ".join(filtered_topics[:8])
        logger.info(f"✅ Generated topics: {final_topics}")
        
        return final_topics
        
    except Exception as e:
        logger.warning(f"⚠️ Failed to generate topics: {str(e)}")
        # Fallback: extract noun-looking words (words that are capitalized or appear after certain positions)
        try:
            sentences = transcript.split('.')
            topics_found = set()
            
            for sentence in sentences[:10]:  # First 10 sentences
                words = sentence.split()
                for word in words:
                    word_clean = word.strip('.,!?').lower()
                    # Look for substantive words (not common verbs/actions)
                    if (len(word_clean) > 4 and 
                        not any(verb in word_clean for verb in ['make', 'think', 'say', 'get', 'go', 'come', 'take', 'have', 'is', 'are', 'do', 'does']) and
                        not word_clean.endswith(('ing', 'ed')) and
                        word[0].isupper()):  # Capitalized words are likely proper nouns/concepts
                        topics_found.add(word.strip('.,!?'))
            
            if topics_found:
                return ", ".join(list(topics_found)[:8])
            else:
                return "Learning, Concepts, Topics"
        except:
            return "Topic 1, Topic 2, Topic 3"

def create_timestamps_from_transcript(transcript):
    """
    Create topic-based timestamped chunks from transcript.
    Identifies actual topics mentioned in the transcript and creates timestamps accordingly.
    """
    try:
        llm = ChatGroq(temperature=0.3, groq_api_key=os.getenv("GROQ_API_KEY"), model_name="llama-3.1-8b-instant")
        
        # Extract topics and their positions from transcript
        extraction_prompt = f"""From this transcript, extract all the main topics/concepts that are explicitly discussed or taught.

Return ONLY the topic names as a comma-separated list, nothing else.
Example response format: "Encapsulation, Abstraction, Inheritance, Polymorphism"

Transcript:
{transcript}

Topics:"""
        
        response = llm.invoke(extraction_prompt)
        topics_list = [t.strip() for t in response.content.strip().split(",") if t.strip()]
        
        logger.info(f"🏷️ Extracted topics: {topics_list}")
        
        if not topics_list:
            topics_list = ["Content"]
        
        # Split transcript into sentences
        sentences = [s.strip() for s in transcript.replace('\n', ' ').split('.') if s.strip()]
        
        # Distribute topics across sentences
        sentences_per_topic = max(1, len(sentences) // max(1, len(topics_list)))
        
        # Calculate time for each sentence based on average reading speed
        # Average speaking speed: ~150 words per minute = 2.5 words per second
        words = transcript.split()
        total_words = len(words)
        
        # Use conservative estimate: 150 words per minute is standard for English speech
        total_duration = (total_words / 150) * 60  # Convert to seconds
        
        # Create chunks with topics
        chunks = []
        current_time = 0
        chunk_size = len(words) // max(1, len(topics_list))
        
        if chunk_size == 0:
            chunk_size = len(words)
        
        topic_idx = 0
        
        for i in range(0, len(words), chunk_size):
            if topic_idx >= len(topics_list):
                topic_idx = len(topics_list) - 1
            
            chunk_words = words[i:i + chunk_size]
            chunk_text = " ".join(chunk_words)
            
            # Calculate duration for this chunk proportionally
            chunk_word_count = len(chunk_words)
            chunk_duration = (chunk_word_count / total_words) * total_duration
            
            if chunk_duration < 5:  # Minimum 5 seconds per chunk
                chunk_duration = 5
            
            chunks.append({
                "start": int(current_time),
                "end": int(current_time + chunk_duration),
                "text": chunk_text,
                "topic": topics_list[topic_idx] if topic_idx < len(topics_list) else "Content"
            })
            
            current_time += chunk_duration
            topic_idx += 1
        
        # Ensure last chunk doesn't exceed reasonable video length
        if chunks and chunks[-1]["end"] > total_duration * 1.5:
            chunks[-1]["end"] = int(total_duration)
        
        logger.info(f"✅ Created {len(chunks)} chunks with topics: {[c['topic'] for c in chunks]}")
        return chunks
    
    except Exception as e:
        logger.warning(f"⚠️ Failed to create topic timestamps: {str(e)}")
        # Fallback: simple chunks with generic topics
        try:
            words = transcript.split()
            total_words = len(words)
            total_duration = (total_words / 150) * 60  # 150 words per minute standard
            
            generic_topics = ["Introduction", "Main Content", "Key Concepts", "Details", "Summary"]
            chunk_size = len(words) // len(generic_topics)
            
            if chunk_size == 0:
                chunk_size = len(words)
            
            chunks = []
            current_time = 0
            topic_idx = 0
            
            for i in range(0, len(words), chunk_size):
                chunk_words = words[i:i + chunk_size]
                chunk_text = " ".join(chunk_words)
                chunk_duration = (len(chunk_words) / total_words) * total_duration
                
                if chunk_duration < 5:
                    chunk_duration = 5
                
                chunks.append({
                    "start": int(current_time),
                    "end": int(current_time + chunk_duration),
                    "text": chunk_text,
                    "topic": generic_topics[topic_idx % len(generic_topics)]
                })
                current_time += chunk_duration
                topic_idx += 1
            
            return chunks
        except:
            return [{"start": 0, "end": 150, "text": transcript, "topic": "Content"}]

def store_embeddings_for_local_video(transcript_with_timestamps):
    """
    Store transcript embeddings in Pinecone for Q&A functionality.
    """
    try:
        import uuid
        from pinecone import Pinecone
        
        pinecone_api_key = os.getenv("PINECONE_API_KEY")
        if not pinecone_api_key:
            raise Exception("PINECONE_API_KEY not set")
        
        pc = Pinecone(api_key=pinecone_api_key)
        index = pc.Index("synergy")
        
        # Generate embeddings
        embeddings = pc.inference.embed(
            model="llama-text-embed-v2",
            inputs=[chunk['text'] for chunk in transcript_with_timestamps],
            parameters={"input_type": "passage"}
        )
        
        # Prepare vectors for upsert
        vectors = [
            {
                "id": str(uuid.uuid4()),
                "values": e['values'],
                "metadata": {
                    "text": chunk['text'],
                    "start": chunk['start'],
                    "end": chunk['end'],
                    "type": "local_video"
                }
            }
            for chunk, e in zip(transcript_with_timestamps, embeddings)
        ]
        
        # Upsert to Pinecone
        index.upsert(vectors=vectors, namespace="ns1")
        logger.info(f"✅ Stored {len(vectors)} embeddings in Pinecone")
        
    except Exception as e:
        raise Exception(f"Failed to store embeddings: {str(e)}")

@app.route('/transcribe_local_video', methods=['POST'])
def transcribe_local_video():
    """
    Transcribe a locally uploaded video file using GROQ Whisper model.
    Expects: multipart/form-data with 'video_file' field
    Returns: { transcript: "transcribed text" }
    """
    logger.info("=" * 60)
    logger.info("📍 /transcribe_local_video endpoint called")
    logger.info("=" * 60)
    
    try:
        # Check if video file is in the request
        if 'video_file' not in request.files:
            logger.error("❌ No video file provided")
            return jsonify({"error": "No video file provided"}), 400
        
        video_file = request.files['video_file']
        
        if video_file.filename == '':
            logger.error("❌ Empty filename")
            return jsonify({"error": "Empty filename"}), 400
        
        # Check if file is a video
        allowed_extensions = {'mp4', 'avi', 'mov', 'mkv', 'flv', 'wmv', 'webm', 'mpg', 'mpeg'}
        file_ext = video_file.filename.rsplit('.', 1)[1].lower() if '.' in video_file.filename else ''
        
        if file_ext not in allowed_extensions:
            logger.error(f"❌ Invalid file type: {file_ext}")
            return jsonify({"error": f"Invalid file type. Allowed: {', '.join(allowed_extensions)}"}), 400
        
        logger.info(f"📁 Received video file: {video_file.filename}")
        
        # Create temp folder if it doesn't exist
        temp_folder = os.path.join(os.getcwd(), '../frontend/temp')
        os.makedirs(temp_folder, exist_ok=True)
        logger.info(f"📂 Temp folder: {temp_folder}")
        
        # Save the video file to temp folder
        video_path = os.path.join(temp_folder, video_file.filename)
        video_file.save(video_path)
        logger.info(f"✅ Video saved to: {video_path}")
        
        # Extract audio from video
        logger.info("🎵 Extracting audio from video...")
        audio_path = extract_audio_from_video(video_path)
        logger.info(f"✅ Audio extracted to: {audio_path}")
        
        # Transcribe audio using GROQ
        logger.info("🎤 Transcribing audio using GROQ...")
        transcript = transcribe_audio_with_groq(audio_path)
        logger.info(f"✅ Transcription complete")
        logger.info(f"📝 Transcript: {transcript[:100]}...")
        
        # Clean up temp audio file
        if os.path.exists(audio_path):
            os.remove(audio_path)
            logger.info(f"🗑️ Cleaned up audio file: {audio_path}")
        
        # Generate structured notes from transcript using LLM
        logger.info("📚 Generating structured notes from transcript...")
        try:
            notes = generate_notes_from_yt_in(transcript)
            logger.info(f"✅ Notes generated successfully")
        except Exception as e:
            logger.warning(f"⚠️ Could not generate notes: {str(e)}")
            notes = transcript  # Fallback to raw transcript
        
        # Generate keywords from transcript
        logger.info("🔍 Generating keywords from transcript...")
        keywords = generate_keywords_from_transcript(transcript)
        logger.info(f"✅ Keywords generated: {keywords}")
        
        # Generate timestamps from transcript (chunk into segments)
        logger.info("⏱️ Creating timestamps from transcript...")
        transcript_with_timestamps = create_timestamps_from_transcript(transcript)
        logger.info(f"✅ Timestamps created: {len(transcript_with_timestamps)} chunks")
        
        # Store embeddings in Pinecone
        logger.info("💾 Storing embeddings in Pinecone...")
        try:
            store_embeddings_for_local_video(transcript_with_timestamps)
            logger.info("✅ Embeddings stored in Pinecone")
        except Exception as e:
            logger.warning(f"⚠️ Could not store in Pinecone: {str(e)}")
        
        # Return data in same format as YouTube
        return jsonify({
            "transcript": transcript,
            "notes": notes,  # LLM-generated structured notes for display
            "keywords": keywords,  # Comma-separated string
            "transcript_with_timestamps": transcript_with_timestamps
        }), 200
    
    except Exception as e:
        logger.error(f"❌ Error: {str(e)}")
        logger.error(f"Traceback: {traceback.format_exc()}")
        return jsonify({"error": str(e)}), 500


def extract_audio_from_video(video_path):
    """
    Extract audio from a video file using ffmpeg.
    Returns the path to the extracted audio file.
    Uses imageio-ffmpeg for automatic binary management.
    """
    try:
        import subprocess
        import os as os_module
        import imageio_ffmpeg
        
        logger.info(f"📹 Loading video: {video_path}")
        
        # Generate audio file path
        audio_path = video_path.rsplit('.', 1)[0] + '_audio.wav'
        
        logger.info(f"🎵 Extracting audio to: {audio_path}")
        
        # Get FFmpeg path (auto-downloaded by imageio-ffmpeg)
        FFMPEG_PATH = imageio_ffmpeg.get_ffmpeg_exe()
        logger.info(f"✅ Using FFmpeg: {FFMPEG_PATH}")
        
        # Use ffmpeg to extract audio
        command = [
            FFMPEG_PATH,
            "-i", video_path,
            "-vn",  # No video
            "-acodec", "pcm_s16le",
            "-ar", "16000",  # 16kHz sample rate (standard for speech)
            "-ac", "1",  # Mono
            "-y",  # Overwrite output
            audio_path
        ]
        
        # DEBUG: Print command before running
        logger.info(f"🔧 Running command: {' '.join(command)}")
        
        # Run ffmpeg command
        result = subprocess.run(command, capture_output=True, text=True)
        
        if result.returncode != 0:
            logger.error(f"FFmpeg stdout: {result.stdout}")
            logger.error(f"FFmpeg stderr: {result.stderr}")
            raise Exception(f"FFmpeg error (code {result.returncode}): {result.stderr}")
        
        logger.info(f"✅ Audio extracted successfully to: {audio_path}")
        return audio_path
    
    except Exception as e:
        logger.error(f"❌ Failed to extract audio: {str(e)}")
        raise Exception(f"Failed to extract audio from video: {str(e)}")



def transcribe_audio_with_groq(audio_path):
    """
    Transcribe audio using GROQ Whisper API.
    Returns the transcript text.
    """
    try:
        from groq import Groq
        
        groq_api_key = os.getenv("GROQ_API_KEY")
        if not groq_api_key:
            raise Exception("GROQ_API_KEY not set in environment")
        
        client = Groq(api_key=groq_api_key)
        
        logger.info(f"🎤 Sending audio to GROQ Whisper API: {audio_path}")
        
        # Read the audio file
        with open(audio_path, "rb") as audio_file:
            transcript = client.audio.transcriptions.create(
                file=(audio_path, audio_file, "audio/mpeg"),
                model="whisper-large-v3-turbo",
                language="en",
            )
        
        return transcript.text
    
    except Exception as e:
        logger.error(f"❌ Failed to transcribe audio: {str(e)}")
        raise Exception(f"Failed to transcribe audio: {str(e)}")


if __name__ == '__main__':
    logger.info("🚀 " * 30)
    logger.info("🚀 STARTING FLASK SERVER 🚀")
    logger.info("SERVER PORT: 5001")
    logger.info("DEBUG MODE: OFF")
    logger.info("LOGGING LEVEL: DEBUG (Detailed logging enabled)")
    logger.info("🚀 " * 30)
    app.run(debug=False, port=5001)