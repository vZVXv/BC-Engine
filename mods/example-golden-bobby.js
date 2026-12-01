// Пример мода для Bobby Carrot Collection (папка mods/)
// Показывает API хуков: onHudDraw и onTileStep.
BobbyMods.register({
  id: 'example-step-counter-hud',
  name: 'Счётчик шагов на HUD + золотой блеск',
  version: '1.0',
  author: 'Bobby Collection',
  description: 'Добавляет аккуратный счётчик шагов прямо на игровой экран во время прохождения уровня (можно выключить в окне Моды).',
  targets: ['b1'],
  hooks: {
    onHudDraw(game, ctx) {
      if (game.bc !== 4) return;
      ctx.save();
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      const label = 'STEPS:' + game.steps;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(2, game.h - 14, ctx.measureText(label).width + 6, 12);
      ctx.fillStyle = '#fde047';
      ctx.fillText(label, 5, game.h - 3);
      ctx.restore();
    }
  }
});
