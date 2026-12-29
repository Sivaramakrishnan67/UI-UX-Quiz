// SUPABASE INTEGRATION REQUIRED: paste your project values here (see README.md).
// Use only the publishable / anon key. NEVER put a secret or service_role key here.
const SUPABASE_URL = "https://evzuxxtjcnfudrzzefmc.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_byb3vV8cwgiYVXvr3asZtw_rNYrt3W7";

const QUESTIONS = [
  "A beautiful app is difficult to use. Is it a good UI design? Why?",
  "Can a website have good UI but bad UX?",
  "If users complete a task in fewer clicks, does it always mean better UX?",
  "Why is a red button not always the best choice for a Delete action?",
  "Is adding more features to an app always a good design decision?",
  "If users don't understand an icon, is it a user problem or a designer problem?",
  "Can too much white space make a design look bad?",
  "Should a designer follow user preferences even if they make the design less usable?",
  "If a user makes a mistake while using an app, who is responsible: the user or the designer?",
  "Can a simple black-and-white design provide a better user experience than a colourful design?"
];

const db = SUPABASE_URL && SUPABASE_ANON_KEY && window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false } // teacher is signed out when the page closes
    })
  : null;

const $ = (id) => document.getElementById(id);
let student = null;
let answers = Array(QUESTIONS.length).fill("");
let current = 0;
let unsaved = false;
let submitted = false;
let submissions = [];

function show(viewId) {
  ["startView", "quizView", "doneView", "loginView", "dashView"]
    .forEach((id) => { $(id).hidden = id !== viewId; });
  window.scrollTo(0, 0);
}

function setMsg(id, text, type = "") {
  $(id).textContent = text;
  $(id).className = "msg " + type;
}

function el(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text; // textContent keeps student input from running as HTML
  if (className) node.className = className;
  return node;
}

/* ---------- Student quiz ---------- */
QUESTIONS.forEach((question, i) => {
  const button = el("button", "", "q-card");
  button.type = "button";
  button.append(el("span", "", "q-num"), el("span", question, "q-text"));
  button.addEventListener("click", () => goTo(i));
  $("questionList").append(button);
});

const isDone = (i) => answers[i].trim() !== "";

function updateStatus() {
  const done = answers.filter((_, i) => isDone(i)).length;
  $("counter").textContent = `Question ${current + 1}/${QUESTIONS.length}`;
  $("doneCount").textContent = `${done} of ${QUESTIONS.length} answered`;
  $("progress").value = done;
  [...$("questionList").children].forEach((button, i) => {
    button.classList.toggle("done", isDone(i));
    button.classList.toggle("current", i === current);
    button.setAttribute("aria-current", i === current ? "step" : "false");
    button.setAttribute("aria-label", `Question ${i + 1}${isDone(i) ? ", answered" : ""}: ${QUESTIONS[i]}`);
    button.querySelector(".q-num").textContent = (isDone(i) ? "✓" : "") + (i + 1);
  });
  $("submitBtn").hidden = !(current === QUESTIONS.length - 1 || done === QUESTIONS.length);
}

function goTo(i) {
  current = i;
  $("questionText").textContent = `${i + 1}. ${QUESTIONS[i]}`;
  $("answer").value = answers[i];
  $("prevBtn").disabled = i === 0;
  $("nextBtn").disabled = i === QUESTIONS.length - 1;
  setMsg("quizMsg", "");
  updateStatus();
}

$("startForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = $("studentName").value.trim();
  const batch = $("batch").value.trim();
  if (!name || !batch) return setMsg("startMsg", "Enter both your name and batch.", "error");
  student = { name, batch };
  setMsg("startMsg", "");
  show("quizView");
  goTo(0);
});

$("answer").addEventListener("input", () => {
  answers[current] = $("answer").value;
  unsaved = true;
  updateStatus();
});
$("prevBtn").addEventListener("click", () => goTo(current - 1));
$("nextBtn").addEventListener("click", () => goTo(current + 1));

$("submitBtn").addEventListener("click", async () => {
  const missing = answers.map((_, i) => i).filter((i) => !isDone(i));
  if (missing.length) {
    const list = missing.map((i) => i + 1).join(", ");
    goTo(missing[0]);
    return setMsg("quizMsg", `Answer all questions before submitting. Missing: ${list}.`, "error");
  }
  if (!db) {
    $("downloadBtn").hidden = false;
    return setMsg("quizMsg", "Not submitted: the online database is not connected. Download your answers and give them to your teacher.", "error");
  }

  $("submitBtn").disabled = true;
  $("answer").readOnly = true;
  setMsg("quizMsg", "Submitting...");
  try {
    const { error } = await db.from("submissions").insert({
      student_name: student.name,
      batch: student.batch,
      answers: answers.map((a) => a.trim())
    });
    if (error) throw error;
    unsaved = false;
    submitted = true;
    show("doneView");
  } catch (error) {
    console.error(error);
    $("downloadBtn").hidden = false;
    setMsg("quizMsg", "Submission failed. Check your internet connection and try again. Keep this page open.", "error");
  } finally {
    $("submitBtn").disabled = false;
    $("answer").readOnly = false;
  }
});

