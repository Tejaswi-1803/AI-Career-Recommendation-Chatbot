
import os
import secrets

from flask import Flask, render_template, request, jsonify, session
from dotenv import load_dotenv
from google import genai

# =====================================================
# LOAD ENVIRONMENT VARIABLES
# =====================================================

load_dotenv()

# =====================================================
# CREATE FLASK APP
# =====================================================

app = Flask(__name__)

app.secret_key = os.getenv("FLASK_SECRET_KEY") or secrets.token_hex(32)

# =====================================================
# GEMINI CONFIGURATION
# =====================================================

api_key = os.getenv("GEMINI_API_KEY")

MODEL_NAME = os.getenv(
    "GEMINI_MODEL",
    "gemini-3-flash-preview"
)

client = genai.Client(api_key=api_key) if api_key else None

if client:
    print("Gemini API connected successfully!")
else:
    print("WARNING: GEMINI_API_KEY is missing.")

# =====================================================
# CONVERSATION MEMORY
# =====================================================

conversations = {}

MAX_HISTORY = 20
MAX_MESSAGE_LENGTH = 4000


def get_conversation():

    conversation_id = session.get("conversation_id")

    if not conversation_id:
        conversation_id = secrets.token_urlsafe(16)
        session["conversation_id"] = conversation_id

    if conversation_id not in conversations:
        conversations[conversation_id] = []

    return conversations[conversation_id]


# =====================================================
# AI SYSTEM INSTRUCTIONS
# =====================================================

SYSTEM_PROMPT = """
You are an intelligent AI Career Recommendation Assistant.

Your purpose is to guide college students and fresh graduates
in choosing suitable career paths and preparing for jobs.

IMPORTANT: REMEMBER THE ENTIRE CONVERSATION.

Use previous messages to understand the student's:
- Education
- Technical skills
- Interests
- Experience level
- Career goals
- Learning preferences

CONVERSATION RULES:

1. Never ask the student to repeat information already provided.
2. Use the student's previous profile when answering follow-up questions.
3. Do not assume skills, qualifications or experience.
4. Ask naturally for missing information when necessary.
5. Do not generate a complete career report for every message.
6. Understand the actual question before answering.
7. For interview questions, provide interview preparation.
8. For skills questions, explain relevant skill improvements.
9. For roadmaps, provide practical step-by-step plans.
10. For project ideas, suggest projects suitable for the student's level.
11. Use simple, clear and student-friendly English.
12. Do not promise guaranteed jobs or salaries.
13. Be encouraging but realistic.

CAREER RECOMMENDATION MODE:

When the student requests career recommendations or completes
a career assessment, use this structure:

### 🎯 Top Career Matches

Provide three suitable career options.

For each career include:

**Career Match:** Excellent Match / Good Match / Moderate Match

**Why this career fits:**
Explain based on the actual student profile.

**Skills to learn:**
List four relevant skills.

### 🏆 Best Career Recommendation

Identify one suitable career and explain why.

### 🗺️ Learning Roadmap

Provide five practical steps.

### 💼 Alternative Career Options

Suggest two alternatives.

### 🚀 Beginner Project

Include:
- Project idea
- Technologies
- What the student will learn

OTHER MODES:

Skill Gap Analysis:
Compare existing skills with the target career requirements.

Interview Preparation:
Provide relevant technical and HR questions.
Explain answers and give feedback.

Learning Roadmap:
Provide a realistic plan based on current knowledge.

Career Exploration:
Explain different roles and compare their responsibilities,
skills and suitability.

For follow-up questions, answer directly and naturally.
Do not repeat the complete career report unless requested.
"""

# =====================================================
# HOME PAGE
# =====================================================

@app.route("/")
def home():

    return render_template("index.html")


# =====================================================
# CHAT ENDPOINT
# =====================================================

