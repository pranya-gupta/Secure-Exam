import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import path from "path";

dotenv.config();

const db = new Database("exam.db");

// Initialize database
db.exec(`
  CREATE TABLE IF NOT EXISTS exams (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    questions TEXT -- JSON string of questions and solutions
  );

  CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_id INTEGER,
    student_name TEXT,
    responses TEXT, -- JSON string of student answers
    score INTEGER,
    total INTEGER,
    status TEXT, -- 'submitted' or 'terminated'
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

async function startServer() {
  const app = express();
  app.use(express.json());
  const PORT = 3000;

  // API Routes
  app.post("/api/exams", (req, res) => {
    const { title, questions } = req.body;
    const stmt = db.prepare("INSERT INTO exams (title, questions) VALUES (?, ?)");
    const info = stmt.run(title, JSON.stringify(questions));
    res.json({ id: info.lastInsertRowid });
  });

  app.get("/api/exams/:id", (req, res) => {
    const exam = db.prepare("SELECT * FROM exams WHERE id = ?").get(req.params.id);
    if (!exam) return res.status(404).json({ error: "Exam not found" });
    res.json({
      ...exam,
      questions: JSON.parse(exam.questions as string)
    });
  });

  app.get("/api/exams", (req, res) => {
    const exams = db.prepare("SELECT id, title FROM exams").all();
    res.json(exams);
  });

  app.post("/api/submissions", async (req, res) => {
    const { examId, studentName, responses, score, total, status } = req.body;
    
    const stmt = db.prepare(`
      INSERT INTO submissions (exam_id, student_name, responses, score, total, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(examId, studentName, JSON.stringify(responses), score, total, status);

    // Email reporting
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || "587"),
        secure: false,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      const mailOptions = {
        from: `"SecureExam System" <${process.env.SMTP_USER}>`,
        to: process.env.EXAMINER_EMAIL,
        subject: `Exam Result: ${studentName} - ${status.toUpperCase()}`,
        text: `
          Student Name: ${studentName}
          Status: ${status}
          Score: ${score} / ${total}
          
          Responses:
          ${JSON.stringify(responses, null, 2)}
        `,
        html: `
          <h2>Exam Result Report</h2>
          <p><strong>Student Name:</strong> ${studentName}</p>
          <p><strong>Status:</strong> <span style="color: ${status === 'terminated' ? 'red' : 'green'}">${status.toUpperCase()}</span></p>
          <p><strong>Score:</strong> ${score} / ${total}</p>
          <h3>Responses:</h3>
          <pre>${JSON.stringify(responses, null, 2)}</pre>
        `,
      };

      if (process.env.SMTP_USER && process.env.SMTP_PASS && process.env.EXAMINER_EMAIL) {
        await transporter.sendMail(mailOptions);
        console.log("Email sent successfully");
      } else {
        console.log("SMTP credentials not configured, skipping email.");
      }
    } catch (error) {
      console.error("Error sending email:", error);
    }

    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
