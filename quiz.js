// Quiz engine for exam pages
function initQuiz(questions, totalPoints) {
  let score = 0;
  let answered = 0;
  const wrongConcepts = [];

  function updateScore() {
    const scoreEl = document.getElementById('score');
    const totalEl = document.getElementById('total');
    const progressEl = document.getElementById('progressFill');
    const answeredEl = document.getElementById('answered');
    scoreEl.textContent = score.toFixed(1);
    totalEl.textContent = totalPoints;
    answeredEl.textContent = answered + '/' + questions.length;
    progressEl.style.width = (answered / questions.length * 100) + '%';
  }

  questions.forEach((q, idx) => {
    const card = document.getElementById('q' + (idx + 1));
    if (!card) return;
    const options = card.querySelectorAll('.option-btn');
    const explanation = card.querySelector('.explanation');
    const submitBtn = card.querySelector('.submit-two-btn');
    let selected = [];
    let done = false;

    if (q.type === 'two') {
      options.forEach(btn => {
        btn.addEventListener('click', () => {
          if (done) return;
          const val = btn.dataset.val;
          if (selected.includes(val)) {
            selected = selected.filter(v => v !== val);
            btn.classList.remove('selected');
          } else if (selected.length < 2) {
            selected.push(val);
            btn.classList.add('selected');
          }
          if (submitBtn) submitBtn.disabled = selected.length !== 2;
        });
      });
      if (submitBtn) {
        submitBtn.addEventListener('click', () => {
          if (done || selected.length !== 2) return;
          done = true;
          answered++;
          const correct = q.answers.sort().join(',');
          const chosen = selected.sort().join(',');
          const isCorrect = correct === chosen;
          // For select-two: 0.5 points per correct selection
          let pts = 0;
          selected.forEach(s => { if (q.answers.includes(s)) pts += 0.5; });
          // Deduct for wrong selections
          selected.forEach(s => { if (!q.answers.includes(s)) pts -= 0.5; });
          if (pts < 0) pts = 0;
          score += pts;
          options.forEach(btn => {
            btn.classList.add('disabled');
            if (q.answers.includes(btn.dataset.val)) btn.classList.add('correct-answer');
            if (selected.includes(btn.dataset.val) && !q.answers.includes(btn.dataset.val)) btn.classList.add('wrong-answer');
          });
          submitBtn.style.display = 'none';
          explanation.classList.add('show');
          const result = explanation.querySelector('.result');
          if (isCorrect) {
            result.textContent = '✅ Correct! +' + pts.toFixed(1) + ' pts';
            result.classList.add('pass');
            card.classList.add('correct');
          } else {
            result.textContent = '❌ Incorrect. +' + pts.toFixed(1) + ' pts';
            result.classList.add('fail');
            card.classList.add('incorrect');
            wrongConcepts.push({ q: idx + 1, concept: q.concept, link: q.link });
          }
          updateScore();
          updateReview();
        });
      }
    } else {
      options.forEach(btn => {
        btn.addEventListener('click', () => {
          if (done) return;
          done = true;
          answered++;
          const val = btn.dataset.val;
          const isCorrect = val === q.answers[0];
          if (isCorrect) score += (q.points || 1);
          options.forEach(b => {
            b.classList.add('disabled');
            if (b.dataset.val === q.answers[0]) b.classList.add('correct-answer');
          });
          if (!isCorrect) btn.classList.add('wrong-answer');
          explanation.classList.add('show');
          const result = explanation.querySelector('.result');
          if (isCorrect) {
            result.textContent = '✅ Correct! +' + (q.points || 1) + ' pt';
            result.classList.add('pass');
            card.classList.add('correct');
          } else {
            result.textContent = '❌ Incorrect';
            result.classList.add('fail');
            card.classList.add('incorrect');
            wrongConcepts.push({ q: idx + 1, concept: q.concept, link: q.link });
          }
          updateScore();
          updateReview();
        });
      });
    }
  });

  function updateReview() {
    const reviewDiv = document.getElementById('reviewSummary');
    if (!reviewDiv) return;
    if (wrongConcepts.length === 0) {
      reviewDiv.innerHTML = '<h3>📋 Review Summary</h3><p style="color:var(--green)">No wrong answers yet — keep going!</p>';
    } else {
      let html = '<h3>📋 Concepts to Review (' + wrongConcepts.length + ')</h3>';
      wrongConcepts.forEach(w => {
        html += '<div class="review-item"><span>Q' + w.q + ': ' + w.concept + '</span><a href="' + w.link + '">Review →</a></div>';
      });
      reviewDiv.innerHTML = html;
    }
  }

  document.getElementById('resetBtn')?.addEventListener('click', () => {
    location.reload();
  });

  updateScore();
}
