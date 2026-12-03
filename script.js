(() => {
  const art = document.getElementById('art');
  const movable = document.getElementById('movable');
  const scene = document.getElementById('scene');
  const pending = document.getElementById('pending');
  const success = document.getElementById('success');
  const instruction = document.getElementById('instruction');
  const puzzlePage = document.getElementById('puzzle-page');
  const wishPage = document.getElementById('wish-page');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const puzzleThemeColor = themeColor.content;
  const puzzleInstruction = instruction.textContent;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Spawn distance as a fraction of artwork dimensions.
  // We now force the floating piece to start in the OUTER zone,
  // so it feels clearly separated from the fixed piece.
  const MIN_SPAWN_DISTANCE = 0.95;
  const SNAP_DISTANCE = 0.20;
  const touchInput = window.matchMedia('(pointer: coarse)');
  let position = { x: 0, y: 0 };
  let previousSpawn = null;
  let pointer = null;
  let solved = false;

  function spawnBounds() {
    const stage = scene.getBoundingClientRect();
    const rect = art.getBoundingClientRect();
    const margin = 18;
    return {
      minX: (stage.left + margin - rect.left) / rect.width - 117 / 690,
      maxX: (stage.right - margin - rect.left) / rect.width - 630 / 690,
      minY: (stage.top + margin - rect.top) / rect.height - 135 / 650,
      maxY: (stage.bottom - margin - rect.top) / rect.height - 639 / 650
    };
  }

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function randomSpawn() {
    const b = spawnBounds();
    const candidates = [];
    let farthest = { x: 0, y: 0, score: -Infinity };

    for (let i = 0; i < 500; i++) {
      const candidate = {
        x: randomBetween(b.minX, b.maxX),
        y: randomBetween(b.minY, b.maxY)
      };
      const distance = Math.hypot(candidate.x, candidate.y);
      const edgeBias = Math.max(Math.abs(candidate.x), Math.abs(candidate.y));
      const separation = previousSpawn
        ? Math.hypot(candidate.x - previousSpawn.x, candidate.y - previousSpawn.y)
        : 1;
      const score = distance + edgeBias * 0.4 + separation * 0.1;

      if (score > farthest.score) {
        farthest = { ...candidate, score };
      }

      // Prefer candidates that are clearly away from the center and sit in the outer zone.
      if (distance >= MIN_SPAWN_DISTANCE && edgeBias >= 0.58 && separation >= 0.20) {
        candidates.push({ ...candidate, score });
      }
    }

    let choice;
    if (candidates.length) {
      candidates.sort((a, b) => b.score - a.score);
      const pool = candidates.slice(0, Math.min(12, candidates.length));
      choice = pool[Math.floor(Math.random() * pool.length)];
    } else {
      choice = farthest;
    }

    previousSpawn = { x: choice.x, y: choice.y };
    return previousSpawn;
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
    pending.hidden = true;
    success.hidden = false;
    instruction.textContent = 'The character is whole.';
    movable.tabIndex = -1;
    setTimeout(() => {
      puzzlePage.classList.add('leaving');
      setTimeout(() => {
        puzzlePage.hidden = true;
        document.documentElement.classList.add('wish-mode');
        document.body.classList.add('wish-mode');
        themeColor.content = '#063fe5';
        wishPage.hidden = false;
        window.scrollTo(0, 0);
        document.getElementById('wish-heading').focus({preventScroll:true});
      }, reducedMotion.matches ? 0 : 380);
    }, reducedMotion.matches ? 0 : 950);
  }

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
    pending.hidden = false;
    success.hidden = true;
    instruction.textContent = puzzleInstruction;
    movable.tabIndex = 0;
    solved = false;
    position = randomSpawn();
    render();
    window.scrollTo(0, 0);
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
    const b = spawnBounds();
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
    const b = spawnBounds();
    position.x = Math.max(b.minX, Math.min(b.maxX, position.x));
    position.y = Math.max(b.minY, Math.min(b.maxY, position.y));
    render();
  });
})();



// The wish stays in this browser: no storage, submission endpoint or tracking.
(() => {
  const form = document.getElementById('wish-form');
  const input = document.getElementById('wish-input');
  const released = document.getElementById('wish-released');
  const overlay = document.getElementById('wish-overlay');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const releasedHeading = document.getElementById('released-heading');
  let busy = false;

  function endRitual() {
    overlay.replaceChildren();
    overlay.hidden = true;
    form.hidden = true;
    released.hidden = false;
    if (releasedHeading.getClientRects().length) releasedHeading.focus({preventScroll:true});
    busy = false;
  }

  function splitGraphemes(text) {
    if (typeof Intl.Segmenter === 'function') {
      return [...new Intl.Segmenter('vi',{granularity:'grapheme'}).segment(text)].map(s=>s.segment);
    }
    return Array.from(text.normalize('NFC'));
  }

  function dissolveWish(text) {
    if(reduced.matches){endRitual();return;}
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
    setTimeout(endRitual,5350);
  }
  input.addEventListener('input',()=>input.setCustomValidity(''));
  form.addEventListener('submit',event=>{
    event.preventDefault();if(busy)return;
    const text=input.value.trim();
    if(!text){input.setCustomValidity('Hãy viết một lời nguyện.');input.reportValidity();return;}
    busy=true;input.blur();form.classList.add('releasing');form.inert=true;
    dissolveWish(text);input.value='';
  });
  document.getElementById('wish-again').addEventListener('click',()=>{
    released.hidden=true;form.hidden=false;form.classList.remove('releasing');form.inert=false;busy=false;input.focus();
  });
})();
