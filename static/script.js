
"use strict";

// ============================================
// DOM ELEMENTS
// ============================================

const chatBox = document.getElementById("chatBox");
const userInput = document.getElementById("userInput");
const sendButton = document.getElementById("sendButton");
const assessmentButton = document.getElementById("assessmentButton");
const clearButton = document.getElementById("clearButton");
const chatForm = document.getElementById("chatForm");
const suggestionPanel = document.getElementById("suggestionPanel");


// ============================================
// STUDENT PROFILE
// ============================================

function createEmptyProfile() {
    return {
        education: "",
        skills: "",
        interests: "",
        experience: "",
        goal: ""
    };
}

let studentProfile = createEmptyProfile();

let assessmentActive = false;
let assessmentStep = 0;
let isSending = false;


// ============================================
// SAFE INLINE MARKDOWN
// ============================================

function addInlineText(parent, text) {

    const pattern = /(\*\*.*?\*\*|`[^`]+`|\*[^*]+\*)/g;

    let lastIndex = 0;
    let match;

    while ((match = pattern.exec(text)) !== null) {

        parent.appendChild(
            document.createTextNode(text.slice(lastIndex, match.index))
        );

        const token = match[0];
        let element;

        if (token.startsWith("**")) {
            element = document.createElement("strong");
            element.textContent = token.slice(2, -2);

        } else if (token.startsWith("`")) {
            element = document.createElement("code");
            element.textContent = token.slice(1, -1);

        } else {
            element = document.createElement("em");
            element.textContent = token.slice(1, -1);
        }

        parent.appendChild(element);
        lastIndex = pattern.lastIndex;
    }

    parent.appendChild(
        document.createTextNode(text.slice(lastIndex))
    );
}


// ============================================
// TABLE SUPPORT
// ============================================

function isTableRow(line) {
    return line.trim().startsWith("|") &&
           line.trim().endsWith("|");
}

function isTableSeparator(line) {
    return /^\|?[\s:|-]+\|?$/.test(line.trim()) &&
           line.includes("-");
}

function renderTable(container, lines, startIndex) {

    const table = document.createElement("table");
    const thead = document.createElement("thead");
    const tbody = document.createElement("tbody");

    function getCells(line) {
        return line.trim()
            .replace(/^\|/, "")
            .replace(/\|$/, "")
            .split("|")
            .map(cell => cell.trim());
    }

    const headerRow = document.createElement("tr");

    getCells(lines[startIndex]).forEach(value => {
        const th = document.createElement("th");
        addInlineText(th, value);
        headerRow.appendChild(th);
    });

    thead.appendChild(headerRow);

    let i = startIndex + 2;

    while (i < lines.length && isTableRow(lines[i])) {

        const row = document.createElement("tr");

        getCells(lines[i]).forEach(value => {
            const td = document.createElement("td");
            addInlineText(td, value);
            row.appendChild(td);
        });

        tbody.appendChild(row);
        i++;
    }

    table.appendChild(thead);
    table.appendChild(tbody);
    container.appendChild(table);

    return i;
}


// ============================================
// MARKDOWN RENDERER
// ============================================

