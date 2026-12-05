(() => {
  const art = document.getElementById('art');
  const movable = document.getElementById('movable');
  const floating = document.getElementById('floating');
  const puzzleHint = document.getElementById('puzzle-hint');
  const success = document.getElementById('success');
  const puzzlePage = document.getElementById('puzzle-page');
  const wishPage = document.getElementById('wish-page');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const puzzleThemeColor = themeColor.content;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Alpha bounds in the original 690 × 650 artwork.
  const floatingBounds = {left:117 / 690, right:630 / 690, top:135 / 650, bottom:639 / 650};
  const fixedBounds = {left:14 / 690, right:678 / 690, top:13 / 650, bottom:626 / 650};
  const SNAP_DISTANCE = 0.20;
  const touchInput = window.matchMedia('(pointer: coarse)');
  const visualViewport = window.visualViewport;
  let position = { x: 0, y: 0 };
  let pointer = null;
  let solved = false;
  let hasMoved = false;
  let puzzleTransition;
  let boundsFrame = 0;
  let puzzleHintTimer;
  let puzzleHintEnd;
  let puzzleHintFrame;

  function movementBounds(rect = art.getBoundingClientRect(), margin = 18) {
    const left = visualViewport?.offsetLeft ?? 0;
    const top = visualViewport?.offsetTop ?? 0;
    const viewportWidth = visualViewport?.width ?? document.documentElement.clientWidth;
    const viewportHeight = visualViewport?.height ?? window.innerHeight;
    // Use the visible stroke bounds inside the transparent image.
    return {
      minX: (left + margin - rect.left) / rect.width - floatingBounds.left,
      maxX: (left + viewportWidth - margin - rect.left) / rect.width - floatingBounds.right,
      minY: (top + margin - rect.top) / rect.height - floatingBounds.top,
      maxY: (top + viewportHeight - margin - rect.top) / rect.height - floatingBounds.bottom
    };
  }

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function spawnRegions(rect) {
    if (!rect.width || !rect.height) return [];
    const bob = 18 + rect.width * .04;
    const clearance = bob + 12;
    const b = movementBounds(rect, bob + 8);
    return [
      {...b, maxX: Math.min(b.maxX, fixedBounds.left - floatingBounds.right - clearance / rect.width)},
      {...b, minX: Math.max(b.minX, fixedBounds.right - floatingBounds.left + clearance / rect.width)},
      {...b, maxY: Math.min(b.maxY, fixedBounds.top - floatingBounds.bottom - clearance / rect.height)},
      {...b, minY: Math.max(b.minY, fixedBounds.bottom - floatingBounds.top + clearance / rect.height)}
    ].filter(region => region.minX <= region.maxX && region.minY <= region.maxY);
  }

  function randomSpawn() {
    art.style.maxWidth = '';
    let rect = art.getBoundingClientRect();
    let regions = spawnRegions(rect);
    // On a tight viewport, reserve enough space for the two pieces to stay apart.
    while (!regions.length && rect.width > 40) {
      art.style.maxWidth = `${rect.width * .88}px`;
      rect = art.getBoundingClientRect();
      regions = spawnRegions(rect);
    }

    const region = regions[Math.floor(Math.random() * regions.length)] ?? movementBounds(rect);
    return {
      x: randomBetween(region.minX, region.maxX),
      y: randomBetween(region.minY, region.maxY)
    };
  }

  function render() {
    movable.style.transform = `translate(${position.x * 100}%, ${position.y * 100}%)`;
  }

  function hidePuzzleHint() {
    clearTimeout(puzzleHintEnd);
    if (puzzleHintFrame !== undefined) cancelAnimationFrame(puzzleHintFrame);
    puzzleHintFrame = undefined;
    puzzleHint.hidden = true;
  }

  function stopPuzzleHint() {
    clearTimeout(puzzleHintTimer);
    hidePuzzleHint();
  }

  function updatePuzzleHint() {
    const target = art.getBoundingClientRect();
    const source = floating.getBoundingClientRect();
    const centerX = (floatingBounds.left + floatingBounds.right) / 2;
    const centerY = (floatingBounds.top + floatingBounds.bottom) / 2;
    const startX = source.left + source.width * centerX;
    const startY = source.top + source.height * centerY;
    const dx = target.left + target.width * centerX - startX;
    const dy = target.top + target.height * centerY - startY;
    puzzleHint.style.width = `${Math.hypot(dx, dy)}px`;
    puzzleHint.style.transform = `translate(${startX}px, ${startY}px) rotate(${Math.atan2(dy, dx)}rad)`;
    if (!reducedMotion.matches) puzzleHintFrame = requestAnimationFrame(updatePuzzleHint);
  }

  function showPuzzleHint() {
    if (puzzlePage.hidden || solved || pointer || closeEnough()) return;
    puzzleHint.hidden = false;
    updatePuzzleHint();
    puzzleHintEnd = setTimeout(hidePuzzleHint, 2800);
    puzzleHintTimer = setTimeout(showPuzzleHint, 10000);
  }

  function schedulePuzzleHint() {
    stopPuzzleHint();
    puzzleHintTimer = setTimeout(showPuzzleHint, 10000);
  }

  function finish() {
    if (solved) return;
    stopPuzzleHint();
    solved = true;
    pointer = null;
    movable.classList.remove('dragging');
    position = { x: 0, y: 0 };
    render();
    art.classList.add('solved');
    success.hidden = false;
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
    stopPuzzleHint();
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
    movable.tabIndex = 0;
    solved = false;
    hasMoved = false;
    window.scrollTo(0, 0);
    position = randomSpawn();
    render();
    schedulePuzzleHint();
    movable.focus({preventScroll:true});
  });

  movable.addEventListener('pointerdown', event => {
    if (solved || pointer || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    stopPuzzleHint();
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
    hasMoved = true;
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
    else schedulePuzzleHint();
  }
  movable.addEventListener('pointerup', release);
  movable.addEventListener('pointercancel', release);

  movable.addEventListener('keydown', event => {
    if (solved) return;
    const steps = { ArrowLeft: [-.05, 0], ArrowRight: [.05, 0], ArrowUp: [0, -.05], ArrowDown: [0, .05] };
    if (steps[event.key]) {
      event.preventDefault();
      schedulePuzzleHint();
      hasMoved = true;
      position.x += steps[event.key][0];
      position.y += steps[event.key][1];
      render();
      if (closeEnough()) finish();
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (closeEnough()) finish();
      else schedulePuzzleHint();
    }
  });

  position = randomSpawn();
  render();
  schedulePuzzleHint();
  function updatePuzzleBounds() {
    boundsFrame = 0;
    if (puzzlePage.hidden || solved || pointer) return;
    const b = movementBounds();
    position.x = Math.max(b.minX, Math.min(b.maxX, position.x));
    position.y = Math.max(b.minY, Math.min(b.maxY, position.y));
    if (!hasMoved && !spawnRegions(art.getBoundingClientRect()).some(region =>
      position.x >= region.minX && position.x <= region.maxX &&
      position.y >= region.minY && position.y <= region.maxY)) {
      position = randomSpawn();
    }
    render();
  }

  function queuePuzzleBoundsUpdate() {
    if (!boundsFrame && !puzzlePage.hidden && !solved) {
      boundsFrame = requestAnimationFrame(updatePuzzleBounds);
    }
  }

  window.addEventListener('resize', queuePuzzleBoundsUpdate);
  window.addEventListener('scroll', queuePuzzleBoundsUpdate, {passive:true});
  visualViewport?.addEventListener('resize', queuePuzzleBoundsUpdate);
  visualViewport?.addEventListener('scroll', queuePuzzleBoundsUpdate);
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
  const districtMaps = hallRoute.querySelectorAll('.district-map');
  const mapHeader = mapPage.querySelector('.topline');
  let hallFramePending = false;
  hallRoute.classList.add('reveal-enabled');

  if (!reduced.matches && CSS.supports('clip-path', 'polygon(evenodd, 0 0, 100% 0, 0 100%)')) {
    for (const map of districtMaps) {
      const image = map.querySelector('.district-map-image > img');
      const links = [...map.querySelectorAll('.district-map-link')];
      const outline = ['0 0', '100% 0', '100% 100%', '0 100%', '0 0'];
      links.forEach((link, index) => {
        const [x, y, width, height] = ['--x', '--y', '--w', '--h']
          .map(property => parseFloat(link.style.getPropertyValue(property)));
        const left = `${x}%`;
        const top = `${y}%`;
        const right = x + width;
        const bottom = y + height;
        outline.push(`${left} ${top}`, `${right}% ${top}`, `${right}% ${bottom}%`,
          `${left} ${bottom}%`, `${left} ${top}`, '0 0');

        const layer = image.cloneNode(false);
        layer.className = 'district-map-place';
        layer.alt = '';
        layer.setAttribute('aria-hidden', 'true');
        layer.style.clipPath = `inset(${top} ${100 - right}% ${100 - bottom}% ${left})`;
        layer.style.setProperty('--place-delay', `${240 + index * 180}ms`);
        image.parentElement.append(layer);
      });
      image.style.clipPath = `polygon(evenodd, ${outline.join(', ')})`;
    }
  }

  function updateHallDetails() {
    hallFramePending = false;
    if (mapPage.hidden) return;
    const headerBottom = mapHeader.getBoundingClientRect().bottom;
    const midpoint = window.innerHeight / 2;
    let activeStop = hallStops[0];
    if (window.scrollY > 1) {
      activeStop = null;
      for (const stop of hallStops) {
        const bounds = stop.getBoundingClientRect();
        if (bounds.top <= midpoint && bounds.bottom > headerBottom) activeStop = stop;
      }
    }
    for (const stop of hallStops) {
      stop.classList.toggle('in-view', stop === activeStop);
    }
    for (const map of districtMaps) {
      const bounds = map.getBoundingClientRect();
      map.classList.toggle('in-view', bounds.top <= midpoint && bounds.bottom > headerBottom);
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
