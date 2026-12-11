'use strict';

const campaign = (() => {
  const saveKey = 'dragon-keep.campaign.v1';
  const stageIds = new Set(stages.map(({ id }) => id));
  // Coordinates are measured on the 1672 × 941 illustration.
  const anchors = {
    ashglass: [423, 275],
    briarwater: [536, 618],
    emberglass: [1230, 607],
    stormwatch: [1376, 226]
  };
  const element = id => document.getElementById(id);

  function readProgress() {
    let store;
    let saved;
    try {
      store = window.localStorage;
      saved = store.getItem(saveKey);
    } catch {
      return { last: null, cleared: new Set(), store: null };
    }
    try {
      const data = JSON.parse(saved);
      const cleared = Array.isArray(data?.cleared) ? data.cleared.filter(id => stageIds.has(id)) : [];
      const last = stageIds.has(data?.last) ? data.last : null;
      return { last, cleared: new Set(cleared), store };
    } catch {
      return { last: null, cleared: new Set(), store };
    }
  }

  function create({ startBattle }) {
    const progress = readProgress();
    const titleScreen = element('title-screen');
    const campaignScreen = element('campaign-screen');
    const battleScreen = element('battle-screen');
    const returnTitle = element('return-title');
    const returnMap = element('return-map');
    const fieldGuide = document.querySelector('.field-guide');
    const play = element('play');
    const note = element('campaign-note');
    const landmarks = stages.map(({ id, name }, index) => {
      const pin = document.createElement('button');
      pin.className = 'landmark';
      pin.type = 'button';
      pin.dataset.stage = id;
      const seal = document.createElement('span');
      seal.className = 'landmark-seal';
      seal.textContent = index + 1;
      seal.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span');
      label.className = 'landmark-label';
      label.textContent = name;
      const check = document.createElement('span');
      check.className = 'landmark-check';
      check.textContent = '✓';
      check.setAttribute('aria-hidden', 'true');
      pin.append(seal, label, check);
      pin.addEventListener('click', () => enter(index));
      const [x, y] = anchors[id];
      pin.style.left = `${x / 1672 * 100}%`;
      pin.style.top = `${y / 941 * 100}%`;
      element('landmarks').append(pin);
      return pin;
    });

    function save() {
      if (!progress.store) return;
      try {
        const latest = readProgress();
        for (const id of latest.cleared) progress.cleared.add(id);
        progress.store.setItem(saveKey, JSON.stringify({
          last: progress.last,
          cleared: [...progress.cleared]
        }));
      } catch {
        progress.store = null;
      }
    }

    function updateTitle() {
      const lastStage = stages.find(({ id }) => progress.last === id);
      const subtitle = element('title-progress');
      play.textContent = lastStage || progress.cleared.size ? 'Continue campaign' : 'Open campaign';
      subtitle.hidden = !lastStage && !progress.cleared.size;
      subtitle.textContent = lastStage
        ? `Last visited · ${lastStage.name}`
        : `${progress.cleared.size} of ${stages.length} stages cleared`;
    }

    function updateMap() {
      landmarks.forEach((pin, index) => {
        const { id, name } = stages[index];
        const last = progress.last === id;
        const cleared = progress.cleared.has(id);
        pin.dataset.cleared = String(cleared);
        pin.dataset.last = String(last);
        pin.setAttribute('aria-label', `${name}, ${cleared ? 'cleared, replay stage' : 'available'}${last ? ', last visited' : ''}`);
      });
      element('campaign-progress').textContent = `${progress.cleared.size} of ${stages.length} cleared`;
    }

    function show(screen, focus) {
      for (const view of [titleScreen, campaignScreen, battleScreen]) view.hidden = view !== screen;
      returnTitle.hidden = screen !== campaignScreen;
      returnMap.hidden = fieldGuide.hidden = screen !== battleScreen;
      fieldGuide.open = false;
      battleAudio.show(screen.id);
      focus.focus({ preventScroll: true });
      // A closing dialog can restore its old focus after the view has switched.
      if (screen === campaignScreen) {
        requestAnimationFrame(() => {
          if (!screen.hidden && !screen.inert && (document.activeElement === document.body
            || document.activeElement?.closest('[hidden], dialog:not([open])'))) focus.focus({ preventScroll: true });
        });
      }
    }

    function openMap(message = '') {
      updateMap();
      note.textContent = [message, progress.store ? '' : 'Progress is kept for this visit only.']
        .filter(Boolean).join(' ');
      document.title = 'Dragon Keep · Campaign map';
      const lastIndex = stages.findIndex(({ id }) => id === progress.last);
      show(campaignScreen, landmarks[lastIndex] ?? element('campaign-heading'));
    }

    function enter(index) {
      progress.last = stages[index].id;
      save();
      startBattle(index);
      show(battleScreen, element('battle-heading'));
    }

    play.addEventListener('click', () => {
      openMap();
      battleAudio.play('ui-select');
    });
    returnTitle.addEventListener('click', () => {
      updateTitle();
      document.title = 'Dragon Keep';
      show(titleScreen, play);
      battleAudio.play('ui-select');
    });
    return {
      enter,
      openMap,
      markCleared(id) {
        progress.cleared.add(id);
        save();
      }
    };
  }

  return { create };
})();