function renderMarkdown(container, message) {

    const lines = String(message)
        .replace(/\r/g, "")
        .split("\n");

    let i = 0;

    function addParagraph(text) {
        const p = document.createElement("p");
        addInlineText(p, text);
        container.appendChild(p);
    }

    while (i < lines.length) {

        const line = lines[i].trim();

        if (!line) {
            i++;
            continue;
        }

        // Code blocks
        if (line.startsWith("```")) {

            i++;

            const codeLines = [];

            while (
                i < lines.length &&
                !lines[i].trim().startsWith("```")
            ) {
                codeLines.push(lines[i]);
                i++;
            }

            if (i < lines.length) i++;

            const pre = document.createElement("pre");
            const code = document.createElement("code");

            code.textContent = codeLines.join("\n");

            pre.appendChild(code);
            container.appendChild(pre);

            continue;
        }

        // Tables
        if (
            isTableRow(line) &&
            i + 1 < lines.length &&
            isTableSeparator(lines[i + 1])
        ) {
            i = renderTable(container, lines, i);
            continue;
        }

        // Horizontal rules
        if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
            container.appendChild(document.createElement("hr"));
            i++;
            continue;
        }

        // Headings
        const heading = line.match(/^(#{1,3})\s+(.+)$/);

        if (heading) {

            const element = document.createElement(
                heading[1].length === 1 ? "h2" : "h3"
            );

            addInlineText(element, heading[2]);
            container.appendChild(element);

            i++;
            continue;
        }

        // Bullet lists
        if (/^[-*]\s+/.test(line)) {

            const ul = document.createElement("ul");

            while (
                i < lines.length &&
                /^[-*]\s+/.test(lines[i].trim())
            ) {

                const li = document.createElement("li");

                addInlineText(
                    li,
                    lines[i].trim().replace(/^[-*]\s+/, "")
                );

                ul.appendChild(li);
                i++;
            }

            container.appendChild(ul);
            continue;
        }

        // Numbered lists
        if (/^\d+[.)]\s+/.test(line)) {

            const ol = document.createElement("ol");

            while (
                i < lines.length &&
                /^\d+[.)]\s+/.test(lines[i].trim())
            ) {

                const li = document.createElement("li");

                addInlineText(
                    li,
                    lines[i].trim().replace(/^\d+[.)]\s+/, "")
                );

                ol.appendChild(li);
                i++;
            }

            container.appendChild(ol);
            continue;
        }

        // Paragraphs
        const paragraphLines = [line];

        i++;

        while (i < lines.length) {

            const next = lines[i].trim();

            if (
                !next ||
                /^#{1,3}\s+/.test(next) ||
                /^[-*]\s+/.test(next) ||
                /^\d+[.)]\s+/.test(next) ||
                /^(-{3,}|\*{3,}|_{3,})$/.test(next) ||
                next.startsWith("```") ||
                (
                    isTableRow(next) &&
                    i + 1 < lines.length &&
                    isTableSeparator(lines[i + 1])
                )
            ) {
                break;
            }

            paragraphLines.push(next);
            i++;
        }

        addParagraph(paragraphLines.join(" "));
    }
}


// ============================================
// DISPLAY MESSAGES
// ============================================

function addMessage(message, sender) {

    const messageDiv = document.createElement("div");
    messageDiv.classList.add("message");

    if (sender === "user") {

        messageDiv.classList.add("user-message");

        const content = document.createElement("div");
        content.className = "message-content";

        const p = document.createElement("p");
        p.textContent = message;

        content.appendChild(p);
        messageDiv.appendChild(content);

    } else {

        messageDiv.classList.add("bot-message");

        const avatar = document.createElement("div");
        avatar.className = "avatar";
        avatar.textContent = "🤖";

        const content = document.createElement("div");
        content.className = "message-content";

        renderMarkdown(content, message);

        messageDiv.appendChild(avatar);
        messageDiv.appendChild(content);
    }

    chatBox.appendChild(messageDiv);
    chatBox.scrollTop = chatBox.scrollHeight;

    return messageDiv;
}


// ============================================
// TYPING ANIMATION
// ============================================

function showTypingIndicator() {

    const message = document.createElement("div");
    message.className = "message bot-message";

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = "🤖";

    const content = document.createElement("div");
    content.className = "message-content typing-indicator";

    content.setAttribute("aria-label", "AI is generating a response");

    for (let i = 0; i < 3; i++) {
        content.appendChild(document.createElement("span"));
    }

    message.appendChild(avatar);
    message.appendChild(content);

    chatBox.appendChild(message);
    chatBox.scrollTop = chatBox.scrollHeight;

    return message;
}


// ============================================
// SUGGESTED PROMPTS
// ============================================

if (suggestionPanel) {

    suggestionPanel.addEventListener("click", function(event) {

        const button = event.target.closest(".suggestion-card");

        if (!button || isSending) return;

        const prompt = button.dataset.prompt;

        if (!prompt) return;

        userInput.value = prompt;
        sendMessage();
    });
}

function hideSuggestions() {
    if (suggestionPanel) {
        suggestionPanel.style.display = "none";
    }
}

function showSuggestions() {
    if (suggestionPanel) {
        suggestionPanel.style.display = "block";
    }
}


// ============================================
// PROFILE DETECTION
// ============================================

