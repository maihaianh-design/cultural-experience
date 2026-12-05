(() => {
  const art = document.getElementById('art');
  const movable = document.getElementById('movable');
  const success = document.getElementById('success');
  const instruction = document.getElementById('instruction');
  const puzzlePage = document.getElementById('puzzle-page');
  const wishPage = document.getElementById('wish-page');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const puzzleThemeColor = themeColor.content;
  const puzzleInstruction = instruction.textContent;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const MIN_SPAWN_DISTANCE = 0.55;
  const SNAP_DISTANCE = 0.20;
  const touchInput = window.matchMedia('(pointer: coarse)');
  let position = { x: 0, y: 0 };
  let pointer = null;
  let solved = false;
  let puzzleTransition;

  function movementBounds() {
    const rect = art.getBoundingClientRect();
    const margin = 18;
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = window.innerHeight;
    // Use the visible stroke bounds inside the transparent image.
    return {
      minX: (margin - rect.left) / rect.width - 117 / 690,
      maxX: (viewportWidth - margin - rect.left) / rect.width - 630 / 690,
      minY: (margin - rect.top) / rect.height - 135 / 650,
      maxY: (viewportHeight - margin - rect.top) / rect.height - 639 / 650
    };
  }

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function randomSpawn() {
    const b = movementBounds();
    let farthest = { x: 0, y: 0 };
    let farthestDistance = -Infinity;

    for (let i = 0; i < 100; i++) {
      const candidate = {
        x: randomBetween(b.minX, b.maxX),
        y: randomBetween(b.minY, b.maxY)
      };
      const distance = Math.hypot(candidate.x, candidate.y);
      if (distance >= MIN_SPAWN_DISTANCE) return candidate;
      if (distance > farthestDistance) {
        farthest = candidate;
        farthestDistance = distance;
      }
    }

    return farthest;
  }

  function render() {
    movable.style.transform = `translate(${position.x * 100}%, ${position.y * 100}%)`;
  }

  function finish() {
    if (solved) return;
    solved = true;
    pointer = null;
    movable.classList.remove('dragging');
    position = { x: 0, y: 0 };
    render();
    art.classList.add('solved');
    success.hidden = false;
    instruction.textContent = 'Nét đi lạc đã tìm được chỗ.';
    movable.tabIndex = -1;
    puzzleTransition = setTimeout(() => {
      puzzlePage.classList.add('leaving');
      puzzleTransition = setTimeout(() => {
        leavePuzzle(wishPage, 'wish-heading');
      }, reducedMotion.matches ? 0 : 950);
    }, reducedMotion.matches ? 0 : 1550);
  }

  function leavePuzzle(nextPage, heading) {
    clearTimeout(puzzleTransition);
    pointer = null;
    movable.classList.remove('dragging');
    puzzlePage.hidden = true;
    document.documentElement.classList.add('wish-mode');
    document.body.classList.add('wish-mode');
    themeColor.content = '#063fe5';
    nextPage.hidden = false;
    window.scrollTo(0, 0);
    document.getElementById(heading).focus({preventScroll:true});
  }

  document.getElementById('skip-puzzle').addEventListener('click', () => {
    leavePuzzle(document.getElementById('map-page'), 'map-heading');
  });
  document.getElementById('next-puzzle').addEventListener('click', () => {
    leavePuzzle(wishPage, 'wish-heading');
  });

  function closeEnough() {
    return Math.hypot(position.x, position.y) <= (touchInput.matches ? 0.26 : SNAP_DISTANCE);
  }

  document.getElementById('back-to-puzzle').addEventListener('click', () => {
    wishPage.hidden = true;
    document.documentElement.classList.remove('wish-mode');
    document.body.classList.remove('wish-mode');
    themeColor.content = puzzleThemeColor;
    puzzlePage.hidden = false;
    puzzlePage.classList.remove('leaving');
    art.classList.remove('solved');
    success.hidden = true;
    instruction.textContent = puzzleInstruction;
    movable.tabIndex = 0;
    solved = false;
    window.scrollTo(0, 0);
    position = randomSpawn();
    render();
    movable.focus({preventScroll:true});
  });

  movable.addEventListener('pointerdown', event => {
    if (solved || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    movable.setPointerCapture(event.pointerId);
    const rect = art.getBoundingClientRect();
    pointer = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originalX: position.x,
      originalY: position.y,
      width: rect.width,
      height: rect.height
    };
    movable.classList.add('dragging');
  });

  movable.addEventListener('pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId || solved) return;
    position.x = pointer.originalX + (event.clientX - pointer.startX) / pointer.width;
    position.y = pointer.originalY + (event.clientY - pointer.startY) / pointer.height;
    const b = movementBounds();
    position.x = Math.max(b.minX, Math.min(b.maxX, position.x));
    position.y = Math.max(b.minY, Math.min(b.maxY, position.y));
    render();
  });

  function release(event) {
    if (!pointer || pointer.id !== event.pointerId) return;
    pointer = null;
    movable.classList.remove('dragging');
    if (event.type === 'pointerup' && closeEnough()) finish();
  }
  movable.addEventListener('pointerup', release);
  movable.addEventListener('pointercancel', release);

  movable.addEventListener('keydown', event => {
    if (solved) return;
    const steps = { ArrowLeft: [-.05, 0], ArrowRight: [.05, 0], ArrowUp: [0, -.05], ArrowDown: [0, .05] };
    if (steps[event.key]) {
      event.preventDefault();
      position.x += steps[event.key][0];
      position.y += steps[event.key][1];
      render();
      if (closeEnough()) finish();
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (closeEnough()) finish();
    }
  });

  position = randomSpawn();
  render();
  window.addEventListener('resize', () => {
    if (solved || pointer) return;
    const b = movementBounds();
    position.x = Math.max(b.minX, Math.min(b.maxX, position.x));
    position.y = Math.max(b.minY, Math.min(b.maxY, position.y));
    render();
  });
})();



