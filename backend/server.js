const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json());

// Student Schema
const studentSchema = new mongoose.Schema({
    name: { type: String, required: true },
    department: String,
    year: String,
    teachSkills: [String],
    learnSkills: [String]
});

const Student = mongoose.model("Student", studentSchema);

// Request Schema
const requestSchema = new mongoose.Schema({
    sender: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
        required: true
    },
    receiver: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
        required: true
    },
    status: {
        type: String,
        enum: ["Pending", "Accepted", "Rejected"],
        default: "Pending"
    },
    date: {
        type: Date,
        default: Date.now
    },
    sessionTime: Date,
    sessionStatus: {
        type: String,
        enum: ["Not Scheduled", "Scheduled", "Completed"],
        default: "Not Scheduled"
    }
});

const Request = mongoose.model("Request", requestSchema);

// Chat Message Schema
const messageSchema = new mongoose.Schema({
    requestId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Request",
        required: true
    },
    sender: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
        required: true
    },
    text: {
        type: String,
        required: true,
        maxlength: 2000
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

const Message = mongoose.model("Message", messageSchema);

// Home
app.get("/", (req, res) => {
    res.send("SkillSwap Backend is Running");
});

// Register Student
app.post("/api/students", async (req, res) => {
    try {
        const student = await Student.create(req.body);
        res.status(201).json(student);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Get Students
app.get("/api/students", async (req, res) => {
    try {
        res.json(await Student.find());
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Send Request
app.post("/api/requests", async (req, res) => {
    try {
        const { sender, receiver } = req.body;

        if (sender === receiver) {
            return res.status(400).json({
                error: "Cannot send request to yourself"
            });
        }

        const existing = await Request.findOne({
            $or: [
                { sender, receiver },
                { sender: receiver, receiver: sender }
            ],
            status: { $in: ["Pending", "Accepted"] }
        });

        if (existing) {
            return res.status(400).json({
                error: "Request already exists"
            });
        }

        const request = await Request.create({
            sender,
            receiver
        });

        res.status(201).json(request);

    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Get Requests
app.get("/api/requests", async (req, res) => {
    try {
        const requests = await Request.find()
            .populate("sender")
            .populate("receiver")
            .sort({ date: -1 });

        res.json(requests);

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Accept or Reject Request
app.patch("/api/requests/:id", async (req, res) => {
    try {
        const { status } = req.body;

        if (!["Accepted", "Rejected"].includes(status)) {
            return res.status(400).json({
                error: "Invalid status"
            });
        }

        const request = await Request.findOneAndUpdate(
            {
                _id: req.params.id,
                status: "Pending"
            },
            { status },
            { new: true }
        );

        if (!request) {
            return res.status(404).json({
                error: "Pending request not found"
            });
        }

        res.json(request);

    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Check Accepted Exchange
async function checkExchange(id, studentId) {
    const request = await Request.findById(id);

    if (!request || request.status !== "Accepted") {
        return null;
    }

    const isMember =
        request.sender.toString() === studentId ||
        request.receiver.toString() === studentId;

    return isMember ? request : null;
}

// Get Chat Messages
app.get("/api/chat/:id", async (req, res) => {
    try {
        const request = await checkExchange(
            req.params.id,
            req.query.studentId
        );

        if (!request) {
            return res.status(403).json({
                error: "Chat not available"
            });
        }

        const messages = await Message.find({
            requestId: req.params.id
        })
        .populate("sender", "name")
        .sort({ createdAt: 1 });

        res.json(messages);

    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Send Chat Message
app.post("/api/chat/:id", async (req, res) => {
    try {
        const { sender, text } = req.body;

        const request = await checkExchange(
            req.params.id,
            sender
        );

        if (!request) {
            return res.status(403).json({
                error: "Chat not available"
            });
        }

        if (typeof text !== "string" || !text.trim()) {
            return res.status(400).json({
                error: "Message cannot be empty"
            });
        }

        const message = await Message.create({
            requestId: req.params.id,
            sender,
            text: text.trim()
        });

        res.status(201).json(message);

    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Schedule Study Session
app.patch("/api/session/:id", async (req, res) => {
    try {
        const { studentId, sessionTime } = req.body;

        const request = await checkExchange(
            req.params.id,
            studentId
        );

        if (!request) {
            return res.status(403).json({
                error: "Exchange not accepted"
            });
        }

        const time = new Date(sessionTime);

        if (isNaN(time.getTime()) || time <= new Date()) {
            return res.status(400).json({
                error: "Select a future date and time"
            });
        }

        request.sessionTime = time;
        request.sessionStatus = "Scheduled";

        await request.save();

        res.json(request);

    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Complete Study Session
app.patch("/api/session/:id/complete", async (req, res) => {
    try {
        const request = await checkExchange(
            req.params.id,
            req.body.studentId
        );

        if (!request || request.sessionStatus !== "Scheduled") {
            return res.status(400).json({
                error: "No scheduled session found"
            });
        }

        request.sessionStatus = "Completed";
        await request.save();

        res.json(request);

    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Connect MongoDB
mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log("MongoDB Connected Successfully");

        app.listen(5000, () => {
            console.log("Server running on port 5000");
        });
    })
    .catch(error => {
        console.log("MongoDB Error:", error.message);
    });