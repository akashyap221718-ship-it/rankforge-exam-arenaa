import assert from "node:assert/strict";
import test from "node:test";
import {
  listEngineeringMaterials,
  listInterviewQuestions,
  listInterviewRoles,
  type EngineeringMaterial,
  type InterviewQuestion,
} from "./platform.service.ts";

const mockMaterials: EngineeringMaterial[] = [
  {
    id: 11,
    branch: "Computer Science & IT",
    subject: "Databases",
    title: "Mock database notes",
    materialType: "Notes",
    summary: "Test fixture",
    topics: ["SQL"],
  },
  {
    id: 12,
    branch: "Mechanical Engineering",
    subject: "Mechanics",
    title: "Mock mechanics notes",
    materialType: "Notes",
    summary: "Test fixture",
    topics: ["Forces"],
  },
];

const mockQuestions: InterviewQuestion[] = [
  {
    id: 21,
    role: "Mock Engineer",
    category: "Testing",
    prompt: "How do you test a service?",
    difficulty: "Easy",
    answerGuide: "Use deterministic inputs and assertions.",
  },
  {
    id: 22,
    role: "Mock Engineer",
    category: "Testing",
    prompt: "How do you test an API?",
    difficulty: "Medium",
    answerGuide: "Exercise success and failure responses.",
  },
  {
    id: 23,
    role: "Mock Analyst",
    category: "SQL",
    prompt: "How do you query a table?",
    difficulty: "Easy",
    answerGuide: "Select and filter the needed rows.",
  },
];

test("filters engineering materials by a case-insensitive partial branch", () => {
  assert.deepEqual(listEngineeringMaterials("computer science", mockMaterials), [mockMaterials[0]]);
});

test("returns all engineering materials when no branch filter is supplied", () => {
  assert.deepEqual(listEngineeringMaterials(undefined, mockMaterials), mockMaterials);
});

test("filters interview questions by exact role without case sensitivity", () => {
  assert.deepEqual(listInterviewQuestions("mock engineer", mockQuestions), mockQuestions.slice(0, 2));
});

test("groups interview roles and deduplicates categories", () => {
  assert.deepEqual(listInterviewRoles(mockQuestions), [
    { role: "Mock Engineer", questionCount: 2, categories: ["Testing"] },
    { role: "Mock Analyst", questionCount: 1, categories: ["SQL"] },
  ]);
});