function detectProfile(message) {

    const text = message.toLowerCase();

    // Education
    const educationMatch = message.match(
        /\b(?:B\.?\s*Tech|BCA|MCA|B\.?\s*Sc|BBA|MBA|BE|B\.?\s*Com)\b(?:\s+[A-Za-z0-9]+){0,4}/i
    );

    if (educationMatch) {
        studentProfile.education = educationMatch[0].trim();
    } else if (/computer science/i.test(message)) {
        studentProfile.education = "Computer Science student";
    }

    // Skills
    const skillsMentioned =
        /\b(i know|i have knowledge of|my skills include|i am familiar with|i have worked with|i learned|i have learned|technical skills are)\b/i
            .test(message);

    if (skillsMentioned) {

        const skillNames = [
            "java", "python", "sql", "html", "css",
            "javascript", "c++", "c", "react", "node.js",
            "mongodb", "dsa", "spring boot", "flask",
            "mysql", "postgresql", "git",
            "machine learning", "deep learning"
        ];

        const foundSkills = skillNames.filter(skill => {

            const escaped = skill.replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&"
            );

            const regex = new RegExp(
                `(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`,
                "i"
            );

            return regex.test(text);
        });

        if (foundSkills.length > 0) {
            studentProfile.skills = foundSkills.join(", ");
        }
    }

    // Interests
    const interestMatch = message.match(
        /interested in\s+([^,.]+)/i
    );

    if (interestMatch) {
        studentProfile.interests = interestMatch[1].trim();
    }

    // Experience
    if (/\bbeginner\b/i.test(text)) {
        studentProfile.experience = "Beginner";
    } else if (/\bintermediate\b/i.test(text)) {
        studentProfile.experience = "Intermediate";
    } else if (/\badvanced\b/i.test(text)) {
        studentProfile.experience = "Advanced";
    }

    // Career goal
    const goalMatch = message.match(
        /(?:want to become|aim to become|career goal is|want to work as|my goal is to become)\s+(?:a|an)?\s*([^,.]+)/i
    );

    if (goalMatch) {
        studentProfile.goal = goalMatch[1].trim();
    } else if (/software engineer/i.test(text)) {
        studentProfile.goal = "Software Engineer";
    } else if (/data analyst/i.test(text)) {
        studentProfile.goal = "Data Analyst";
    } else if (/ai engineer/i.test(text)) {
        studentProfile.goal = "AI Engineer";
    }
}


// ============================================
// PROFILE SUMMARY
// ============================================

function getProfileSummary() {

    return `
Education: ${studentProfile.education || "Not provided"}

Technical Skills: ${studentProfile.skills || "Not provided"}

Interests: ${studentProfile.interests || "Not provided"}

Experience Level: ${studentProfile.experience || "Not provided"}

Career Goal: ${studentProfile.goal || "Not provided"}
`;
}


// ============================================
// ASSESSMENT QUESTIONS
// ============================================

const assessmentQuestions = [

    {
        key: "education",
        question: "🎓 What is your education? For example: B.Tech CSE, BCA, MCA."
    },

    {
        key: "skills",
        question: "💻 What technical skills do you currently have? For example: Java, Python, SQL, HTML/CSS."
    },

    {
        key: "interests",
        question: "❤️ Which technology areas or subjects are you interested in?"
    },

    {
        key: "experience",
        question: "📈 What is your experience level? Beginner, Intermediate, or Internship experience?"
    },

    {
        key: "goal",
        question: "🎯 What is your main career goal? For example: Software Engineer, Data Analyst, AI Engineer."
    }
];


// ============================================
// ASSESSMENT FLOW
// ============================================

function askNextAssessmentQuestion() {

    while (assessmentStep < assessmentQuestions.length) {

        const current = assessmentQuestions[assessmentStep];

        if (!studentProfile[current.key]) {
            addMessage(current.question, "bot");
            return;
        }

        assessmentStep++;
    }

    finishAssessment();
}


// ============================================
// START ASSESSMENT
// ============================================

assessmentButton.addEventListener("click", function() {

    if (isSending || assessmentActive) return;

    hideSuggestions();

    assessmentActive = true;
    assessmentStep = 0;

    addMessage(
        "Great! 🎯 Let's complete your career assessment. I'll skip details you've already shared.",
        "bot"
    );

    askNextAssessmentQuestion();
});


// ============================================
// FINISH ASSESSMENT
// ============================================

function finishAssessment() {

    assessmentActive = false;

    addMessage(
        "Thanks! 🎉 I have collected your career profile. Let me analyze it.",
        "bot"
    );

    sendProfileToAI();
}


// ============================================
// SEND ASSESSMENT TO GEMINI
// ============================================

async function sendProfileToAI() {

    const profile = getProfileSummary();

    await requestAI(`
The student's career profile is:

${profile}

Provide personalized career recommendations based on this profile.

Include:

1. Top 3 suitable career options.
2. The best career option and why.
3. Skills the student should improve.
4. A beginner-friendly learning roadmap.
5. A practical project suggestion.

IMPORTANT:

- Do not ask questions about information already provided.
- Use the student's actual skills and experience level.
- Do not assume that the student is an expert.
- Distinguish between existing skills and skills to learn.
- Keep the explanation simple and practical.
- Do not invent qualifications, experience or projects.
- If some information is missing, mention it rather than assuming.
`);
}


