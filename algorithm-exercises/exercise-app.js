function buildTrace(exercise, choiceIndex) {
  const choice = exercise.options[choiceIndex]?.run;
  const frames = [{ line: null, next: 0, state: {}, changed: [], message: '「次へ」で1ステップずつ実行します。' }];
  const seen = new Set();
  for (let count = 0; count < 100; count += 1) {
    const previous = frames.at(-1);
    const line = previous.next;
    if (line === null) break;
    const command = exercise.lines[line];
    if (command.text.includes(BLANK) && !choice) {
      return { frames, status: '選択待ち', message: '空欄に着きました。解答欄で式を選ぶと、採点前でも続きを試せます。' };
    }
    const state = Object.fromEntries(Object.entries(previous.state).map(([name, value]) => [name, Array.isArray(value) ? [...value] : value]));
    const signature = JSON.stringify([line, state]);
    if (seen.has(signature)) {
      return { frames, status: '停止', message: '同じ行と値が再び現れました。このままでは処理が終わらないので、選んだ式を見直しましょう。' };
    }
    seen.add(signature);
    let result;
    try {
      result = command.run(state, choice, line);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      frames.push({ ...previous, line, next: null, changed: [], message: error.message });
      return { frames, status: '停止' };
    }
    const changed = exercise.variables.filter(name => JSON.stringify(state[name]) !== JSON.stringify(previous.state[name]));
    frames.push({ ...result, line, state, changed });
  }
  return frames.at(-1).next === null
    ? { frames, status: '完了' }
    : { frames, status: '停止', message: '100ステップで停止しました。条件や変数の更新を見直しましょう。' };
}

const numberLabel = index => String(index + 1).padStart(2, '0');
const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const displayCode = value => escapeHtml(value).replace(BLANK, `<mark>${BLANK}</mark>`);

function wrapDiagramLabel(text) {
  const rows = [];
  let row = '';
  let width = 0;
  for (const character of text) {
    const size = /[^\x00-\x7F]/.test(character) ? 2 : 1;
    if (width + size > 31) {
      rows.push(row.trim());
      row = '';
      width = 0;
    }
    row += character;
    width += size;
  }
  rows.push(row.trim());
  return rows;
}

function renderDiagram(exercise) {
  const yAt = index => 104 * index + 118;
  const height = yAt(exercise.lines.length - 1) + 49;
  const edges = ['<path d="M 330 57 V 80"/>'];
  const nodes = ['<rect x="269" y="17" width="122" height="40" rx="20"/><text x="330" y="37">開始</text>'];
  const transcript = [];
  exercise.lines.forEach((command, index) => {
    const y = yAt(index);
    const isDecision = command.type === 'decision';
    const shape = isDecision
      ? `<polygon points="330,${y - 38} 516,${y} 330,${y + 38} 144,${y}"/>`
      : `<rect x="144" y="${y - 37}" width="372" height="74" rx="${command.type === 'end' ? 30 : 8}"/>`;
    const rows = wrapDiagramLabel(command.text);
    const label = rows.map((row, line) => `<text x="330" y="${y + (line - (rows.length - 1) / 2) * 21}">${escapeHtml(row)}</text>`).join('');
    nodes.push(`<g class="flow-node${isDecision ? ' decision' : ''}${command.text.includes(BLANK) ? ' blank-node' : ''}" data-line="${index}">${shape}${label}<text class="node-number" x="121" y="${y - 17}">${numberLabel(index)}</text></g>`);
    if (isDecision) {
      const lane = 556 + (index % 3) * 53;
      const targetY = yAt(command.no);
      edges.push(`<path d="M 330 ${y + 38} V ${yAt(command.yes) - 38}"/><text x="354" y="${y + 52}">真</text>`);
      edges.push(`<path d="M 516 ${y} H ${lane} V ${targetY} H 516"/><text x="${lane + 20}" y="${y + 20}">偽</text>`);
      transcript.push(`${numberLabel(index)} ${command.text}。真なら${numberLabel(command.yes)}、偽なら${numberLabel(command.no)}へ。`);
    } else if (command.type === 'jump') {
      const lane = exercise.id === 'coins' && index === 6 ? 35 : 73;
      edges.push(`<path d="M 144 ${y} H ${lane} V ${yAt(command.next)} H 144"/>`);
      transcript.push(`${numberLabel(index)} ${command.text}。${numberLabel(command.next)}へ。`);
    } else {
      if (command.type !== 'end') edges.push(`<path d="M 330 ${y + 37} V ${yAt(index + 1) - 38}"/>`);
      transcript.push(`${numberLabel(index)} ${command.text}`);
    }
  });
  return `<div class="diagram-scroll" tabindex="0" aria-label="フローチャート（スクロールできます）"><svg class="diagram" viewBox="0 0 742 ${height}" role="img" aria-label="${exercise.name}のフローチャート">
    <defs><marker id="tip" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M 0 0 L 8 4 L 0 8 Z"/></marker></defs>
    <g class="edges">${edges.join('')}</g><g class="nodes">${nodes.join('')}</g>
  </svg></div><details class="diagram-text"><summary>フローチャートを文章で読む</summary><ol>${transcript.map(line => `<li>${escapeHtml(line)}</li>`).join('')}</ol></details>`;
}

