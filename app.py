import os

from flask import Flask, render_template, request, jsonify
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


# =====================================================
# GET GEMINI API KEY
# =====================================================

api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    print("WARNING: GEMINI_API_KEY was not found in .env")


# =====================================================
# CREATE GEMINI CLIENT
# =====================================================

client = genai.Client(api_key=api_key)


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

    data = request.get_json()

    if not data:
        return jsonify({
            "reply": "No message was received."
        })


    user_message = data.get("message", "").strip()


    if not user_message:
        return jsonify({
            "reply": "Please enter a message."
        })


    # =================================================
    # GEMINI PROMPT
    # =================================================

    prompt = f"""
You are an AI Career Recommendation Assistant.

Your task is to analyze a student's career profile and provide
personalized career recommendations.

Here is the student's information:

{user_message}


IMPORTANT INSTRUCTIONS:

1. Carefully identify the student's:
   - Education
   - Technical skills
   - Interests
   - Experience level
   - Career goal

2. Recommend the TOP 3 career options that best match the
   information provided by the student.

3. For each career, provide:
   - Career name
   - Career Match level
   - Why it fits
   - Important skills to learn

4. Clearly identify ONE career as the BEST CAREER RECOMMENDATION.

5. Give a simple 5-step learning roadmap for the best career.

6. Give 2 additional alternative career options.

7. Suggest ONE beginner-friendly project that the student
   can build for their resume.

8. Do not invent information about the student.

9. Do not promise that the student will definitely get a job.

10. Keep the explanation practical and suitable for a
    college CSE student.

11. Use simple language.

12. Use the EXACT structure below.


### 🎯 Top Career Matches

#### 1. [Career Name]

**Career Match:** Excellent Match / Good Match / Moderate Match

**Why this career fits:**

Explain why this career matches the student's education,
skills, interests, experience, and career goal.

**Skills to learn:**

- Skill 1
- Skill 2
- Skill 3
- Skill 4


#### 2. [Career Name]

**Career Match:** Excellent Match / Good Match / Moderate Match

**Why this career fits:**

Explain why this career matches the student's profile.

**Skills to learn:**

- Skill 1
- Skill 2
- Skill 3
- Skill 4


#### 3. [Career Name]

**Career Match:** Excellent Match / Good Match / Moderate Match

**Why this career fits:**

Explain why this career matches the student's profile.

**Skills to learn:**

- Skill 1
- Skill 2
- Skill 3
- Skill 4


### 🏆 Best Career Recommendation

Clearly state the single best career and explain why it is
the strongest match for the student.


### 🗺️ Learning Roadmap

1. First step
2. Second step
3. Third step
4. Fourth step
5. Fifth step


### 💼 Alternative Career Options

- Career option 1 — brief explanation
- Career option 2 — brief explanation


### 🚀 Beginner Project

Suggest ONE practical beginner-friendly project related
to the recommended career.

Explain briefly:
- What to build
- Technologies to use
- What the student will learn


Keep the response clear, useful, and not unnecessarily long.
"""


    # =================================================
    # SEND REQUEST TO GEMINI
    # =================================================

    try:

        response = client.models.generate_content(
            model="gemini-3-flash-preview",
            contents=prompt
        )


        # Make sure Gemini returned text
        if response.text:

            return jsonify({
                "reply": response.text
            })

        else:

            return jsonify({
                "reply": "Gemini did not return a response."
            })


    except Exception as e:

        print("Gemini Error:", e)

        return jsonify({
            "reply": "Sorry, I couldn't process your request right now."
        })


# =====================================================
# START FLASK SERVER
# =====================================================

if __name__ == "__main__":

    app.run(
        debug=True
    )