// The wish stays in this browser: no storage, submission endpoint or tracking.
(() => {
  const form = document.getElementById('wish-form');
  const input = document.getElementById('wish-input');
  const wishPage = document.getElementById('wish-page');
  const gesturePage = document.getElementById('gesture-page');
  const mapPage = document.getElementById('map-page');
  const overlay = document.getElementById('wish-overlay');
  const reflection = document.getElementById('wish-reflection');
  const stage = document.getElementById('gesture-stage');
  for (const pose of stage.querySelectorAll('.hands img')) {
    pose.decode?.().catch(() => {});
  }
  const connections = document.getElementById('connections');
  const gestureInstruction = document.getElementById('gesture-instruction');
  const bubbles = [...connections.querySelectorAll('.word-bubble')];
  const canvas = document.getElementById('connection-lines');
  const line = canvas.getContext('2d');
  const skipWish = document.getElementById('skip-wish');
  const skipGesture = document.getElementById('skip-gesture');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hallRoute = mapPage.querySelector('.hall-route');
  const hallStops = [...hallRoute.querySelectorAll('.hall-stop')];
  const mapHeader = mapPage.querySelector('.topline');
  let hallFramePending = false;
  hallRoute.classList.add('reveal-enabled');

  function updateHallDetails() {
    hallFramePending = false;
    if (mapPage.hidden) return;
    let activeStop = hallStops[0];
    if (window.scrollY > 1) {
      activeStop = null;
      const headerBottom = mapHeader.getBoundingClientRect().bottom;
      const midpoint = window.innerHeight / 2;
      for (const stop of hallStops) {
        const bounds = stop.getBoundingClientRect();
        if (bounds.top <= midpoint && bounds.bottom > headerBottom) activeStop = stop;
      }
    }
    for (const stop of hallStops) {
      stop.classList.toggle('in-view', stop === activeStop);
    }
  }

  function queueHallUpdate() {
    if (mapPage.hidden || hallFramePending) return;
    hallFramePending = true;
    requestAnimationFrame(updateHallDetails);
  }

  window.addEventListener('scroll', queueHallUpdate, {passive:true});
  window.addEventListener('resize', queueHallUpdate);
  if ('ResizeObserver' in window) {
    new ResizeObserver(queueHallUpdate).observe(mapPage);
  }
  let busy = false;
  let releaseTimer;
  let gestureTimer;
  let connected = 0;
  let drag = null;
  let hintTimer;
  let hintFrame;
  let hintProgress = null;

  function resetRitual() {
    clearTimeout(releaseTimer);
    overlay.replaceChildren();
    overlay.hidden = true;
    reflection.hidden = true;
    form.classList.remove('releasing');
    form.inert = false;
    busy = false;
  }

  function showPage(current, next, heading) {
    current.hidden = true;
    next.hidden = false;
    window.scrollTo(0, 0);
    if (next === mapPage) queueHallUpdate();
    document.getElementById(heading).focus({preventScroll:true});
  }

  function endRitual() {
    resetRitual();
    enterGesture(wishPage);
  }

  function enterGesture(currentPage) {
    connected = 0;
    drag = null;
    stage.classList.remove('opening');
    stage.classList.add('joining');
    connections.classList.remove('fading');
    connections.hidden = true;
    gestureInstruction.hidden = true;
    clearConnectionHint();
    for (const bubble of bubbles) {
      bubble.classList.remove('connected');
      bubble.setAttribute('aria-pressed', 'false');
    }
    showPage(currentPage, gesturePage, 'gesture-heading');
    gestureTimer = setTimeout(() => {
      stage.classList.remove('joining');
      connections.hidden = false;
      gestureInstruction.hidden = false;
      drawConnections();
      scheduleConnectionHint();
    }, reduced.matches ? 0 : 1450);
  }

  function drawConnections() {
    if (!line || connections.hidden) return;
    const bounds = connections.getBoundingClientRect();
    const scale = window.devicePixelRatio || 1;
    const width = Math.round(bounds.width * scale);
    const height = Math.round(bounds.height * scale);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    line.setTransform(scale, 0, 0, scale, 0, 0);
    line.clearRect(0, 0, bounds.width, bounds.height);
    line.strokeStyle = '#ff9aca';
    line.setLineDash([]);
    line.lineWidth = 2;
    line.lineCap = 'round';
    const points = bubbles.map(bubble => {
      const rect = bubble.getBoundingClientRect();
      return {x: rect.left + rect.width / 2 - bounds.left, y: rect.top + rect.height / 2 - bounds.top};
    });
    line.beginPath();
    for (const point of points.slice(0, connected)) {
      line.lineTo(point.x, point.y);
    }
    if (drag && connected) line.lineTo(drag.x - bounds.left, drag.y - bounds.top);
    line.stroke();

    if (hintProgress === null) return;
    const progress = Math.min(hintProgress, points.length - 1);
    const segment = Math.min(Math.floor(progress), points.length - 2);
    const fraction = progress - segment;
    const from = points[segment];
    const to = points[segment + 1];
    line.beginPath();
    line.strokeStyle = 'rgba(255, 220, 238, .85)';
    line.setLineDash([5, 6]);
    for (const point of points.slice(0, segment + 1)) line.lineTo(point.x, point.y);
    line.lineTo(from.x + (to.x - from.x) * fraction, from.y + (to.y - from.y) * fraction);
    line.stroke();
  }

  function clearConnectionHint() {
    clearTimeout(hintTimer);
    if (hintFrame !== undefined) cancelAnimationFrame(hintFrame);
    hintFrame = undefined;
    hintProgress = null;
  }

  function scheduleConnectionHint() {
    clearConnectionHint();
    hintTimer = setTimeout(playConnectionHint, 10000);
  }

  function playConnectionHint() {
    if (drag || connections.hidden || connected === bubbles.length) return;
    if (reduced.matches) {
      hintProgress = bubbles.length - 1;
      drawConnections();
      hintTimer = setTimeout(() => {
        hintProgress = null;
        drawConnections();
        hintTimer = setTimeout(playConnectionHint, 8000);
      }, 2000);
      return;
    }
    let started;
    function trace(now) {
      started ??= now;
      const elapsed = now - started;
      hintProgress = elapsed < 3500 ? elapsed / 625 : null;
      drawConnections();
      if (hintProgress === null) {
        hintFrame = undefined;
        hintTimer = setTimeout(playConnectionHint, 6500);
      } else {
        hintFrame = requestAnimationFrame(trace);
      }
    }
    hintFrame = requestAnimationFrame(trace);
  }

  function connectWord(bubble) {
    if (bubble !== bubbles[connected]) return;
    bubble.classList.add('connected');
    bubble.setAttribute('aria-pressed', 'true');
    connected++;
    scheduleConnectionHint();
    if (connected === bubbles.length) {
      clearConnectionHint();
      drag = null;
      gestureInstruction.hidden = true;
      connections.classList.add('fading');
      gestureTimer = setTimeout(() => {
        connections.hidden = true;
        stage.classList.add('opening');
        gestureTimer = setTimeout(() => {
          leaveGesture(mapPage, 'map-heading');
        }, reduced.matches ? 0 : 2600);
      }, reduced.matches ? 0 : 750);
    }
    drawConnections();
  }

  connections.addEventListener('pointerdown', event => {
    const bubble = event.target.closest('.word-bubble');
    if (drag || connected === bubbles.length || event.button !== 0) return;
    scheduleConnectionHint();
    drawConnections();
    if (!bubble || (bubble !== bubbles[connected] && bubble !== bubbles[connected - 1])) return;
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY};
    connections.setPointerCapture(event.pointerId);
    connectWord(bubble);
  });
  connections.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    const bubble = document.elementFromPoint(drag.x, drag.y)?.closest('.word-bubble');
    if (bubble === bubbles[connected]) connectWord(bubble);
    else drawConnections();
  });
  connections.addEventListener('lostpointercapture', event => {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    scheduleConnectionHint();
    drawConnections();
  });
  connections.addEventListener('click', event => {
    if (event.detail === 0) connectWord(event.target.closest('.word-bubble'));
  });
  window.addEventListener('resize', drawConnections);

  function splitGraphemes(text) {
    if (typeof Intl.Segmenter === 'function') {
      return [...new Intl.Segmenter('vi',{granularity:'grapheme'}).segment(text)].map(s=>s.segment);
    }
    return Array.from(text.normalize('NFC'));
  }

  function showReflection() {
    overlay.replaceChildren();
    overlay.hidden = true;
    reflection.hidden = false;
    releaseTimer = setTimeout(endRitual, 4000);
  }

  function dissolveWish(text) {
    if(reduced.matches){showReflection();return;}
    const phrase = document.createElement('div');
    phrase.className = 'wish-phrase';
    const glyphs = [];
    // Keep each word together so the original wish is readable before it disperses.
    for(const token of text.split(/(\s+)/)){
      if(!token)continue;
      if(/^\s+$/.test(token)){phrase.append(document.createTextNode(token));continue;}
      const word=document.createElement('span');
      word.className='wish-word';
      for(const glyph of splitGraphemes(token)){
        const letter=document.createElement('span');
        letter.className='wish-letter';
        letter.textContent=glyph;
        word.append(letter);glyphs.push(letter);
      }
      phrase.append(word);
    }
    overlay.replaceChildren(phrase);
    overlay.hidden=false;
    // Fit long wishes without losing the centered composition.
    let font=parseFloat(getComputedStyle(phrase).fontSize);
    const maxHeight=window.innerHeight*.62;
    while((phrase.scrollHeight>maxHeight || phrase.scrollWidth>phrase.clientWidth+2) && font>13){
      font-=1;phrase.style.fontSize=font+'px';
    }
    // Extremely long unbroken words may wrap at grapheme boundaries.
    for(const word of phrase.querySelectorAll('.wish-word')){
      if(word.scrollWidth>word.clientWidth+2){word.style.whiteSpace='normal';word.style.overflowWrap='anywhere';}
    }
    const center=phrase.getBoundingClientRect().left+phrase.getBoundingClientRect().width/2;
    glyphs.forEach((letter)=>{
      const rect=letter.getBoundingClientRect();
      const offset=(rect.left+rect.width/2-center)/(Math.max(1,phrase.clientWidth/2));
      const side=(Math.random()-.5)*2;
      const split=side*16+offset*9;
      const drift=split*3+offset*40;
      const rise=100+Math.random()*Math.min(180,window.innerHeight*.27);
      const curl=(Math.random()-.5)*65;
      const props={
        'split-x':split,'split-y':-5-Math.random()*14,
        'mid-x':drift*.6+curl*.3,'mid-y':-rise*.27,
        'high-x':drift*.9-curl*.4,'high-y':-rise*.62,
        'end-x':drift+curl,'end-y':-rise
      };
      for(const [key,value] of Object.entries(props))letter.style.setProperty('--'+key,value+'px');
      letter.style.setProperty('--angle',((Math.random()-.5)*22)+'deg');
      letter.style.setProperty('--delay',(Math.random()*.18)+'s');
    });
    // First let the visitor read their centered wish, then shake, then dissolve.
    setTimeout(()=>phrase.classList.add('shaking'),1000);
    setTimeout(()=>phrase.classList.add('dissolving'),1650);
    releaseTimer = setTimeout(showReflection, 5350);
  }
  input.addEventListener('input',()=>input.setCustomValidity(''));
  form.addEventListener('submit',event=>{
    event.preventDefault();if(busy)return;
    const text=input.value.trim();
    if(!text){input.setCustomValidity('Hãy viết một lời nguyện.');input.reportValidity();return;}
    busy=true;input.blur();form.classList.add('releasing');form.inert=true;
    dissolveWish(text);input.value='';
  });
  document.getElementById('back-to-puzzle').addEventListener('click', resetRitual);
  skipWish.addEventListener('click', () => {
    resetRitual();
    showPage(wishPage, mapPage, 'map-heading');
  });
  document.getElementById('next-wish').addEventListener('click', endRitual);
  function leaveGesture(nextPage, heading) {
    clearTimeout(gestureTimer);
    clearConnectionHint();
    drag = null;
    showPage(gesturePage, nextPage, heading);
  }
  document.getElementById('back-to-wish').addEventListener('click', () => {
    leaveGesture(wishPage, 'wish-heading');
  });
  document.getElementById('back-to-gesture').addEventListener('click', () => {
    enterGesture(mapPage);
  });
  function skipToMap() {
    leaveGesture(mapPage, 'map-heading');
  }
  skipGesture.addEventListener('click', skipToMap);
  document.getElementById('next-gesture').addEventListener('click', skipToMap);
  document.getElementById('wish-again').addEventListener('click', () => {
    showPage(mapPage, wishPage, 'wish-heading');
  });
})();