function startExercises() {
  const element = id => document.getElementById(id);
  const list = element('question-list');
  const title = element('question-title');
  const program = element('program-body');
  const choices = element('choices');
  const score = element('score');
  const feedback = element('feedback');
  const form = element('answer-form');
  const forward = element('forward');
  const back = element('back');
  const reset = element('reset');
  const nextQuestion = element('next-question');
  const letters = ['A', 'B', 'C', 'D'];
  const sessions = exercises.map(exercise => ({ choice: null, solved: false, frame: 0, result: '', trace: buildTrace(exercise, null) }));
  let active = 0;

  function showScore() {
    const solved = sessions.filter(session => session.solved).length;
    score.textContent = `正解 ${solved} / ${exercises.length}`;
    list.querySelectorAll('.question-status').forEach((label, index) => {
      label.textContent = sessions[index].solved ? '正解' : sessions[index].result ? '回答済み' : '';
    });
  }

  function updateTrace(scrollDiagram = false) {
    const exercise = exercises[active];
    const session = sessions[active];
    const { frames, status, message } = session.trace;
    const frame = frames[session.frame];
    const last = session.frame === frames.length - 1;
    const selectedLine = last && status === '選択待ち' ? frame.next : frame.line;
    const position = selectedLine === null ? '' : `${exercise.diagram ? '記号 ' : '行 '}${numberLabel(selectedLine)}。`;
    element('step-count').textContent = session.choice === null ? `ステップ ${session.frame}` : `ステップ ${session.frame} / ${frames.length - 1}`;
    element('trace-state').textContent = last ? status : session.frame === 0 ? '待機中' : '実行中';
    element('trace-message').textContent = `${position}${last && message ? message : frame.message}`;
    element('variables').innerHTML = exercise.variables.map(name => {
      const value = frame.state[name];
      const formatted = Array.isArray(value) ? `[${value.join(', ')}]` : value ?? '未設定';
      return `<tr${frame.changed.includes(name) ? ' class="changed"' : ''}><th scope="row"><code>${name}</code></th><td><code>${escapeHtml(formatted)}</code>${frame.changed.includes(name) ? '<span class="change-tag">更新</span>' : ''}</td></tr>`;
    }).join('');
    program.querySelectorAll('[data-line]').forEach(node => {
      node.classList.toggle('current-line', Number(node.dataset.line) === selectedLine);
    });
    const diagram = program.querySelector('.diagram-scroll');
    const current = diagram?.querySelector('.current-line');
    if (scrollDiagram && diagram && current) {
      const top = current.getBoundingClientRect().top - diagram.getBoundingClientRect().top;
      if (top < 20 || top > diagram.clientHeight - 90) diagram.scrollTop += top - 50;
    }
    back.disabled = session.frame === 0;
    reset.disabled = session.frame === 0;
    forward.disabled = last && status !== '選択待ち';
    forward.textContent = last && status === '選択待ち' ? '式を選ぶ' : '次へ';
  }

  function showQuestion(focus) {
    const matchingIndex = exercises.findIndex(exercise => `#${exercise.id}` === location.hash);
    active = matchingIndex < 0 ? 0 : matchingIndex;
    const exercise = exercises[active];
    const session = sessions[active];
    list.querySelectorAll('a').forEach((link, index) => {
      if (index === active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    title.textContent = `第${active + 1}問　${exercise.title}`;
    element('format').textContent = exercise.diagram ? 'フローチャート' : '疑似言語';
    element('level').textContent = `難易度 ${exercise.level}`;
    element('prompt').textContent = exercise.prompt;
    element('program-label').textContent = exercise.diagram ? '処理の流れ' : 'プログラム';
    element('program-note').textContent = exercise.array ? '配列の添字は 0 から始まります' : '';
    program.innerHTML = exercise.diagram ? renderDiagram(exercise) : `<ol class="code-lines" aria-label="プログラム">${exercise.lines.map((line, index) => `<li data-line="${index}"><span class="line-number" aria-hidden="true">${numberLabel(index)}</span><code>${displayCode(exercise.code?.[index + 1] ?? line.text)}</code></li>`).join('')}</ol>`;
    choices.innerHTML = exercise.options.map((option, index) => `<label><input type="radio" name="choice" value="${index}"${index === session.choice ? ' checked' : ''} required><span class="choice-letter">${letters[index]}</span><code>${escapeHtml(option.label)}</code></label>`).join('');
    feedback.textContent = session.result;
    const next = exercises[active + 1];
    nextQuestion.hidden = !next;
    if (next) nextQuestion.href = `#${next.id}`;
    updateTrace(true);
    if (focus) {
      title.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }

  list.innerHTML = exercises.map((exercise, index) => `<li><a href="#${exercise.id}"><span class="question-number">${numberLabel(index)}</span><span>${exercise.name}</span><small class="question-status"></small></a></li>`).join('');
  forward.addEventListener('click', () => {
    const session = sessions[active];
    if (session.frame === session.trace.frames.length - 1) {
      choices.querySelector('input').focus();
      return;
    }
    session.frame += 1;
    updateTrace(true);
    if (forward.disabled) back.focus({ preventScroll: true });
  });
  back.addEventListener('click', () => {
    sessions[active].frame -= 1;
    updateTrace(true);
    if (back.disabled) forward.focus({ preventScroll: true });
  });
  reset.addEventListener('click', () => {
    sessions[active].frame = 0;
    const diagram = program.querySelector('.diagram-scroll');
    if (diagram) diagram.scrollTop = 0;
    updateTrace();
    forward.focus({ preventScroll: true });
  });
  form.addEventListener('change', event => {
    const session = sessions[active];
    const exercise = exercises[active];
    const blankIndex = exercise.lines.findIndex(line => line.text.includes(BLANK));
    const firstBlank = session.trace.frames.findIndex(frame => frame.next === blankIndex);
    session.frame = firstBlank < 0 ? 0 : Math.min(session.frame, firstBlank);
    session.choice = Number(event.target.value);
    session.trace = buildTrace(exercise, session.choice);
    session.result = '';
    feedback.textContent = '';
    updateTrace(true);
    showScore();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const session = sessions[active];
    if (session.choice === null) return;
    const exercise = exercises[active];
    if (session.choice === exercise.answer) {
      session.solved = true;
      session.result = `正解です。${exercise.explanation}`;
    } else {
      session.result = `もう一度考えてみましょう。${exercise.hint}`;
    }
    feedback.textContent = session.result;
    showScore();
  });
  window.addEventListener('hashchange', () => {
    if (location.hash !== '#question' && location.hash !== '#greedy-guide') showQuestion(true);
  });
  showQuestion(false);
  showScore();
}

if (typeof document !== 'undefined') startExercises();
