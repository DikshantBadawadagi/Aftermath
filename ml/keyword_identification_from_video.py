from dotenv import load_dotenv
from langchain_core.prompts import ChatPromptTemplate
from langchain_groq import ChatGroq
import os
from transcripts_from_yt_final import get_transcript_text

load_dotenv()
GROQ_API_KEY = os.getenv("GROQ_API_KEY")



def generate_keywords(transcript_text):
    # transcript_text = get_transcript_text(youtube_url)
    prompt = """
    You are an expert educator analyzing a video transcript.
    Identify 5 to 7 key concepts or topics from the transcript that are ACTUALLY TAUGHT in this video.
    These topics will be used to generate quiz questions, so they must be:
    - Specific enough to generate meaningful questions (e.g. "Binary Search Trees" not just "trees")
    - Concepts actually explained or discussed in the transcript
    - Short noun phrases (2-5 words max each)
    - NOT verbs, actions, or generic words like "introduction", "overview", "example"
    
    Return ONLY a comma-separated list. No numbering, no explanation.
    
    Good examples:
    - "Binary search trees, Hash tables, Dynamic programming, Memoization, Greedy algorithms"
    - "Photosynthesis, Cellular respiration, ATP synthesis, Calvin cycle, Light reactions"
    - "Newton's laws of motion, Gravitational force, Projectile motion, Friction, Momentum"
    
    """

    llm = ChatGroq(temperature=0.2, groq_api_key=GROQ_API_KEY, model_name="llama-3.1-8b-instant")

    # Build the full prompt with the transcript text
    actual_prompt = ChatPromptTemplate.from_messages([
        ("system", prompt + "\n\nTRANSCRIPT:\n" + transcript_text),
        ("human", "{input}")
    ])

    chain = actual_prompt | llm
    response = chain.invoke({"input": "Generate 5-7 specific key concepts as a comma-separated list. Only the list, nothing else."})
    
    # Clean up and return
    result = response.content.strip().replace("\n", ", ")
    # Remove any leading/trailing bullets or numbering artifacts
    result = result.lstrip("- •1234567890.)")
    return result

# if __name__ == "__main__":
#     youtube_url = "https://www.youtube.com/watch?v=FMtayizdFiw"
#     keywords = generate_keywords(youtube_url)
#     print(keywords)