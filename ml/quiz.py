import os
from dotenv import load_dotenv
from langchain_groq import ChatGroq
from langchain_core.messages import HumanMessage

# Load the GROQ API key from environment variables
load_dotenv()
GROQ_API_KEY = os.getenv("GROQ_API_KEY")

# Initialize the ChatGroq instance
llm = ChatGroq(temperature=0.5, groq_api_key=GROQ_API_KEY, model_name="llama-3.1-8b-instant")

# Define the JSON schema
json_schema = {
    "title": "mcq_quiz_generator",
    "description": "Gives the quiz questions and correct answer and 4 options for each question and a hint for each question",
    "type": "object",
    "properties": {
        "question": {
            "type": "string",
            "description": "Give the quiz question"
        },
        "all_4_options": {
            "type": "object",
            "description": "All the 4 options for the question as a) b) c) d). There should be only 4 options",
            "properties": {
                "a": {"type": "string"},
                "b": {"type": "string"},
                "c": {"type": "string"},
                "d": {"type": "string"}
            }
        },
        "correct_answer": {
            "type": "string",
            "description": "The correct answer to the question."
        },
        "correct_answer_option": {
            "type": "string",
            "description": "The correct option (a, b, c, or d) corresponding to the correct answer."
        },
        "hint": {
            "type": "string",
            "description": "A hint for the question",
            "default": None
        }
    },
    "required": ["question", "correct_answer", "all_4_options", "hint"]
}

# Chain the LLM to the structured output
structured_llm = llm.with_structured_output(json_schema)

def generate_quiz(topic, num_questions, context="", related_topics=""):
    quiz_questions = []  # contains all the quiz questions
    history = ""

    # Build context section — plain string, NOT a PromptTemplate (avoids {} parse errors)
    context_section = ""
    if context and context.strip():
        # Truncate context to avoid token limits (keep first 3000 chars)
        trimmed_context = context.strip()[:3000]
        context_section = (
            "\nThe quiz is based on the following educational content from a video:\n"
            "---\n"
            + trimmed_context
            + "\n---\n"
        )
    elif related_topics and related_topics.strip():
        context_section = f"\nThis quiz is part of a lesson that also covers: {related_topics}\n"

    related_section = ""
    if related_topics and related_topics.strip() and context_section:
        related_section = f"\nThis topic is part of a broader lesson that also covers: {related_topics}\n"

    for _ in range(num_questions):
        # Build the full prompt as a plain Python string so curly braces in context don't break anything
        prompt_text = (
            f"You are a quiz generator for an educational platform."
            f"{context_section}{related_section}"
            f'\nGenerate a multiple-choice question specifically about "{topic}" based on what was actually taught in the content above.'
            f"\n- The question should test understanding of concepts from the provided content, not generic trivia."
            f"\n- If no content is provided, generate a meaningful conceptual question about {topic}."
            f"\n- Provide the question, four options labeled a, b, c, and d, the correct answer, the correct option letter, and a helpful hint."
            f"\n- Ensure there are exactly four options."
            f"\n- THE FORMAT SHOULD STRICTLY match the schema."
            f"\nHere are the questions already generated (avoid duplicates):\n{history}"
            f"\nTHERE SHOULD BE NO DUPLICATE QUESTIONS STRICTLY."
        )

        response = structured_llm.invoke([HumanMessage(content=prompt_text)])

        # Check if the response contains the required keys
        if all(key in response for key in ["question", "correct_answer", "all_4_options", "hint"]):
            quiz_questions.append(response)
            history += f"\nQuestion: {response['question']}\nOptions: {response['all_4_options']}\n"
        else:
            raise ValueError("Response does not contain all required keys")

    return quiz_questions

# Uncomment the following lines to test the generate_quiz function individually
# if __name__ == "__main__":
#     topic = "Python"
#     num_questions = 5
#     quiz_questions = generate_quiz(topic, num_questions)
#     for i, quiz in enumerate(quiz_questions, 1):
#         print(f"Quiz Question {i}:")
#         print(quiz)
#         print("\n")