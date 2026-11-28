(function () {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const flows = document.querySelectorAll('div.flow');

  function pointFor(element, visual, side) {
    const elementRect = element.getBoundingClientRect();
    const visualRect = visual.getBoundingClientRect();
    return {
      x: (side === 'right' ? elementRect.right : elementRect.left) - visualRect.left,
      y: elementRect.top + elementRect.height / 2 - visualRect.top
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

  async function travel(visual, columns) {
    const dot = document.createElement('span');
    dot.className = 'flowchart-travel-dot';
    visual.appendChild(dot);

    for (let index = 0; index < columns.length - 1; index += 1) {
      const fromNodes = columns[index].querySelectorAll('.flowchart-node');
      const toNodes = columns[index + 1].querySelectorAll('.flowchart-node');
      const starts = Array.from(fromNodes);
      const ends = Array.from(toNodes);
      const pairs = starts.length > 1 ? starts.map((node) => [node, ends[0]]) : ends.map((node) => [starts[0], node]);
      const duration = Math.max(180, Math.min(300, 1350 / Math.max(1, columns.length - 1)));

      if (pairs.length === 1) {
        await animateDot(dot, pointFor(pairs[0][0], visual, 'right'), pointFor(pairs[0][1], visual, 'left'), duration);
      } else {
        const branchDots = pairs.map((pair) => {
          const branchDot = dot.cloneNode();
          visual.appendChild(branchDot);
          return animateDot(branchDot, pointFor(pair[0], visual, 'right'), pointFor(pair[1], visual, 'left'), duration)
            .then(() => branchDot.remove());
        });
        await Promise.all(branchDots);
        const nextPoint = pointFor(pairs[0][1], visual, 'left');
        dot.style.left = `${nextPoint.x - 4}px`;
        dot.style.top = `${nextPoint.y - 4}px`;
      }
    }

    await dot.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).finished;
    dot.remove();
  }

  function reveal(flow, visual, columns) {
    const nodes = visual.querySelectorAll('.flowchart-node');
    if (reduceMotion) {
      nodes.forEach((node) => node.classList.add('is-visible'));
      return;
    }

    nodes.forEach((node, index) => {
      window.setTimeout(() => node.classList.add('is-visible'), index * 90);
    });
    window.setTimeout(() => travel(visual, columns), nodes.length * 90 + 450);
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
        if (label.includes('Gemini')) node.classList.add('has-ai');
        column.appendChild(node);
      });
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

    if (reduceMotion) {
      allNodes.forEach((node) => node.classList.add('is-visible'));
    } else if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries, currentObserver) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          reveal(flow, visual, columns);
          currentObserver.disconnect();
        }
      }, { threshold: 0.3 });
      observer.observe(flow);
    } else {
      reveal(flow, visual, columns);
    }
  });
})();