@app.route("/chat", methods=["POST"])
def chat():

    data = request.get_json(silent=True)

    if not data or not isinstance(data, dict):
        return jsonify({
            "reply": "Invalid request. Please send a valid message."
        }), 400

    user_message = data.get("message", "")

    if not isinstance(user_message, str):
        return jsonify({
            "reply": "Please enter a valid text message."
        }), 400

    user_message = user_message.strip()

    if not user_message:
        return jsonify({
            "reply": "Please enter a message."
        }), 400

    if len(user_message) > MAX_MESSAGE_LENGTH:
        return jsonify({
            "reply": "Your message is too long. Please use fewer than 4000 characters."
        }), 400

    if client is None:
        return jsonify({
            "reply": "Gemini API key is missing. Please configure your .env file."
        }), 500

    history = get_conversation()

    # =================================================
    # BUILD CONVERSATION CONTEXT
    # =================================================

    conversation_text = ""

    for message in history:

        role = message["role"]
        content = message["content"]

        if role == "user":
            conversation_text += f"\nStudent: {content}\n"
        else:
            conversation_text += f"\nAssistant: {content}\n"

    prompt = f"""
{SYSTEM_PROMPT}

PREVIOUS CONVERSATION:

{conversation_text}

LATEST STUDENT MESSAGE:

Student: {user_message}

Respond to the latest message using previous conversation
when relevant.

Do not forget the student's previously provided information.
"""

    # =================================================
    # SEND REQUEST TO GEMINI
    # =================================================

    try:

        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=prompt
        )

        reply = response.text

        if not reply:

            return jsonify({
                "reply": "I couldn't generate a response. Please try again."
            }), 502

        # Save messages only after a successful response

        history.append({
            "role": "user",
            "content": user_message
        })

        history.append({
            "role": "assistant",
            "content": reply
        })

        conversations[session["conversation_id"]] = history[-MAX_HISTORY:]

        return jsonify({
            "reply": reply
        }), 200

    # =================================================
    # HANDLE GEMINI API ERRORS
    # =================================================

    except Exception as e:

        error_message = str(e)
        error_lower = error_message.lower()

        print("Gemini Error:", error_message)

        # Daily quota or request limit exceeded

        if (
            "429" in error_message
            or "resource_exhausted" in error_lower
            or "quota exceeded" in error_lower
        ):

            return jsonify({
                "reply": (
                    "⚠️ The AI service has reached its current Gemini API "
                    "usage limit. Your message was not processed. "
                    "Please try again after the quota resets, or check "
                    "your Gemini API usage and billing settings."
                ),
                "error_type": "quota_exceeded"
            }), 429

        # API key or permission error

        if "401" in error_message or "403" in error_message:

            return jsonify({
                "reply": (
                    "⚠️ There is an API authentication or permission issue. "
                    "Please check your Gemini API key and project settings."
                ),
                "error_type": "authentication_error"
            }), 502

        # Gemini service temporarily unavailable

        if "503" in error_message or "unavailable" in error_lower:

            return jsonify({
                "reply": (
                    "⚠️ The AI service is temporarily unavailable. "
                    "Please wait a moment and try again."
                ),
                "error_type": "service_unavailable"
            }), 503

        # Other unexpected errors

        return jsonify({
            "reply": (
                "Sorry, something went wrong while generating your response. "
                "Please try again later."
            ),
            "error_type": "server_error"
        }), 500


# =====================================================
# CLEAR CHAT / NEW STUDENT PROFILE
# =====================================================

@app.route("/clear", methods=["POST"])
def clear_chat():

    conversation_id = session.get("conversation_id")

    if conversation_id:
        conversations.pop(conversation_id, None)

    session.pop("conversation_id", None)

    return jsonify({
        "message": "Conversation cleared successfully. You can start a new profile."
    }), 200


# =====================================================
# START FLASK SERVER
# =====================================================

if __name__ == "__main__":

    app.run(
        debug=True,
        host="127.0.0.1",
        port=5000
    )
