(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const screens = Object.fromEntries(all(".screen").map((screen) => [screen.id, screen]));
  const headings = { intro: "#intro-title", select: "#select-title", play: "#play-title", result: "#result-title", consult: "#consult-title" };
  const courses = {
    elementary: { name: "초등 수학", short: "초등", grades: 6, color: "#FFCA00" },
    middle: { name: "중등 수학", short: "중등", grades: 3, color: "#02EDEE" },
    high: { name: "고등 수학", short: "고등", grades: 3, color: "#CDAAFE" },
  };
  const setup = $("#setup-form");
  const gradeGroup = $("#grade-group");
  const grades = $("#grades");
  const coursePill = $("#active-course");
  const board = $("#board");
  const tiles = all(".tile");
  const catcher = $("#catcher");
  const feedback = $("#game-feedback");
  const feedbackCharacter = $("#feedback-character");
  const timeReadout = $("#time-readout");
  const timeFill = $("#time-fill");
  const timeMeter = $("#time-meter");
  const scoreReadout = $("#score-readout");
  const config = window.QSTUDY_CONFIG ?? {};
  const duration = 30000;
  const pointsPerAnswer = 100;
  const browserStatsKey = "qstudy.campaign.v1";
  const lanes = [1 / 6, 1 / 2, 5 / 6];
  let currentScreen = "intro";
  let selectedCourse;
  let selectedGrade;
  let game;
  let frame;
  let pointer;
  let resultVersion = 0;
  let sharePending = false;

  function showScreen(name) {
    if (!screens[name]) return;
    currentScreen = name;
    for (const [key, screen] of Object.entries(screens)) screen.hidden = key !== name;
    const showCourse = Boolean(selectedCourse && ["play", "result", "consult"].includes(name));
    coursePill.hidden = !showCourse;
    if (showCourse) coursePill.textContent = courses[selectedCourse].short + " · " + selectedGrade + "학년";
    window.scrollTo(0, 0);
    $(headings[name]).focus({ preventScroll: true });
  }

  function updateGrades(course) {
    selectedCourse = course;
    selectedGrade = undefined;
    grades.replaceChildren();
    for (let grade = 1; grade <= courses[course].grades; grade += 1) {
      const label = document.createElement("label");
      const input = document.createElement("input");
      const text = document.createElement("span");
      label.className = "grade-option";
      input.type = "radio";
      input.name = "grade";
      input.value = String(grade);
      input.required = true;
      text.textContent = grade + "학년";
      label.append(input, text);
      grades.append(label);
    }
    gradeGroup.hidden = false;
    $("#start-game").disabled = true;
  }

  setup.addEventListener("change", (event) => {
    const field = event.target;
    if (field.name === "course" && courses[field.value]) updateGrades(field.value);
    if (field.name === "grade") {
      selectedGrade = Number(field.value);
      $("#start-game").disabled = false;
    }
  });

  setup.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!selectedCourse || !selectedGrade || currentScreen !== "select") return;
    startGame();
  });

  all("[data-go]").forEach((button) => button.addEventListener("click", () => {
    const destination = button.dataset.go;
    if ((destination === "result" || destination === "consult") && !game?.finished) return;
    showScreen(destination);
  }));

  function integer(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  function shuffle(items) {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index -= 1) {
      const swap = integer(0, index);
      [result[index], result[swap]] = [result[swap], result[index]];
    }
    return result;
  }

  function makeQuestion(course, grade) {
    if (course === "elementary") {
      const max = grade === 1 ? 9 : grade === 2 ? 24 : grade * 9;
      let a = integer(2, max);
      let b = integer(2, max);
      const types = grade <= 2 ? ["+", "−"] : grade === 3 ? ["+", "−", "×"] : ["+", "−", "×", "÷"];
      const operation = types[integer(0, types.length - 1)];
      let answer = a + b;
      if (operation === "−") {
        if (a < b) [a, b] = [b, a];
        answer = a - b;
      } else if (operation === "×") {
        a = integer(2, grade === 3 ? 9 : 15);
        b = integer(2, 9);
        answer = a * b;
      } else if (operation === "÷") {
        b = integer(2, 9);
        answer = integer(2, grade + 5);
        a = answer * b;
      }
      return { instruction: "계산한 값을 잡으세요", formula: a + " " + operation + " " + b + " = ?", answer };
    }

    if (course === "middle") {
      const x = integer(grade === 1 ? 1 : -5, grade * 5);
      const a = integer(2, grade + 3);
      const b = integer(2, grade + 8);
      const sign = grade > 1 && integer(0, 1) ? -1 : 1;
      return {
        instruction: "x의 값을 잡으세요",
        formula: a + "x " + (sign === 1 ? "+ " : "− ") + b + " = " + (a * x + sign * b),
        answer: x,
      };
    }

    if (grade === 1) {
      const x = integer(-3, 5);
      const a = integer(1, 4);
      const b = integer(1, 6);
      return { instruction: "f(" + x + ")의 값을 잡으세요", formula: "f(x) = x² − " + a + "x + " + b, answer: x * x - a * x + b };
    }
    if (grade === 2) {
      const x = integer(-2, 4);
      const a = integer(2, 5);
      const b = integer(1, 5);
      return { instruction: "f′(" + x + ")의 값을 잡으세요", formula: "f(x) = " + a + "x² + " + b + "x", answer: 2 * a * x + b };
    }
    const a = integer(2, 6);
    const d = integer(2, 6);
    const term = integer(4, 9);
    return { instruction: "a" + term + "의 값을 잡으세요", formula: "a₁ = " + a + ", 공차 = " + d, answer: a + (term - 1) * d };
  }

  function chooseOptions(answer, course) {
    const distractors = new Set([answer]);
    const offsets = shuffle([-3, -2, -1, 1, 2, 3, 4, 5]);
    for (const offset of offsets) {
      const candidate = answer + offset;
      if (course !== "elementary" || candidate >= 0) distractors.add(candidate);
      if (distractors.size === 3) break;
    }
    return shuffle([...distractors]);
  }

  const trackingUrl = (() => {
    try {
      const url = new URL(config.trackingUrl);
      return url.protocol === "https:" && url.hostname === "script.google.com" ? url.href : "";
    } catch {
      return "";
    }
  })();
  const visitorKey = "qstudy.visitor.v1";
  const device = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent) ? "모바일" : "PC";

  function randomId(prefix) {
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    return prefix + "_" + [...bytes].map((byte) => (byte % 36).toString(36)).join("");
  }

  const visitorId = (() => {
    try {
      const saved = localStorage.getItem(visitorKey);
      if (/^v_[a-z0-9]{6,24}$/.test(saved || "")) return saved;
      const fresh = randomId("v");
      localStorage.setItem(visitorKey, fresh);
      return fresh;
    } catch {
      return randomId("v");
    }
  })();

  // Sends one game event to the Google Sheet. Failures never affect the game.
  function report(event, extra = {}) {
    if (!trackingUrl || !game?.playId) return;
    const body = JSON.stringify({ event, visitorId, playId: game.playId, ...extra });
    fetch(trackingUrl, { method: "POST", mode: "no-cors", keepalive: true, headers: { "Content-Type": "text/plain;charset=utf-8" }, body }).catch(() => {});
  }

  function track(event) {
    try {
      const saved = JSON.parse(localStorage.getItem(browserStatsKey) || "{}");
      const stats = saved && typeof saved === "object" ? saved : {};
      const key = selectedCourse + "." + event;
      stats[key] = (Number(stats[key]) || 0) + 1;
      localStorage.setItem(browserStatsKey, JSON.stringify(stats));
    } catch {
      // The game still works when browser storage is unavailable.
    }
  }

  function setFeedback(message, tone = "") {
    if (feedback.textContent !== message) feedback.textContent = message;
    feedback.className = tone;
    const avatar = tone === "correct-text" ? "char-correct" : tone === "incorrect-text" ? "char-miss" : "char-plus";
    feedbackCharacter.className = "character " + avatar;
  }

  function renderTime(remaining) {
    const seconds = Math.ceil(remaining / 1000);
    const display = "00:" + String(seconds).padStart(2, "0");
    if (timeReadout.textContent !== display) timeReadout.textContent = display;
    timeMeter.classList.toggle("urgent", remaining <= 5000);
    timeFill.style.transform = "scaleX(" + remaining / duration + ")";
  }

  function startGame() {
    if (game && !game.finished) return;
    resultVersion += 1;
    sharePending = false;
    $("#share").disabled = false;
    $("#share-panel").hidden = true;
    $("#share-status").textContent = "";
    pointer = undefined;
    const now = performance.now();
    game = { score: 0, correct: 0, position: 0.5, endsAt: now + duration, finished: false, round: null, playId: randomId("p"), consultReported: false, shareReported: false };
    document.documentElement.style.setProperty("--course", courses[selectedCourse].color);
    $("#catcher-label").textContent = courses[selectedCourse].name;
    scoreReadout.textContent = "0";
    renderTime(duration);
    showScreen("play");
    placeCatcher(0.5);
    startRound(now);
    track("start");
    report("start", { course: selectedCourse, grade: selectedGrade, device });
    frame = requestAnimationFrame(tick);
  }

  function startRound(now) {
    const question = makeQuestion(selectedCourse, selectedGrade);
    const choices = chooseOptions(question.answer, selectedCourse);
    const offsets = shuffle([0, -36, -72]);
    $("#question-instruction").textContent = question.instruction;
    $("#question-equation").textContent = question.formula;
    setFeedback("막대를 움직이거나 숫자를 눌러 잡으세요.");
    game.round = { start: now, answer: question.answer, choices, offsets, crossed: new Set(), closed: false };
    tiles.forEach((tile, lane) => {
      tile.hidden = false;
      tile.className = "tile";
      tile.textContent = choices[lane];
      tile.dataset.number = String(choices[lane]).replace("-", "−");
      tile.classList.toggle("long-number", tile.dataset.number.length >= 3);
      tile.setAttribute("aria-label", "숫자 " + choices[lane] + " 잡기");
      tile.style.left = lanes[lane] * 100 + "%";
      tile.style.transform = "translate(-50%, " + offsets[lane] + "px)";
    });
  }

  function placeCatcher(ratio) {
    if (!game || game.finished) return;
    const half = (catcher.offsetWidth || 96) / Math.max(1, board.clientWidth) / 2;
    game.position = Math.max(half, Math.min(1 - half, ratio));
    catcher.style.left = game.position * 100 + "%";
  }

  function moveLane(change) {
    if (!game || game.finished) return;
    const nearest = lanes.reduce((best, lane, index) =>
      Math.abs(lane - game.position) < Math.abs(lanes[best] - game.position) ? index : best, 0);
    placeCatcher(lanes[Math.max(0, Math.min(2, nearest + change))]);
  }

  function gradeAnswer(lane, now, tapped = false) {
    const round = game?.round;
    if (!round || game.finished || round.closed) return;
    if (now >= game.endsAt) return finishGame();
    round.closed = true;
    round.nextAt = now + 550;
    if (lane === null) {
      setFeedback("놓쳤어요! 다음 문제로 넘어갑니다.");
      return;
    }

    if (tapped) placeCatcher(lanes[lane]);
    const correct = round.choices[lane] === round.answer;
    tiles[lane].classList.add(correct ? "correct" : "incorrect");
    if (correct) {
      game.correct += 1;
      game.score += pointsPerAnswer;
      scoreReadout.textContent = game.score;
      setFeedback("정답! +100점", "correct-text");
    } else {
      setFeedback("오답이에요. 정답은 " + round.answer + "입니다.", "incorrect-text");
    }
  }

  function tick(now) {
    if (!game || game.finished) return;
    const remaining = Math.max(0, game.endsAt - now);
    renderTime(remaining);
    if (remaining === 0) return finishGame();

    const round = game.round;
    if (round.closed) {
      if (now >= round.nextAt) startRound(now);
    } else {
      const travel = Math.max(0, now - round.start) * 0.102;
      const threshold = catcher.offsetTop;
      const overlap = (catcher.offsetWidth + tiles[0].offsetWidth) / (board.clientWidth * 2);
      for (let lane = 0; lane < 3; lane += 1) {
        const tile = tiles[lane];
        const y = travel + round.offsets[lane];
        tile.style.transform = "translate(-50%, " + Math.round(y) + "px)";
        if (!round.crossed.has(lane) && y + tile.offsetHeight >= threshold) {
          round.crossed.add(lane);
          if (Math.abs(lanes[lane] - game.position) < overlap) {
            gradeAnswer(lane, now);
            break;
          }
        }
      }
      if (!round.closed && travel + Math.min(...round.offsets) > board.clientHeight) gradeAnswer(null, now);
    }
    if (!game.finished) frame = requestAnimationFrame(tick);
  }

  function finishGame() {
    if (!game || game.finished) return;
    game.finished = true;
    pointer = undefined;
    cancelAnimationFrame(frame);
    for (const tile of tiles) tile.hidden = true;
    $("#result-course").textContent = courses[selectedCourse].name + " · " + selectedGrade + "학년";
    $("#result-score").textContent = game.score;
    $("#result-correct").textContent = game.correct + "문제 정답";
    $("#result-consult-title").textContent = courses[selectedCourse].name + " 상담";
    $("#consult-title").textContent = courses[selectedCourse].name + " 상담 안내";
    track("finish");
    report("finish", { score: game.score, correct: game.correct });
    showScreen("result");
  }

  function pointerRatio(event) {
    const rect = board.getBoundingClientRect();
    return (event.clientX - rect.left) / rect.width;
  }

  board.addEventListener("pointerdown", (event) => {
    if (currentScreen !== "play" || event.target.closest(".tile") || event.button !== 0 || pointer !== undefined) return;
    pointer = event.pointerId;
    board.setPointerCapture(pointer);
    placeCatcher(pointerRatio(event));
  });
  board.addEventListener("pointermove", (event) => {
    if (event.pointerId === pointer) placeCatcher(pointerRatio(event));
  });
  for (const ending of ["pointerup", "pointercancel", "lostpointercapture"]) {
    board.addEventListener(ending, (event) => {
      if (event.pointerId === pointer) pointer = undefined;
    });
  }

  tiles.forEach((tile, lane) => tile.addEventListener("click", () => {
    if (currentScreen === "play" && !game?.round?.crossed.has(lane)) gradeAnswer(lane, performance.now(), true);
  }));
  all("[data-move]").forEach((button) => button.addEventListener("click", () => moveLane(Number(button.dataset.move))));
  document.addEventListener("keydown", (event) => {
    if (currentScreen !== "play" || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      moveLane(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  $("#leave-game").addEventListener("click", finishGame);
  $("#replay").addEventListener("click", startGame);

  function httpsUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" ? url.href : "";
    } catch {
      return "";
    }
  }

  const consultationUrl = httpsUrl(config.consultationUrl);
  if (consultationUrl) {
    const link = $("#consult-link");
    link.href = consultationUrl;
    link.hidden = false;
    $("#consult-pending").hidden = true;
    link.addEventListener("click", () => track("consultationClick"));
  }
  $('[data-go="consult"]').addEventListener("click", () => {
    track("consultationView");
    if (game && !game.consultReported) {
      game.consultReported = true;
      report("consultView");
    }
  });

  function reportShare() {
    if (game && !game.shareReported) {
      game.shareReported = true;
      report("share");
    }
  }

  function shareUrl() {
    const configured = httpsUrl(config.publicGameUrl);
    if (configured) return configured;
    const here = new URL(location.href);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(here.hostname);
    if (here.protocol !== "https:" || local) return "";
    here.search = "";
    here.hash = "";
    return here.href;
  }

  $("#share").addEventListener("click", async () => {
    if (sharePending || currentScreen !== "result") return;
    sharePending = true;
    const version = resultVersion;
    const button = $("#share");
    button.disabled = true;
    const url = shareUrl();
    const message = "나 Q스터디 숫자 잡기에서 " + game.score + "점! 너는 30초 안에 몇 개 잡을 수 있어?";
    const copy = url ? message + "\n" + url : message;
    try {
      if (url && navigator.share) {
        try {
          await navigator.share({ title: "Q스터디 숫자 잡기", text: message, url });
          reportShare();
          return;
        } catch (error) {
          if (error.name === "AbortError") return;
        }
      }
      if (version !== resultVersion || currentScreen !== "result") return;
      const field = $("#share-text");
      field.value = copy;
      $("#share-panel").hidden = false;
      reportShare();
      try {
        await navigator.clipboard.writeText(copy);
        if (version === resultVersion && currentScreen === "result") $("#share-status").textContent = "공유 문구를 복사했습니다.";
      } catch {
        if (version !== resultVersion || currentScreen !== "result") return;
        $("#share-status").textContent = "아래 문구를 선택해 복사할 수 있어요.";
        field.focus();
        field.select();
      }
    } finally {
      if (version === resultVersion) {
        sharePending = false;
        button.disabled = false;
      }
    }
  });

  // Restore browser-restored form fields without silently starting a game.
  const restoredCourse = setup.querySelector('input[name="course"]:checked');
  if (restoredCourse && courses[restoredCourse.value]) updateGrades(restoredCourse.value);
})();