// ============================================
// COMMON AI REQUEST - UPDATED
// ============================================

async function requestAI(message) {

    if (isSending) return;

    isSending = true;

    sendButton.disabled = true;
    assessmentButton.disabled = true;

    if (clearButton) {
        clearButton.disabled = true;
    }

    const typingMessage = showTypingIndicator();

    // Set a 90-second request timeout
    const controller = new AbortController();

    const timeoutId = setTimeout(() => {
        controller.abort();
    }, 90000);

    try {

        const response = await fetch("/chat", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                message: message
            }),

            signal: controller.signal
        });

        const data = await response.json();

        typingMessage.remove();

        if (!response.ok) {

            addMessage(
                data.reply || "Gemini is temporarily unavailable. Please try again in a moment.",
                "bot"
            );

            return;
        }

        if (data.reply && data.reply.trim()) {

            addMessage(data.reply, "bot");

        } else {

            addMessage(
                "I received an empty response. Please try asking again.",
                "bot"
            );
        }

    } catch (error) {

        console.error("Chat Error:", error);

        typingMessage.remove();

        if (error.name === "AbortError") {

            addMessage(
                "The response is taking longer than expected. Please try sending your question again.",
                "bot"
            );

        } else {

            addMessage(
                "Unable to connect to the server. Please check your internet connection and try again.",
                "bot"
            );
        }

    } finally {

        clearTimeout(timeoutId);

        typingMessage.remove();

        isSending = false;

        sendButton.disabled = false;
        assessmentButton.disabled = false;

        if (clearButton) {
            clearButton.disabled = false;
        }

        userInput.focus();
    }
}


// ============================================
// NORMAL CHAT
// ============================================

async function sendMessage() {

    const message = userInput.value.trim();

    if (!message || isSending) return;

    hideSuggestions();

    addMessage(message, "user");

    userInput.value = "";

    // Assessment answer
    if (assessmentActive) {

        const current = assessmentQuestions[assessmentStep];

        if (current) {
            studentProfile[current.key] = message;
            assessmentStep++;
        }

        askNextAssessmentQuestion();
        return;
    }

    // Detect profile information
    detectProfile(message);

    const profileFields = Object.values(studentProfile)
        .filter(value => value.trim() !== "");

    let requestMessage = message;

    if (profileFields.length >= 2) {

        requestMessage = `
The student has shared the following profile:

${getProfileSummary()}

Latest message from the student:

${message}

Use the profile when answering.

Do not ask for information already provided.

If clarification is necessary, ask only one relevant question.

IMPORTANT:
Answer the student's actual question.
Do not generate a complete career report unless requested.
`;
    }

    await requestAI(requestMessage);
}


// ============================================
// FORM SUBMISSION
// ============================================

if (chatForm) {

    chatForm.addEventListener("submit", function(event) {

        event.preventDefault();
        sendMessage();
    });

} else {

    sendButton.addEventListener("click", sendMessage);

    userInput.addEventListener("keydown", function(event) {

        if (event.key === "Enter") {
            event.preventDefault();
            sendMessage();
        }
    });
}


// ============================================
// NEW CHAT
// ============================================

if (clearButton) {

    clearButton.addEventListener("click", async function() {

        if (isSending) return;

        clearButton.disabled = true;

        try {

            const response = await fetch("/clear", {
                method: "POST"
            });

            if (!response.ok) {
                throw new Error("Could not clear chat");
            }

            // Clear previous conversation
            chatBox.innerHTML = "";

            // Reset student profile
            studentProfile = createEmptyProfile();

            // Reset assessment
            assessmentActive = false;
            assessmentStep = 0;

            assessmentButton.disabled = false;
            sendButton.disabled = false;

            userInput.value = "";

            // Restore welcome message
            addMessage(
                "Hi! 👋 Welcome to your AI Career Assistant.\n\nI can help you discover suitable career paths, identify skill gaps, prepare for interviews and build learning roadmaps.\n\nHow would you like to get started?",
                "bot"
            );

            // Restore suggested cards
            if (suggestionPanel) {
                chatBox.appendChild(suggestionPanel);
                suggestionPanel.style.display = "block";
            }

        } catch (error) {

            console.error("New Chat Error:", error);

            addMessage(
                "Unable to start a new chat. Please try again.",
                "bot"
            );

        } finally {

            clearButton.disabled = false;
            userInput.focus();
        }
    });
}
