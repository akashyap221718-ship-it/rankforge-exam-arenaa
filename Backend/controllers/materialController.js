const engineeringMaterials = [
  { id: 1, branch: "CSE", subject: "Operating Systems", title: "Virtual Memory, Paging & TLB Hit Ratios", materialType: "Formula & Concept Sheet", summary: "Concise breakdown of multi-level page tables, effective memory access time (EMAT), and page replacement anomalies.", topics: ["Paging", "TLB", "Thrashing"] },
  { id: 2, branch: "CSE", subject: "DBMS", title: "Normalization (1NF–BCNF) & Conflict Serializability", materialType: "Reference Guide", summary: "Step-by-step functional dependency closure tests, lossless-join decomposition, and precedence graph rules.", topics: ["BCNF", "ACID", "2PL"] },
  { id: 3, branch: "ECE", subject: "Control Systems", title: "Bode Plots, Phase Margin & Nyquist Stability", materialType: "Study Notes", summary: "Frequency-domain stability criteria, gain crossover calculations, and lead-lag compensator design summaries.", topics: ["Bode", "Nyquist"] },
  { id: 4, branch: "ME", subject: "Thermodynamics", title: "Rankine & Brayton Cycle Efficiency Relations", materialType: "Formula Sheet", summary: "Entropy generation, isentropic work ratios, and reheat/regeneration cycle comparisons for GATE ME.", topics: ["Entropy", "Cycles"] },
];

const interviewQuestions = [
  { id: 1, role: "Backend Engineer", category: "System Design & Storage", prompt: "How do database read replicas and write-ahead logs (WAL) balance replication lag against read-after-write consistency?", difficulty: "Medium", answerGuide: "Explain asynchronous vs. synchronous WAL streaming, pin user-owned reads to the primary right after a write (session token / LSN watermark), and discuss monotonic reads for analytics traffic." },
  { id: 2, role: "Backend Engineer", category: "Concurrency & APIs", prompt: "Design an idempotent retry mechanism for a high-throughput webhook processor without double-charging or duplicate state transitions.", difficulty: "Hard", answerGuide: "Cover client-supplied idempotency keys stored in an atomic unique-constraint table, state-machine guards, and exponential backoff with jitter." },
  { id: 3, role: "Frontend Engineer", category: "Web Performance", prompt: "How would you diagnose and improve a React page with slow interaction-to-next-paint (INP)?", difficulty: "Medium", answerGuide: "Use browser performance traces to identify long tasks, reduce render work, split expensive tasks, and measure the result against real-user data." },
  { id: 4, role: "Data Engineer", category: "Distributed Systems", prompt: "How would you design a replayable event pipeline that can recover from late or duplicated events?", difficulty: "Hard", answerGuide: "Discuss durable offsets, idempotent writes, event-time watermarks, replay windows, and correction of downstream aggregates." },
  { id: 5, role: "Embedded Systems", category: "Real-Time Systems", prompt: "How would you determine whether a periodic control task can meet its deadline under worst-case load?", difficulty: "Medium", answerGuide: "Estimate worst-case execution time, account for blocking and interrupt costs, then analyze schedulability against the task period and deadline." },
];

const roleQuestionCounts = { "Backend Engineer": 18, "Frontend Engineer": 14, "Data Engineer": 11, "Embedded Systems": 9 };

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
  res.json([...grouped].map(([role, categories]) => ({ role, questionCount: roleQuestionCounts[role] || interviewQuestions.filter((item) => item.role === role).length, categories: [...new Set(categories)] })));
}

export function listInterviewQuestions(req, res) {
  const role = req.query.role?.trim().toLowerCase();
  res.json(role ? interviewQuestions.filter((item) => item.role.toLowerCase() === role) : interviewQuestions);
}
