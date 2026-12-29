(function () {
  'use strict';

  function init() {
    const canvas = document.getElementById('game-canvas');
    if (!canvas) {
      throw new Error('Missing #game-canvas element.');
    }

    const ns = window.GlacierManometer;
    if (!ns || !ns.Game) {
      throw new Error('GlacierManometer modules failed to load.');
    }

    const game = new ns.Game(canvas);
    game.startLoop();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
