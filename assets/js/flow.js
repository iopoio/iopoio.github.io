(function () {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const flows = document.querySelectorAll('div.flow');

  function pointFor(element, visual, side) {
    const elementRect = element.getBoundingClientRect();
    const visualRect = visual.getBoundingClientRect();
    const x = side === 'right' ? elementRect.right : side === 'left' ? elementRect.left : elementRect.left + elementRect.width / 2;
    const y = side === 'bottom' ? elementRect.bottom : side === 'top' ? elementRect.top : elementRect.top + elementRect.height / 2;
    return {
      x: x - visualRect.left,
      y: y - visualRect.top
    };
  }

  function animateDot(dot, start, end, duration) {
    dot.style.left = `${start.x - 4}px`;
    dot.style.top = `${start.y - 4}px`;
    const animation = dot.animate(
      [
        { transform: 'translate(0, 0)', opacity: 1 },
        { transform: `translate(${end.x - start.x}px, ${end.y - start.y}px)`, opacity: 1 }
      ],
      { duration, easing: 'ease-in-out', fill: 'forwards' }
    );
    return animation.finished;
  }

  function updateBranchBrackets(visual) {
    visual.querySelectorAll('.flowchart-column.has-branch').forEach((column) => {
      const bracket = column.querySelector('.flowchart-branch-bracket');
      const nodes = column.querySelectorAll('.flowchart-node');
      if (!bracket || !nodes.length) return;

      const columnRect = column.getBoundingClientRect();
      const firstRect = nodes[0].getBoundingClientRect();
      const lastRect = nodes[nodes.length - 1].getBoundingClientRect();
      const firstCenter = firstRect.top + firstRect.height / 2 - columnRect.top;
      const lastCenter = lastRect.top + lastRect.height / 2 - columnRect.top;
      bracket.style.top = `${firstCenter}px`;
      bracket.style.height = `${lastCenter - firstCenter}px`;
    });
  }

  function pointForBranchBracket(column, visual) {
    const bracket = column.querySelector('.flowchart-branch-bracket');
    const columnRect = column.getBoundingClientRect();
    const visualRect = visual.getBoundingClientRect();
    if (window.matchMedia('(max-width: 899px)').matches) {
      return {
        x: columnRect.left + columnRect.width / 2 - visualRect.left,
        y: columnRect.top - 5 - visualRect.top,
        mobile: true
      };
    }
    const bracketRect = bracket.getBoundingClientRect();
    return {
      x: bracketRect.left - visualRect.left,
      y: bracketRect.top + bracketRect.height / 2 - visualRect.top,
      mobile: false
    };
  }

  async function travel(visual, columns, state, cycle) {
    const isCurrent = () => state.active && state.cycle === cycle;
    const dot = document.createElement('span');
    dot.className = 'flowchart-travel-dot';
    visual.appendChild(dot);
    updateBranchBrackets(visual);

    for (let index = 0; index < columns.length - 1; index += 1) {
      if (!isCurrent()) return;
      const fromNodes = columns[index].querySelectorAll('.flowchart-node');
      const toNodes = columns[index + 1].querySelectorAll('.flowchart-node');
      const starts = Array.from(fromNodes);
      const ends = Array.from(toNodes);
      const pairs = starts.length > 1 ? starts.map((node) => [node, ends[0]]) : ends.map((node) => [starts[0], node]);
      const duration = Math.max(180, Math.min(300, 1350 / Math.max(1, columns.length - 1)));

      if (ends.length > 1 && starts.length === 1) {
        const branchPoint = pointForBranchBracket(columns[index + 1], visual);
        const incomingPoint = pointFor(pairs[0][0], visual, branchPoint.mobile ? 'bottom' : 'right');
        await animateDot(dot, incomingPoint, branchPoint, duration);
        if (!isCurrent()) return;
        const branchDots = ends.map((node) => {
          const branchDot = dot.cloneNode();
          visual.appendChild(branchDot);
          const nodePoint = pointFor(node, visual, branchPoint.mobile ? 'top' : 'left');
          const bracketPoint = {
            x: branchPoint.mobile ? nodePoint.x : branchPoint.x,
            y: branchPoint.mobile ? branchPoint.y : nodePoint.y
          };
          return animateDot(branchDot, branchPoint, bracketPoint, duration / 2)
            .then(() => animateDot(branchDot, bracketPoint, nodePoint, duration / 2))
            .then(() => branchDot.remove());
        });
        await Promise.all(branchDots);
        if (!isCurrent()) return;
      } else if (pairs.length === 1) {
        await animateDot(dot, pointFor(pairs[0][0], visual, 'right'), pointFor(pairs[0][1], visual, 'left'), duration);
        if (!isCurrent()) return;
      } else {
        const branchDots = pairs.map((pair) => {
          const branchDot = dot.cloneNode();
          visual.appendChild(branchDot);
          return animateDot(branchDot, pointFor(pair[0], visual, 'right'), pointFor(pair[1], visual, 'left'), duration)
            .then(() => branchDot.remove());
        });
        await Promise.all(branchDots);
        if (!isCurrent()) return;
        const nextPoint = pointFor(pairs[0][1], visual, 'left');
        dot.style.left = `${nextPoint.x - 4}px`;
        dot.style.top = `${nextPoint.y - 4}px`;
      }
    }

    if (!isCurrent()) return;
    await dot.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).finished;
    dot.remove();
  }

  function startCycle(visual, columns, state) {
    if (!state.active || state.running) return;
    state.running = true;
    const cycle = state.cycle;
    travel(visual, columns, state, cycle).then(() => {
      if (!state.active || state.cycle !== cycle) return;
      state.running = false;
      state.timer = window.setTimeout(() => {
        state.timer = null;
        startCycle(visual, columns, state);
      }, 1500);
    });
  }

  function stopCycles(visual, state) {
    state.active = false;
    state.running = false;
    state.cycle += 1;
    window.clearTimeout(state.timer);
    window.clearTimeout(state.startTimer);
    state.timer = null;
    state.startTimer = null;
    visual.querySelectorAll('.flowchart-travel-dot').forEach((dot) => dot.remove());
  }

  function reveal(flow, visual, columns, state) {
    const nodes = visual.querySelectorAll('.flowchart-node');
    if (reduceMotion) {
      nodes.forEach((node) => node.classList.add('is-visible'));
      return;
    }

    nodes.forEach((node, index) => {
      window.setTimeout(() => node.classList.add('is-visible'), index * 90);
    });
    state.revealed = true;
    state.startTimer = window.setTimeout(() => {
      state.startTimer = null;
      startCycle(visual, columns, state);
    }, nodes.length * 90 + 450);
  }

  flows.forEach((flow) => {
    const originalText = flow.textContent;
    const srText = document.createElement('span');
    srText.className = 'flowchart-sr';
    srText.textContent = originalText;

    const visual = document.createElement('div');
    visual.className = 'flowchart-visual';
    visual.setAttribute('aria-hidden', 'true');

    const columns = originalText.split(' → ').map((step) => {
      const column = document.createElement('div');
      const labels = step.split(' · ');
      column.className = `flowchart-column${labels.length > 1 ? ' has-branch' : ''}`;
      labels.forEach((label) => {
        const node = document.createElement('div');
        node.className = 'flowchart-node';
        node.textContent = label;
        if (label.includes('Gemini') || /\bAI\b/.test(label)) node.classList.add('has-ai');
        column.appendChild(node);
      });
      if (labels.length > 1) {
        const bracket = document.createElement('span');
        bracket.className = 'flowchart-branch-bracket';
        bracket.setAttribute('aria-hidden', 'true');
        column.appendChild(bracket);
      }
      return column;
    });

    columns.forEach((column, index) => {
      visual.appendChild(column);
      if (index < columns.length - 1) {
        const connector = document.createElement('span');
        connector.className = 'flowchart-connector';
        connector.setAttribute('aria-hidden', 'true');
        visual.appendChild(connector);
      }
    });

    const allNodes = visual.querySelectorAll('.flowchart-node');
    allNodes[0].classList.add('is-trigger');
    columns[columns.length - 1].querySelectorAll('.flowchart-node').forEach((node) => node.classList.add('is-result'));

    flow.textContent = '';
    flow.classList.add('is-flowchart');
    flow.append(srText, visual);
    updateBranchBrackets(visual);
    window.addEventListener('resize', () => updateBranchBrackets(visual));

    const state = { active: false, cycle: 0, revealed: false, running: false, timer: null, startTimer: null };

    if (reduceMotion) {
      allNodes.forEach((node) => node.classList.add('is-visible'));
    } else if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries, currentObserver) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          state.active = true;
          if (state.revealed) startCycle(visual, columns, state);
          else reveal(flow, visual, columns, state);
        } else {
          stopCycles(visual, state);
        }
      }, { threshold: 0.3 });
      observer.observe(flow);
    } else {
      state.active = true;
      reveal(flow, visual, columns, state);
    }
  });
})();
