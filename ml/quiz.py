import os
import json
import re
from dotenv import load_dotenv
from langchain_groq import ChatGroq
from langchain_core.messages import HumanMessage

# Load the GROQ API key from environment variables
load_dotenv()
GROQ_API_KEY = os.getenv("GROQ_API_KEY")

# Initialize the ChatGroq instance (plain, no structured output — we parse JSON ourselves)
llm = ChatGroq(temperature=0.5, groq_api_key=GROQ_API_KEY, model_name="llama-3.1-8b-instant")


def generate_quiz(topic, num_questions, context="", related_topics=""):
    # Build context section — kept short to stay within 6000 TPM free-tier limit
    context_section = ""
    if context and context.strip():
        # Trim to 600 chars — enough for grounding, won't blow up tokens
        trimmed_context = context.strip()[:600]
        context_section = f"\nRELEVANT VIDEO CONTENT:\n{trimmed_context}\n"
    elif related_topics and related_topics.strip():
        context_section = f"\nThis topic is part of a lesson covering: {related_topics}\n"

    # Single prompt that asks for ALL questions at once — one API call, no rate-limit loop
    prompt_text = (
        f"You are a quiz generator for an educational platform.{context_section}\n"
        f'Generate exactly {num_questions} unique multiple-choice questions about "{topic}".\n'
        f"Base the questions on the video content above when provided.\n\n"
        f"Return ONLY a valid JSON array. Each element must have exactly these keys:\n"
        f'  "question": string\n'
        f'  "all_4_options": object with keys "a", "b", "c", "d" (each a string)\n'
        f'  "correct_answer": the full text of the correct answer\n'
        f'  "correct_answer_option": one of "a", "b", "c", "d"\n'
        f'  "hint": a short hint string\n\n'
        f"No explanation, no markdown, no code fences — just the raw JSON array."
    )

    response = llm.invoke([HumanMessage(content=prompt_text)])
    raw = response.content.strip()

    # Strip markdown code fences if the model wraps the JSON anyway
    raw = re.sub(r"^```(?:json)?\s*", "", raw)
    raw = re.sub(r"\s*```$", "", raw)

    quiz_questions = json.loads(raw)

    # Validate and normalise each question
    validated = []
    for q in quiz_questions:
        if all(k in q for k in ["question", "all_4_options", "correct_answer", "hint"]):
            # Ensure correct_answer_option exists
            if "correct_answer_option" not in q:
                q["correct_answer_option"] = ""
            validated.append(q)

    if not validated:
        raise ValueError("Failed to generate any quiz questions. Please try again.")

    return validated

# Uncomment the following lines to test the generate_quiz function individually
# if __name__ == "__main__":
#     topic = "Python"
#     num_questions = 5
#     quiz_questions = generate_quiz(topic, num_questions)
#     for i, quiz in enumerate(quiz_questions, 1):
#         print(f"Quiz Question {i}:")
#         print(quiz)
#         print("\n")