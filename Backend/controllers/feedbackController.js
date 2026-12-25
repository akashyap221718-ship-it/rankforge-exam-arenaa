import { Feedback } from "../models/Feedback.js";

export async function createFeedback(req, res) {
  const feedback = await Feedback.create({ ...req.validated, userId: req.userId, status: "New" });
  res.status(201).json({
    id: feedback.id,
    category: feedback.category,
    subject: feedback.subject,
    description: feedback.description,
    status: feedback.status,
    createdAt: feedback.createdAt,
  });
}
