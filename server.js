const express = require("express");
const cors = require("cors");
const fs = require("fs");

const app = express();
app.use(express.json());
app.use(cors());

app.get('/status', (req, res) => {
    res.status(200).json({ message: 'Server is running' });
  });

  app.use(cors({
    origin: '*', // Allows requests from any domain
    methods: 'GET,POST,PUT,DELETE',
    allowedHeaders: 'Content-Type'
  }));
  

const FILE_PATH = "./questions.json";

// Read questions from JSON file
const readQuestions = () => {
    if (!fs.existsSync(FILE_PATH)) {
        fs.writeFileSync(FILE_PATH, JSON.stringify({}));
    }
    try {
        const data = fs.readFileSync(FILE_PATH, "utf-8");
        return data ? JSON.parse(data) : {};
    } catch (error) {
        console.error("Error reading JSON:", error);
        return {};
    }
};

// Write questions to JSON file
const writeQuestions = (data) => {
    fs.writeFileSync(FILE_PATH, JSON.stringify(data, null, 2));
};

// Get all questions
app.get("/get-questions", (req, res) => {
    res.json(readQuestions());
});

// Add a new question
app.post("/add-question", (req, res) => {
    const { question, chapter, marks } = req.body;
    let questions = readQuestions();

    if (!questions[chapter]) {
        questions[chapter] = [];
    }

    const newQuestion = { id: Date.now(), question, marks };
    questions[chapter].push(newQuestion);

    writeQuestions(questions);
    res.json({ message: "Question added successfully!" });
});

// Delete a question
app.delete("/delete-question/:chapter/:id", (req, res) => {
    const { chapter, id } = req.params;
    let questions = readQuestions();

    if (questions[chapter]) {
        questions[chapter] = questions[chapter].filter(q => q.id != id);
        if (questions[chapter].length === 0) {
            delete questions[chapter]; // Remove empty chapters
        }
        writeQuestions(questions);
        res.json({ message: "Question deleted!" });
    } else {
        res.status(404).json({ message: "Chapter not found!" });
    }
});

// Generate question paper with unique, non-repeating questions
app.post("/generate-paper", (req, res) => {
    const { selectedChapters, twoMarkCount, sixteenMarkCount } = req.body;
    let allQuestions = readQuestions();

    let selectedQuestions = {
        twoMark: [],
        sixteenMark: []
    };

    // Get questions from selected chapters
    let questions = Object.keys(allQuestions)
        .filter(chapter => selectedChapters.includes(chapter))
        .flatMap(chapter => allQuestions[chapter]);

    // Shuffle function
    const shuffleArray = (arr) => arr.sort(() => Math.random() - 0.5);

    // Categorize questions
    let twoMarkQuestions = shuffleArray(questions.filter(q => q.marks === 2));
    let fullSixteenMarkQuestions = shuffleArray(questions.filter(q => q.marks === 16));
    
    // Exclude 2-mark questions from eligibleQuestions
    let eligibleQuestions = shuffleArray(questions.filter(q => q.marks > 2 && q.marks < 16));

    // Select 2-mark questions
    selectedQuestions.twoMark = twoMarkQuestions.slice(0, twoMarkCount);
    if (selectedQuestions.twoMark.length === 0) {
        selectedQuestions.twoMark = ["No 2-mark questions available"];
    }

    // Select full 16-mark questions first
    let remainingSixteenMarkSlots = sixteenMarkCount;
    let selectedFullSixteenMark = fullSixteenMarkQuestions.slice(0, remainingSixteenMarkSlots);
    selectedQuestions.sixteenMark.push(...selectedFullSixteenMark.map(q => [q]));
    remainingSixteenMarkSlots -= selectedFullSixteenMark.length;

    // Fill remaining 16-mark slots with combined smaller questions (excluding 2-mark questions)
    while (remainingSixteenMarkSlots > 0 && eligibleQuestions.length > 0) {
        let currentSet = [];
        let totalMarks = 0;

        while (totalMarks < 16 && eligibleQuestions.length > 0) {
            let q = eligibleQuestions.shift();
            if (totalMarks + q.marks <= 16) {
                currentSet.push(q);
                totalMarks += q.marks;
            }
        }

        if (totalMarks === 16) {
            selectedQuestions.sixteenMark.push(currentSet);
            remainingSixteenMarkSlots--;
        } else {
            break; // No more valid combinations possible
        }
    }

    if (selectedQuestions.sixteenMark.length === 0) {
        selectedQuestions.sixteenMark = [["No 16-mark questions available"]];
    }

    res.json(selectedQuestions);
});


// Start server
const PORT = 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
