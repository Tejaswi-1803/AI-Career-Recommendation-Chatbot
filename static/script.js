const chatBox = document.getElementById("chatBox");
const userInput = document.getElementById("userInput");
const sendButton = document.getElementById("sendButton");
const assessmentButton = document.getElementById("assessmentButton");


// =====================================================
// FORMAT BOT MESSAGE
// =====================================================

function formatBotMessage(message) {

    // Escape HTML characters
    message = message
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    // Convert ### headings
    message = message.replace(
        /^###\s*(.+)$/gm,
        '<h3>$1</h3>'
    );

    // Convert **bold text**
    message = message.replace(
        /\*\*(.*?)\*\*/g,
        "<strong>$1</strong>"
    );

    // Convert bullet points beginning with -
    message = message.replace(
        /^\s*-\s+(.+)$/gm,
        "<li>$1</li>"
    );

    // Convert bullet points beginning with *
    message = message.replace(
        /^\s*\*\s+(.+)$/gm,
        "<li>$1</li>"
    );

    // Convert numbered points such as:
    // 1. Backend Developer
    // 2. Systems Engineer
    message = message.replace(
        /^\s*\d+\.\s+(.+)$/gm,
        "<li>$1</li>"
    );

    // Convert horizontal lines
    message = message.replace(
        /^\s*---+\s*$/gm,
        "<hr>"
    );

    // Convert line breaks
    message = message.replace(/\n/g, "<br>");

    return message;
}

// =====================================================
// ADD MESSAGE TO CHAT
// =====================================================

function addMessage(message, sender) {

    const messageDiv = document.createElement("div");

    messageDiv.classList.add("message");

    if (sender === "user") {

        messageDiv.classList.add("user-message");

        messageDiv.innerHTML = `
            <div class="message-content">
                <p>${message}</p>
            </div>
        `;

    } else {

        messageDiv.classList.add("bot-message");

        const formattedMessage = formatBotMessage(message);

        messageDiv.innerHTML = `
            <div class="avatar">🤖</div>
            <div class="message-content">
                ${formattedMessage}
            </div>
        `;
    }

    chatBox.appendChild(messageDiv);

    chatBox.scrollTop = chatBox.scrollHeight;
}


// =====================================================
// CAREER ASSESSMENT VARIABLES
// =====================================================

let assessmentStep = 0;

const assessmentQuestions = [

    "🎓 What is your education? For example: B.Tech CSE, BCA, MCA, etc.",

    "💻 What technical skills do you currently have? For example: Java, Python, SQL, HTML/CSS.",

    "❤️ What technology areas or subjects are you interested in?",

    "📈 What is your experience level? For example: Beginner, Intermediate, Internship experience.",

    "🎯 What is your main career goal? For example: software job, high salary, AI career, government job, etc."

];

let assessmentAnswers = [];


// =====================================================
// START CAREER ASSESSMENT
// =====================================================

assessmentButton.addEventListener("click", function () {

    // Reset assessment
    assessmentStep = 0;
    assessmentAnswers = [];

    addMessage(
        "Great! 🎯 Let's find a suitable career path for you. I will ask you 5 questions.",
        "bot"
    );

    askNextAssessmentQuestion();

});


// =====================================================
// ASK ASSESSMENT QUESTIONS
// =====================================================

function askNextAssessmentQuestion() {

    if (assessmentStep < assessmentQuestions.length) {

        addMessage(
            assessmentQuestions[assessmentStep],
            "bot"
        );

    } else {

        finishAssessment();

    }
}


// =====================================================
// FINISH ASSESSMENT
// =====================================================

function finishAssessment() {

    const profile = `
Education: ${assessmentAnswers[0]}
Technical Skills: ${assessmentAnswers[1]}
Interests: ${assessmentAnswers[2]}
Experience Level: ${assessmentAnswers[3]}
Career Goal: ${assessmentAnswers[4]}
`;

    // Mark assessment as completed
    assessmentStep = assessmentQuestions.length;

    addMessage(
        "Thanks! 🎉 I have collected your career profile. Analyzing it with AI...",
        "bot"
    );

    sendProfileToAI(profile);
}


// =====================================================
// SEND CAREER PROFILE TO GEMINI
// =====================================================

