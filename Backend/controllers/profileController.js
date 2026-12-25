import { LearnerProfile } from "../models/LearnerProfile.js";

function googleValues(req) {
  const user = req.authUser || {};
  return {
    fullName: typeof user.name === "string" ? user.name : "",
    username: typeof user.email === "string" ? user.email.split("@")[0] : "",
    email: typeof user.email === "string" ? user.email : "",
    avatarUrl: typeof user.picture === "string" ? user.picture : null,
  };
}

const completionFields = [
  "fullName", "username", "phoneNumber", "college", "course", "branch", "year", "graduationYear",
  "skills", "programmingLanguages", "interests", "careerGoal", "preferredJobRole", "learningGoals", "skillLevel", "targetCompanies",
];

function serialize(profile) {
  const value = profile.toObject();
  const complete = completionFields.filter((field) => Array.isArray(value[field]) ? value[field].length > 0 : Boolean(value[field])).length;
  return { ...value, profileCompletion: Math.round((complete / completionFields.length) * 100) };
}

export async function getProfile(req, res) {
  const defaults = googleValues(req);
  const profile = await LearnerProfile.findOneAndUpdate(
    { userId: req.userId },
    { $setOnInsert: { userId: req.userId, ...defaults } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  res.json(serialize(profile));
}

export async function updateProfile(req, res) {
  await LearnerProfile.updateOne(
    { userId: req.userId },
    { $setOnInsert: { userId: req.userId, ...googleValues(req) } },
    { upsert: true, setDefaultsOnInsert: true },
  );
  const profile = await LearnerProfile.findOneAndUpdate(
    { userId: req.userId },
    { $set: req.validated },
    { new: true, runValidators: true },
  );
  res.json(serialize(profile));
}
