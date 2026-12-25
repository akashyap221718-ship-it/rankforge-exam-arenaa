const engineeringMaterials = [
  { id: 1, branch: "Computer Science & IT", subject: "Data Structures", title: "Choosing the right structure", materialType: "Notes", summary: "A practical guide to arrays, hash maps, stacks, queues, and when their trade-offs matter.", topics: ["Arrays", "Hashing", "Stacks", "Queues"] },
  { id: 2, branch: "Computer Science & IT", subject: "Operating Systems", title: "Scheduling and deadlocks", materialType: "Notes", summary: "Understand scheduling objectives, deadlock conditions, and common exam reasoning patterns.", topics: ["CPU Scheduling", "Deadlocks", "Memory"] },
  { id: 3, branch: "Electronics & Communication", subject: "Digital Electronics", title: "Boolean logic essentials", materialType: "Formula sheet", summary: "Core identities, gate equivalences, and a compact path from truth tables to circuits.", topics: ["Boolean Algebra", "Logic Gates", "K-Maps"] },
  { id: 4, branch: "Electrical Engineering", subject: "Circuit Theory", title: "Steady-state circuit analysis", materialType: "Worked examples", summary: "Worked examples for nodal analysis, mesh analysis, and source transformations.", topics: ["KCL", "KVL", "Thevenin"] },
  { id: 5, branch: "Mechanical Engineering", subject: "Thermodynamics", title: "First-law checkpoints", materialType: "Notes", summary: "Build intuition for closed systems, control volumes, and energy balance questions.", topics: ["Energy Balance", "Properties", "Cycles"] },
  { id: 6, branch: "Civil Engineering", subject: "Strength of Materials", title: "Stress and strain map", materialType: "Formula sheet", summary: "A focused reference for axial loading, bending, shear, and common sign conventions.", topics: ["Stress", "Strain", "Bending"] },
  { id: 7, branch: "AI & Data Science", subject: "Statistics", title: "Statistics for data work", materialType: "Notes", summary: "Distributions, sampling, confidence, and statistics vocabulary used in interviews.", topics: ["Distributions", "Sampling", "Inference"] },
];

const interviewQuestions = [
  { id: 1, role: "Software Developer", category: "Data Structures & Algorithms", prompt: "How would you find the first non-repeating character in a string, and what are the time and space costs?", difficulty: "Easy", answerGuide: "Describe a frequency map followed by an ordered scan. State why the two passes remain linear." },
  { id: 2, role: "Software Developer", category: "OOP", prompt: "Explain composition versus inheritance using a system you have built or studied.", difficulty: "Medium", answerGuide: "Compare reuse, coupling, substitutability, and how the choice affects testing and future change." },
  { id: 3, role: "Data Analyst", category: "SQL", prompt: "How would you identify customers whose second purchase occurred within 30 days of their first?", difficulty: "Medium", answerGuide: "Use window functions or a grouped first-purchase CTE, then compare the next purchase date." },
  { id: 4, role: "Data Analyst", category: "Statistics", prompt: "What is the difference between correlation and causation, and how would you investigate a surprising correlation?", difficulty: "Medium", answerGuide: "Discuss confounders, selection bias, experiment design, and segmentation." },
  { id: 5, role: "Data Engineer", category: "ETL/ELT", prompt: "What makes a data pipeline idempotent, and why does that matter when a job retries?", difficulty: "Medium", answerGuide: "Explain deterministic keys, checkpoints, upserts, and how retries avoid duplicate records." },
  { id: 6, role: "Data Engineer", category: "Distributed systems", prompt: "How would you reason about late-arriving events in a daily aggregate?", difficulty: "Hard", answerGuide: "Cover event time versus processing time, watermarks, backfills, and correction strategies." },
];

export function listEngineeringMaterials(req, res) {
  const branch = req.query.branch?.trim().toLowerCase();
  res.json(branch ? engineeringMaterials.filter((item) => item.branch.toLowerCase().includes(branch)) : engineeringMaterials);
}

export function listInterviewRoles(_req, res) {
  const grouped = new Map();
  for (const item of interviewQuestions) {
    const current = grouped.get(item.role) || [];
    current.push(item.category);
    grouped.set(item.role, current);
  }
  res.json([...grouped].map(([role, categories]) => ({ role, questionCount: interviewQuestions.filter((item) => item.role === role).length, categories: [...new Set(categories)] })));
}

export function listInterviewQuestions(req, res) {
  const role = req.query.role?.trim().toLowerCase();
  res.json(role ? interviewQuestions.filter((item) => item.role.toLowerCase() === role) : interviewQuestions);
}
