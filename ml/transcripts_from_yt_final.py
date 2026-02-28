import os
from groq import Groq
from dotenv import load_dotenv
load_dotenv()
import json
import logging

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
client = Groq(api_key=GROQ_API_KEY)

from youtube_transcript_api import YouTubeTranscriptApi

# Set up logging
logging.basicConfig(level=logging.DEBUG)
logger = logging.getLogger(__name__)

# Create a reusable instance (new API requires this)
ytt_api = YouTubeTranscriptApi()

def extract_video_id(youtube_url):
    """Extract video ID from various YouTube URL formats."""
    if "youtube.com/watch?v=" in youtube_url:
        video_id = youtube_url.split("v=")[-1]
    elif "youtu.be/" in youtube_url:
        video_id = youtube_url.split("youtu.be/")[-1]
    else:
        video_id = youtube_url.split("=")[-1]
    # Remove any additional parameters
    video_id = video_id.split("&")[0]
    return video_id

def get_transcript_with_timestamps(youtube_url):
    try:
        logger.info(f"🔍 Extracting video ID from URL: {youtube_url}")
        video_id = extract_video_id(youtube_url)
        logger.info(f"✅ Extracted Video ID: {video_id}")
        
        logger.info(f"⏳ Fetching transcript for video: {video_id}")
        # New API: use instance method .fetch() instead of static .get_transcript()
        fetched_transcript = ytt_api.fetch(video_id)
        # Convert to raw data (list of dicts with 'text', 'start', 'duration')
        transcript = fetched_transcript.to_raw_data()
        logger.info(f"✅ Successfully fetched transcript ({len(transcript)} entries)")
        
    except Exception as e:
        logger.error(f"❌ Error fetching transcript: {str(e)}")
        raise Exception(f"Failed to fetch transcript: {str(e)}")

    transcript_data = [
        {
            "start": entry["start"],
            "end": entry["start"] + entry["duration"],
            "text": entry["text"]
        }
        for entry in transcript
    ]

    interval = 120  # 30 seconds
    grouped_transcript = []
    current_start = transcript_data[0]["start"]
    current_text = []
    
    for entry in transcript_data:
        if entry["start"] - current_start < interval:
            current_text.append(entry["text"])
        else:
            # Append the current 30s chunk
            grouped_transcript.append({
                "start": current_start,
                "end": current_start + interval,
                "text": " ".join(current_text)
            })
            current_start = entry["start"]
            current_text = [entry["text"]]

    # Handle remaining text (if less than 30s left)
    if current_text:
        grouped_transcript.append({
            "start": current_start,
            "end": transcript_data[-1]["end"],  # Ends at the last available subtitle
            "text": " ".join(current_text)
        })

    # Save to file
    with open('transcripts_with_timestamps.json', 'w') as f:
        json.dump(grouped_transcript, f, indent=4)

    return grouped_transcript



def get_transcript_text(youtube_url):
    try:
        logger.info(f"🔍 Extracting video ID from URL: {youtube_url}")
        video_id = extract_video_id(youtube_url)
        logger.info(f"✅ Extracted Video ID: {video_id}")
        
        logger.info(f"⏳ Fetching transcript for video: {video_id}")
        # New API: use instance method .fetch() instead of static .get_transcript()
        fetched_transcript = ytt_api.fetch(video_id)
        # Convert to raw data (list of dicts with 'text', 'start', 'duration')
        transcript = fetched_transcript.to_raw_data()
        logger.info(f"✅ Successfully fetched transcript ({len(transcript)} entries)")
        
    except Exception as e:
        logger.error(f"❌ Error fetching transcript: {str(e)}")
        raise Exception(f"Failed to fetch transcript: {str(e)}")
    
    # Extracting text
    transcript_text = "".join([entry["text"] for entry in transcript])
    logger.info(f"✅ Extracted transcript text ({len(transcript_text)} characters)")
    return transcript_text

# if __name__ == "__main__":
#     full_trans = get_transcript_with_timestamps("https://www.youtube.com/watch?v=FMtayizdFiw")
#     only_text = get_transcript_text("https://www.youtube.com/watch?v=FMtayizdFiw")
#     print(only_text)
#     print(full_trans)