function downloadFile(filename, text, type) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

$("downloadBtn").addEventListener("click", () => {
  const body = QUESTIONS.map((q, i) => `${i + 1}. ${q}\n${answers[i]}`).join("\n\n");
  downloadFile("my-answers.txt", `Name: ${student.name}\nBatch: ${student.batch}\n\n${body}`, "text/plain");
});

$("restartBtn").addEventListener("click", () => location.reload());

window.addEventListener("beforeunload", (event) => {
  if (unsaved) event.preventDefault();
});

/* ---------- Teacher login ---------- */
let teacherLoggedIn = false;

$("navBtn").addEventListener("click", async () => {
  if (teacherLoggedIn) {
    await db.auth.signOut();
    teacherLoggedIn = false;
    submissions = [];
    $("results").replaceChildren();
    $("navBtn").textContent = "Teacher login";
    show(submitted ? "doneView" : student ? "quizView" : "startView");
  } else if ($("loginView").hidden) {
    show("loginView");
    $("navBtn").textContent = "Back to quiz";
    if (!db) {
      $("loginBtn").disabled = true;
      setMsg("loginMsg", "Teacher login is unavailable until Supabase is connected (see README.md).", "error");
    }
  } else {
    $("navBtn").textContent = "Teacher login";
    show(submitted ? "doneView" : student ? "quizView" : "startView");
  }
});

$("loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!db) return;
  $("loginBtn").disabled = true;
  setMsg("loginMsg", "Logging in...");
  try {
    const { data, error } = await db.auth.signInWithPassword({
      email: $("email").value.trim(),
      password: $("password").value
    });
    if (error) throw error;

    // Row Level Security lets a user see only their own row in "teachers"
    const check = await db.from("teachers").select("user_id").eq("user_id", data.user.id).maybeSingle();
    if (check.error || !check.data) {
      await db.auth.signOut();
      throw new Error("This account does not have teacher access.");
    }
    teacherLoggedIn = true;
    $("loginForm").reset();
    setMsg("loginMsg", "");
    $("navBtn").textContent = "Log out";
    show("dashView");
    loadSubmissions();
  } catch (error) {
    setMsg("loginMsg", error.message, "error");
  } finally {
    $("loginBtn").disabled = false;
  }
});

/* ---------- Teacher dashboard ---------- */
async function loadSubmissions() {
  setMsg("dashMsg", "Loading...");
  const rows = [];
  const size = 500; // Supabase limits rows per request, so load in pages
  for (let from = 0; ; from += size) {
    const { data, error } = await db.from("submissions").select("*")
      .order("submitted_at", { ascending: false })
      .order("id")
      .range(from, from + size - 1);
    if (error) return setMsg("dashMsg", "Could not load submissions: " + error.message, "error");
    rows.push(...data);
    if (data.length < size) break;
  }
  if (!teacherLoggedIn) return;
  submissions = rows;

  const selected = $("batchFilter").value;
  const batches = [...new Set(rows.map((r) => r.batch))].sort();
  $("batchFilter").replaceChildren(new Option("All batches", ""), ...batches.map((b) => new Option(b, b)));
  $("batchFilter").value = batches.includes(selected) ? selected : "";
  render();
}

function filtered() {
  const term = $("search").value.trim().toLowerCase();
  const batch = $("batchFilter").value;
  return submissions.filter((r) =>
    r.student_name.toLowerCase().includes(term) && (!batch || r.batch === batch));
}

function render() {
  const rows = filtered();
  setMsg("dashMsg", `${rows.length} of ${submissions.length} submissions`);
  $("results").replaceChildren(...rows.map((r) => {
    const item = document.createElement("details");
    const date = new Date(r.submitted_at).toLocaleString();
    item.append(el("summary", `${r.student_name} (Batch ${r.batch}), ${date}`));
    QUESTIONS.forEach((q, i) => {
      item.append(el("h3", `${i + 1}. ${q}`), el("p", r.answers[i] || "", "answer"));
    });
    return item;
  }));
}

function csvCell(value) {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text; // stops spreadsheet formula injection
  return `"${text.replace(/"/g, '""')}"`;
}

$("search").addEventListener("input", render);
$("batchFilter").addEventListener("change", render);
$("refreshBtn").addEventListener("click", loadSubmissions);
$("csvBtn").addEventListener("click", () => {
  const rows = filtered();
  if (!rows.length) return setMsg("dashMsg", "There are no submissions to export.", "error");
  const header = ["Name", "Batch", "Submitted at", ...QUESTIONS.map((q, i) => `Q${i + 1}. ${q}`)];
  const lines = [header, ...rows.map((r) => [r.student_name, r.batch, r.submitted_at, ...r.answers])];
  const csv = lines.map((line) => line.map(csvCell).join(",")).join("\r\n");
  downloadFile("uiux-submissions.csv", "\uFEFF" + csv, "text/csv;charset=utf-8");
});