async function sendProfileToAI(profile) {

    sendButton.disabled = true;

    addMessage(
        "Analyzing your profile... 🤖",
        "bot"
    );

    try {

        const response = await fetch("/chat", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                message: `
You are an AI Career Recommendation Assistant.

You are given the following student's career assessment profile:

${profile}

Analyze the student's education, technical skills, interests, experience level, and career goal.

Provide a personalized career recommendation using the following format:

### 🎯 Top Career Matches

For each of the TOP 3 career options, provide:

1. Career name
2. Career Match: Excellent Match / Good Match / Moderate Match
3. Why this career fits the student's profile
4. Important skills to learn

### 🏆 Best Career Recommendation

Clearly identify the single best career option and explain why it is the strongest match.

### 🗺️ Learning Roadmap

Give a simple 5-step roadmap for the best career, starting from the student's current level.

### 💼 Alternative Career Options

Suggest 2 additional career options and briefly explain why they could also suit the student.

### 🚀 Beginner Project

Suggest one practical project that the student can build to improve their skills and strengthen their resume.

Keep the response clear, practical, and suitable for a CSE student.

Use headings, bullet points, and simple language.
`
            })

        });


        // Check if server response is successful
        if (!response.ok) {

            throw new Error(
                "Server returned status: " + response.status
            );

        }


        const data = await response.json();


        // Remove "Analyzing your profile..." message
        const messages = document.querySelectorAll(".bot-message");

        if (messages.length > 0) {

            messages[messages.length - 1].remove();

        }


        // Display AI response
        if (data.reply) {

            addMessage(
                data.reply,
                "bot"
            );

        } else {

            addMessage(
                "Sorry, I didn't receive a recommendation from the AI.",
                "bot"
            );

        }

    } catch (error) {

        console.error("Career Assessment Error:", error);


        // Remove analyzing message
        const messages = document.querySelectorAll(".bot-message");

        if (messages.length > 0) {

            messages[messages.length - 1].remove();

        }


        addMessage(
            "Sorry, I couldn't analyze your career profile right now. Please try again.",
            "bot"
        );

    } finally {

        sendButton.disabled = false;

        userInput.focus();

    }
}


// =====================================================
// NORMAL CHATBOT
// =====================================================

async function sendMessage() {

    const message = userInput.value.trim();

    if (message === "") {

        return;

    }


    // Show user's message
    addMessage(
        message,
        "user"
    );


    // Clear input
    userInput.value = "";


    // =================================================
    // CAREER ASSESSMENT MODE
    // =================================================

    if (assessmentStep < assessmentQuestions.length) {

        // Save answer
        assessmentAnswers.push(message);

        // Move to next question
        assessmentStep++;


        // Ask next question
        setTimeout(function () {

            askNextAssessmentQuestion();

        }, 400);


        return;
    }


    // =================================================
    // NORMAL AI CHAT MODE
    // =================================================

    sendButton.disabled = true;

    addMessage(
        "Thinking... 🤔",
        "bot"
    );


    try {

        const response = await fetch(
            "/chat",
            {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    message: message
                })

            }
        );


        if (!response.ok) {

            throw new Error(
                "Server returned status: " + response.status
            );

        }


        const data = await response.json();


        // Remove Thinking message
        const messages = document.querySelectorAll(".bot-message");

        if (messages.length > 0) {

            messages[messages.length - 1].remove();

        }


        if (data.reply) {

            addMessage(
                data.reply,
                "bot"
            );

        } else {

            addMessage(
                "Sorry, I couldn't generate a response.",
                "bot"
            );

        }

    } catch (error) {

        console.error("Chat Error:", error);


        // Remove Thinking message
        const messages = document.querySelectorAll(".bot-message");

        if (messages.length > 0) {

            messages[messages.length - 1].remove();

        }


        addMessage(
            "Sorry, something went wrong while connecting to the AI.",
            "bot"
        );

    } finally {

        sendButton.disabled = false;

        userInput.focus();

    }
}


// =====================================================
// SEND BUTTON
// =====================================================

sendButton.addEventListener(
    "click",
    sendMessage
);


// =====================================================
// ENTER KEY
// =====================================================

userInput.addEventListener(
    "keypress",
    function (event) {

        if (event.key === "Enter") {

            sendMessage();

        }

    }
);