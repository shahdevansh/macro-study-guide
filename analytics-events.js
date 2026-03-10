// Custom analytics tracking for MBA 201B Study Guide
// Tracks user interactions for product improvement

(function() {
  const SESSION_KEY = 'sg_session';
  const EVENTS_KEY = 'sg_events';
  
  // Generate or retrieve session ID
  function getSession() {
    let s = sessionStorage.getItem(SESSION_KEY);
    if (!s) {
      s = 'ses_' + Date.now() + '_' + Math.random().toString(36).substr(2,6);
      sessionStorage.setItem(SESSION_KEY, s);
    }
    return s;
  }
  
  // Get user ID (persistent across sessions)
  function getUserId() {
    let u = localStorage.getItem('sg_user');
    if (!u) {
      u = 'usr_' + Date.now() + '_' + Math.random().toString(36).substr(2,8);
      localStorage.setItem('sg_user', u);
    }
    return u;
  }
  
  const session = getSession();
  const userId = getUserId();
  const pageLoadTime = Date.now();
  const currentPage = window.location.pathname.split('/').pop() || 'index.html';
  
  // Track via Vercel Analytics custom events
  function track(event, props) {
    props = props || {};
    props.page = currentPage;
    props.session = session;
    props.userId = userId;
    props.timestamp = new Date().toISOString();
    
    // Vercel Analytics track
    if (window.va) {
      window.va('event', { name: event, data: props });
    }
    
    // Also store locally for dashboard
    try {
      let events = JSON.parse(localStorage.getItem(EVENTS_KEY) || '[]');
      events.push({ event, ...props, ts: Date.now() });
      // Keep last 500 events
      if (events.length > 500) events = events.slice(-500);
      localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
    } catch(e) {}
  }
  
  // 1. PAGE VIEW with referrer
  track('page_view', { 
    referrer: document.referrer,
    pageType: currentPage.includes('exam') ? 'exam' : 
              currentPage.includes('lecture') ? 'lecture' :
              currentPage.includes('formula') ? 'formulas' :
              currentPage.includes('trap') ? 'traps' : 'home'
  });
  
  // 2. QUIZ ANSWER TRACKING
  document.addEventListener('click', function(e) {
    var btn = e.target.closest('.option-btn');
    if (btn && !btn.classList.contains('disabled')) {
      var card = btn.closest('.question-card') || btn.closest('[id^="q"]');
      var qId = card ? card.id : 'unknown';
      track('quiz_answer', {
        question: qId,
        answer: btn.dataset.val || btn.textContent.trim().charAt(0),
        examYear: currentPage.replace('exam','').replace('.html','')
      });
    }
    
    // Submit button for select-two
    var submitBtn = e.target.closest('.submit-two-btn');
    if (submitBtn) {
      track('quiz_submit', {
        question: (submitBtn.closest('[id^="q"]') || {}).id || 'unknown'
      });
    }
  });
  
  // 3. Track correct/wrong AFTER answer reveal
  var observer = new MutationObserver(function(mutations) {
    mutations.forEach(function(m) {
      if (m.target.classList && m.target.classList.contains('show') && 
          m.target.classList.contains('explanation')) {
        var card = m.target.closest('[id^="q"]');
        var result = m.target.querySelector('.result');
        if (card && result) {
          var isCorrect = result.classList.contains('pass');
          track('quiz_result', {
            question: card.id,
            correct: isCorrect,
            examYear: currentPage.replace('exam','').replace('.html','')
          });
        }
      }
    });
  });
  observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
  
  // 4. CONCEPT LINK CLICKS (cross-references between pages)
  document.addEventListener('click', function(e) {
    var link = e.target.closest('a[href*="lecture"], a[href*="exam"]');
    if (link) {
      track('concept_link_click', {
        from: currentPage,
        to: link.getAttribute('href'),
        linkText: link.textContent.trim().substring(0, 80)
      });
    }
  });
  
  // 5. NAV BAR CLICKS
  document.addEventListener('click', function(e) {
    var navLink = e.target.closest('.nav-bar a, nav a');
    if (navLink) {
      track('nav_click', {
        target: navLink.getAttribute('href'),
        label: navLink.textContent.trim()
      });
    }
  });
  
  // 6. REVEAL ANSWER BUTTON CLICKS
  document.addEventListener('click', function(e) {
    var revealBtn = e.target.closest('.reveal-btn');
    if (revealBtn) {
      track('reveal_answer', {
        question: (revealBtn.closest('[id^="q"]') || {}).id || 'unknown'
      });
    }
  });
  
  // 7. SCROLL DEPTH TRACKING
  var maxScroll = 0;
  var scrollMilestones = [25, 50, 75, 100];
  var trackedMilestones = {};
  window.addEventListener('scroll', function() {
    var scrollPct = Math.round((window.scrollY / (document.body.scrollHeight - window.innerHeight)) * 100);
    if (scrollPct > maxScroll) maxScroll = scrollPct;
    scrollMilestones.forEach(function(m) {
      if (scrollPct >= m && !trackedMilestones[m]) {
        trackedMilestones[m] = true;
        track('scroll_depth', { depth: m });
      }
    });
  });
  
  // 8. DWELL TIME on page unload
  window.addEventListener('beforeunload', function() {
    var dwellMs = Date.now() - pageLoadTime;
    track('page_dwell', { 
      dwellSeconds: Math.round(dwellMs / 1000),
      maxScrollDepth: maxScroll
    });
  });
  
  // 9. SESSION SUMMARY — stored for dashboard
  window.addEventListener('beforeunload', function() {
    try {
      var sessions = JSON.parse(localStorage.getItem('sg_sessions') || '[]');
      sessions.push({
        session: session,
        userId: userId,
        startPage: currentPage,
        dwellSeconds: Math.round((Date.now() - pageLoadTime) / 1000),
        maxScroll: maxScroll,
        ts: Date.now()
      });
      if (sessions.length > 100) sessions = sessions.slice(-100);
      localStorage.setItem('sg_sessions', JSON.stringify(sessions));
    } catch(e) {}
  });
  
  // Expose for dashboard
  window.sgAnalytics = {
    getEvents: function() { return JSON.parse(localStorage.getItem(EVENTS_KEY) || '[]'); },
    getSessions: function() { return JSON.parse(localStorage.getItem('sg_sessions') || '[]'); },
    getUserId: getUserId,
    track: track
  };
})();

// Batch send events to server every 30 seconds
(function() {
  var sendQueue = [];
  var originalTrack = window.sgAnalytics.track;
  
  window.sgAnalytics.track = function(event, props) {
    originalTrack(event, props);
    sendQueue.push({ event: event, ...props, ts: Date.now() });
  };
  
  function flush() {
    if (!sendQueue.length) return;
    var batch = sendQueue.splice(0);
    fetch('/api/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(batch)
    }).catch(function() {
      // Re-queue on failure
      sendQueue.unshift.apply(sendQueue, batch);
    });
  }
  
  setInterval(flush, 30000);
  window.addEventListener('beforeunload', flush);
})();
