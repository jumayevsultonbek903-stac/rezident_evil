// UI Controller, Input Listeners, Screen Switcher and Game Bootstrapper for Bio-Escape
import { GameEngine } from './engine.js';
import { gameAudio } from './audio.js';
import { ITEMS } from './inventory.js';

let game = null;
const canvas = document.getElementById('game-canvas');

let titleMenuIndex = 0;
let gameoverMenuIndex = 0;

function updateTitleMenuVisuals() {
  const buttons = [
    document.getElementById('btn-start'),
    document.getElementById('btn-load'),
    document.getElementById('btn-credits')
  ];
  buttons.forEach((btn, idx) => {
    if (idx === titleMenuIndex) {
      btn.classList.add('selected');
    } else {
      btn.classList.remove('selected');
    }
  });
}

function updateGameOverMenuVisuals() {
  const buttons = [
    document.getElementById('btn-gameover-load'),
    document.getElementById('btn-gameover-restart')
  ];
  buttons.forEach((btn, idx) => {
    if (idx === gameoverMenuIndex) {
      btn.classList.add('selected');
    } else {
      btn.classList.remove('selected');
    }
  });
}


// UI DOM References
const titleScreen = document.getElementById('title-screen');
const gameScreen = document.getElementById('game-screen');
const inventoryScreen = document.getElementById('inventory-screen');
const chestScreen = document.getElementById('chest-screen');
const typewriterScreen = document.getElementById('typewriter-screen');
const gameOverScreen = document.getElementById('gameover-screen');
const dialogOverlay = document.getElementById('dialog-overlay');
const dialogText = document.getElementById('dialog-text');

// Interaction elements
const interactionPrompt = document.createElement('div');
interactionPrompt.style.position = 'absolute';
interactionPrompt.style.bottom = '160px';
interactionPrompt.style.left = '50%';
interactionPrompt.style.transform = 'translateX(-50%)';
interactionPrompt.style.fontFamily = "'Press Start 2P', cursive";
interactionPrompt.style.fontSize = '0.75rem';
interactionPrompt.style.color = '#00ff88';
interactionPrompt.style.backgroundColor = 'rgba(0,0,0,0.7)';
interactionPrompt.style.border = '1px solid #00ff88';
interactionPrompt.style.padding = '8px 15px';
interactionPrompt.style.display = 'none';
interactionPrompt.style.zIndex = '13';
gameScreen.appendChild(interactionPrompt);

// UI Handlers implementation
const uiHandlers = {
  updateHUD(gameEngine) {
    // 1. Update Ammo
    const hudAmmoVal = document.getElementById('hud-ammo-val');
    const hudAmmoMax = document.getElementById('hud-ammo-max');
    const weaponId = gameEngine.player.equippedWeapon;
    const weaponSlot = gameEngine.inventory.slots.find(s => s && s.id === weaponId);
    
    if (weaponSlot) {
      hudAmmoVal.innerText = weaponSlot.loadedAmmo;
      hudAmmoMax.innerText = ITEMS[weaponId].maxAmmo;
    } else {
      hudAmmoVal.innerText = '--';
      hudAmmoMax.innerText = '--';
    }

    // 2. Update EKG Heart Rate color/animation speed
    const ekgBox = document.getElementById('hud-ekg-box');
    const ekgStatusText = document.getElementById('hud-status-text');
    
    ekgBox.className = 'hud-ekg'; // reset classes
    ekgStatusText.className = 'inv-health-status';

    const status = gameEngine.player.status;
    ekgStatusText.innerText = status.toUpperCase();

    if (status === 'fine') {
      ekgStatusText.classList.add('fine');
    } else if (status === 'caution') {
      ekgBox.classList.add('caution');
      ekgStatusText.classList.add('caution');
    } else if (status === 'danger') {
      ekgBox.classList.add('danger');
      ekgStatusText.classList.add('danger');
    }
  },

  showInteractionPrompt(text) {
    interactionPrompt.innerText = text;
    interactionPrompt.style.display = 'block';
  },

  hideInteractionPrompt() {
    interactionPrompt.style.display = 'none';
  },

  showDialog(text) {
    if (game) game.stop(); // freeze game during dialog
    dialogText.innerText = text;
    dialogOverlay.style.display = 'flex';
  },

  showTypewriter(gameEngine) {
    gameEngine.stop();
    typewriterScreen.classList.add('active');
    
    // Populate typewriter slots
    const saveSlotsContainer = document.getElementById('save-slots');
    saveSlotsContainer.innerHTML = '';

    for (let i = 0; i < 3; i++) {
      const saved = localStorage.getItem(`bio_escape_save_${i}`);
      const slotDiv = document.createElement('div');
      slotDiv.className = 'save-slot';
      slotDiv.dataset.index = i;

      let infoText = "BO'SH SLOT";
      if (saved) {
        try {
          const data = JSON.parse(saved);
          infoText = `${gameEngine.rooms[data.currentRoomIndex].name} - ${data.timestamp}`;
        } catch(e) {}
      }

      slotDiv.innerHTML = `
        <span class="save-slot-title">SLOT ${i + 1}</span>
        <span class="save-slot-info">${infoText}</span>
      `;
      
      saveSlotsContainer.appendChild(slotDiv);
    }

    // Set default selection
    const slots = saveSlotsContainer.querySelectorAll('.save-slot');
    slots[0].classList.add('selected');

    // Remove old listeners and bind selection
    slots.forEach(slot => {
      slot.onclick = () => {
        slots.forEach(s => s.classList.remove('selected'));
        slot.classList.add('selected');
        gameAudio.playMenuMove();
      };
    });
  },

  showChest(gameEngine) {
    gameEngine.stop();
    chestScreen.classList.add('active');
    renderChestGrid(gameEngine);
  },

  showGameOver() {
    gameOverScreen.classList.add('active');
    gameAudio.playZombieGroan();
  },

  showEscapeScreen() {
    // Clear screen with victory
    const crtScreen = document.querySelector('.crt-screen');
    crtScreen.innerHTML = `
      <div style="background:#000; width:100%; height:100%; display:flex; flex-direction:column; justify-content:center; align-items:center; text-align:center; padding:40px;">
        <h1 style="font-family:'Press Start 2P', cursive; color:#00ff88; text-shadow:0 0 15px rgba(0,255,136,0.8); margin-bottom:40px;">CONGRATULATIONS</h1>
        <p style="font-size:1.4rem; line-height:1.6; color:#aaa; margin-bottom:5px;">Siz laboratoriyadan qutuldingiz!</p>
        <p style="font-size:1.1rem; color:#666; margin-bottom:40px;">T-Virus yo'q qilindi, vertolyot yo'lda...</p>
        <div style="border:1px double #00ff88; padding:20px; background:rgba(0,255,136,0.05); max-width:600px;">
          <p style="font-family:'Press Start 2P', cursive; font-size:0.75rem; color:#00ff88; line-height:1.8;">KATTA LOYHA TASDIQLANDI!<br>O'YIN TAYYOR BO'LDI. TAQDIRINGIZ G'ALABA BILAN HAL BO'LDI!</p>
        </div>
        <button id="btn-victory-restart" class="menu-btn" style="margin-top:50px; color:#fff; font-family:'Press Start 2P'; font-size:0.8rem; border:1px solid #555; padding:10px 20px; cursor:pointer;">TITLE SCREEN</button>
      </div>
    `;
    
    document.getElementById('btn-victory-restart').onclick = () => {
      window.location.reload();
    };
  }
};

// --- INVENTORY MANAGEMENT SCREEN INTERFACES ---

let selectedSlotIdx = null;
let combiningSlotIdx = null;

function renderInventoryGrid() {
  const grid = document.getElementById('inventory-grid');
  grid.innerHTML = '';

  for (let i = 0; i < game.inventory.maxSize; i++) {
    const item = game.inventory.slots[i];
    const slotDiv = document.createElement('div');
    slotDiv.className = 'inv-slot';
    if (i === selectedSlotIdx) slotDiv.classList.add('selected');
    if (i === combiningSlotIdx) slotDiv.style.borderColor = '#00ff88';
    
    slotDiv.dataset.index = i;

    let innerContent = `<span class="inv-slot-index">${i + 1}</span>`;
    if (item) {
      const itemDef = ITEMS[item.id];
      let qtyText = '';
      if (itemDef.type === 'weapon') {
        qtyText = `AMMO: ${item.loadedAmmo}/${itemDef.maxAmmo}`;
      } else if (itemDef.stackable) {
        qtyText = `QTY: ${item.qty}`;
      }
      
      innerContent += `
        <div class="inv-slot-item-icon">${itemDef.icon}</div>
        <div class="inv-slot-item-info">
          <span class="inv-slot-item-name">${itemDef.name}</span>
          <span class="inv-slot-item-qty">${qtyText}</span>
        </div>
      `;
    } else {
      innerContent += `<div style="color:#251616; font-size:0.75rem; font-family:'Press Start 2P'; margin-left:10px;">BO'SH</div>`;
    }

    slotDiv.innerHTML = innerContent;
    grid.appendChild(slotDiv);

    // Click behavior
    slotDiv.onclick = (e) => {
      e.stopPropagation();
      handleSlotClick(i);
    };
  }

  // Update details display
  const detailsName = document.getElementById('inv-item-title');
  const detailsDesc = document.getElementById('inv-item-desc');
  
  if (selectedSlotIdx !== null && game.inventory.slots[selectedSlotIdx]) {
    const item = game.inventory.slots[selectedSlotIdx];
    detailsName.innerText = ITEMS[item.id].name.toUpperCase();
    detailsDesc.innerText = ITEMS[item.id].desc;
  } else {
    detailsName.innerText = "EXAMINE ITEM";
    detailsDesc.innerText = "Tekshirish, ishlatish yoki birlashtirish uchun buyumni tanlang.";
  }

  // Update Inventory Health Status Display
  const invEkgBox = document.getElementById('inv-ekg-color');
  const invStatusText = document.getElementById('inv-status-text');
  
  invEkgBox.className = 'inv-ekg-display';
  invStatusText.className = 'inv-health-status';
  
  const status = game.player.status;
  invStatusText.innerText = status.toUpperCase();
  invStatusText.classList.add(status);
  
  if (status === 'caution') invEkgBox.classList.add('caution');
  else if (status === 'danger') invEkgBox.classList.add('danger');
}

function handleSlotClick(idx) {
  gameAudio.playMenuMove();

  // If in combining mode
  if (combiningSlotIdx !== null) {
    if (combiningSlotIdx === idx) {
      combiningSlotIdx = null; // cancel
      renderInventoryGrid();
      return;
    }

    const res = game.inventory.combine(combiningSlotIdx, idx);
    combiningSlotIdx = null;
    selectedSlotIdx = null;
    
    if (res) {
      uiHandlers.showDialog(res.message);
    } else {
      uiHandlers.showDialog("Ushbu buyumlarni birlashtirib bo'lmaydi!");
    }
    
    renderInventoryGrid();
    uiHandlers.updateHUD(game);
    return;
  }

  selectedSlotIdx = idx;
  const item = game.inventory.slots[idx];
  
  if (item) {
    // Show actions context dropdown menu next to slot
    const slotEl = document.querySelector(`.inv-slot[data-index="${idx}"]`);
    const rect = slotEl.getBoundingClientRect();
    const containerRect = document.querySelector('.crt-screen').getBoundingClientRect();

    const actionsMenu = document.getElementById('item-actions');
    actionsMenu.style.display = 'flex';
    actionsMenu.style.left = `${rect.left - containerRect.left + 50}px`;
    actionsMenu.style.top = `${rect.top - containerRect.top + 30}px`;
  } else {
    document.getElementById('item-actions').style.display = 'none';
  }

  renderInventoryGrid();
}

// Binds actions context buttons
document.getElementById('action-use').onclick = () => {
  if (selectedSlotIdx === null) return;
  const item = game.inventory.slots[selectedSlotIdx];
  if (!item) return;

  const itemDef = ITEMS[item.id];
  document.getElementById('item-actions').style.display = 'none';

  if (itemDef.type === 'weapon') {
    // Equip weapon
    game.player.equippedWeapon = item.id;
    gameAudio.playMenuSelect();
    uiHandlers.showDialog(`${itemDef.name} quroli jihozlandi (Equipped).`);
    uiHandlers.updateHUD(game);
  } 
  else if (itemDef.type === 'herb') {
    if (game.player.health >= game.player.maxHealth) {
      uiHandlers.showDialog("Sog'ligingiz to'liq. Shifobaxsh o'tdan foydalanishga hojat yo'q.");
    } else {
      // Heal
      if (item.id === 'green_herb') {
        game.player.health = Math.min(100, game.player.health + 40);
      } else if (item.id === 'mixed_herb') {
        game.player.health = 100;
      } else {
        uiHandlers.showDialog("Ushbu o'tni yakka holda ishlatib bo'lmaydi! Uni Green Herb bilan birlashtiring.");
        return;
      }
      
      // Consume
      game.inventory.removeItem(selectedSlotIdx);
      game.healPlayer();
      uiHandlers.showDialog(`${itemDef.name} ishlatildi. Sog'liq tiklandi.`);
    }
  } 
  else {
    uiHandlers.showDialog("Ushbu buyumni bu yerdan to'g'ridan-to'g'ri ishlatib bo'lmaydi.");
  }

  selectedSlotIdx = null;
  renderInventoryGrid();
};

document.getElementById('action-combine').onclick = () => {
  if (selectedSlotIdx === null) return;
  document.getElementById('item-actions').style.display = 'none';
  combiningSlotIdx = selectedSlotIdx;
  uiHandlers.showDialog("Birlashtirish (Combine) uchun ikkinchi buyumni tanlang...");
  renderInventoryGrid();
};

document.getElementById('action-examine').onclick = () => {
  if (selectedSlotIdx === null) return;
  const item = game.inventory.slots[selectedSlotIdx];
  document.getElementById('item-actions').style.display = 'none';
  if (item) {
    uiHandlers.showDialog(ITEMS[item.id].desc);
  }
  selectedSlotIdx = null;
  renderInventoryGrid();
};

// --- ITEM CHEST (BOX) MANAGEMENT ---

function renderChestGrid(gameEngine) {
  const invGrid = document.getElementById('chest-inventory-grid');
  const boxGrid = document.getElementById('chest-box-grid');

  invGrid.innerHTML = '';
  boxGrid.innerHTML = '';

  // 1. Render Left Pane (Inventory)
  for (let i = 0; i < gameEngine.inventory.maxSize; i++) {
    const item = gameEngine.inventory.slots[i];
    const slotDiv = document.createElement('div');
    slotDiv.className = 'inv-slot';
    slotDiv.innerHTML = getChestSlotHTML(item, i);
    invGrid.appendChild(slotDiv);

    if (item) {
      slotDiv.onclick = () => {
        // Move inventory to chest
        gameEngine.inventory.addItemToChest(item.id, item.qty, item.loadedAmmo);
        gameEngine.inventory.removeItem(i, item.qty);
        gameAudio.playMenuSelect();
        renderChestGrid(gameEngine);
      };
    }
  }

  // 2. Render Right Pane (Item Box)
  // Display standard chest slots. Items are appended dynamically, we show 8 slots minimum.
  const displaySize = Math.max(8, gameEngine.inventory.chestSlots.length + 1);
  for (let i = 0; i < displaySize; i++) {
    const item = gameEngine.inventory.chestSlots[i];
    const slotDiv = document.createElement('div');
    slotDiv.className = 'inv-slot';
    slotDiv.innerHTML = getChestSlotHTML(item, i);
    boxGrid.appendChild(slotDiv);

    if (item) {
      slotDiv.onclick = () => {
        // Move chest to inventory
        const added = gameEngine.inventory.addItem(item.id, item.qty, item.loadedAmmo);
        if (added) {
          gameEngine.inventory.removeItemFromChest(i);
          gameAudio.playMenuSelect();
        } else {
          gameAudio.playMenuMove();
          uiHandlers.showDialog("Inventarda bo'sh joy yo'q! Chest buyumini ololmaysiz.");
        }
        renderChestGrid(gameEngine);
      };
    }
  }
}

function getChestSlotHTML(item, idx) {
  if (item) {
    const itemDef = ITEMS[item.id];
    let qtyText = '';
    if (itemDef.type === 'weapon') qtyText = `AMMO: ${item.loadedAmmo}`;
    else if (itemDef.stackable) qtyText = `QTY: ${item.qty}`;
    
    return `
      <div class="inv-slot-item-icon">${itemDef.icon}</div>
      <div class="inv-slot-item-info">
        <span class="inv-slot-item-name">${itemDef.name}</span>
        <span class="inv-slot-item-qty">${qtyText}</span>
      </div>
    `;
  }
  return `<div style="color:#221515; font-size:0.75rem; font-family:'Press Start 2P'; margin-left:10px;">BO'SH</div>`;
}

// --- BOOTSTRAP SYSTEM AND KEYBOARD LISTENERS ---

function toggleInventory() {
  if (gameScreen.classList.contains('active')) {
    game.stop();
    gameScreen.classList.remove('active');
    inventoryScreen.classList.add('active');
    selectedSlotIdx = null;
    combiningSlotIdx = null;
    document.getElementById('item-actions').style.display = 'none';
    renderInventoryGrid();
  } else if (inventoryScreen.classList.contains('active')) {
    inventoryScreen.classList.remove('active');
    gameScreen.classList.add('active');
    game.start();
  }
}

function initEventListeners() {
  // Bind Title Screen mouseovers to sync keyboard navigation index
  const titleButtons = [
    document.getElementById('btn-start'),
    document.getElementById('btn-load'),
    document.getElementById('btn-credits')
  ];
  titleButtons.forEach((btn, idx) => {
    btn.onmouseover = () => {
      if (titleScreen.classList.contains('active')) {
        titleMenuIndex = idx;
        updateTitleMenuVisuals();
      }
    };
  });

  // Bind Game Over Screen mouseovers
  const goButtons = [
    document.getElementById('btn-gameover-load'),
    document.getElementById('btn-gameover-restart')
  ];
  goButtons.forEach((btn, idx) => {
    btn.onmouseover = () => {
      if (gameOverScreen.classList.contains('active')) {
        gameoverMenuIndex = idx;
        updateGameOverMenuVisuals();
      }
    };
  });

  // A. Key press mappings
  window.addEventListener('keydown', (e) => {
    // Title Screen keyboard controls (Arrow keys + Enter)
    if (titleScreen.classList.contains('active')) {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') {
        e.preventDefault();
        titleMenuIndex = (titleMenuIndex - 1 + titleButtons.length) % titleButtons.length;
        gameAudio.playMenuMove();
        updateTitleMenuVisuals();
      }
      if (e.code === 'KeyS' || e.code === 'ArrowDown') {
        e.preventDefault();
        titleMenuIndex = (titleMenuIndex + 1) % titleButtons.length;
        gameAudio.playMenuMove();
        updateTitleMenuVisuals();
      }
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        titleButtons[titleMenuIndex].click();
      }
      return;
    }

    // Game Over Screen keyboard controls
    if (gameOverScreen.classList.contains('active')) {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') {
        e.preventDefault();
        gameoverMenuIndex = (gameoverMenuIndex - 1 + goButtons.length) % goButtons.length;
        gameAudio.playMenuMove();
        updateGameOverMenuVisuals();
      }
      if (e.code === 'KeyS' || e.code === 'ArrowDown') {
        e.preventDefault();
        gameoverMenuIndex = (gameoverMenuIndex + 1) % goButtons.length;
        gameAudio.playMenuMove();
        updateGameOverMenuVisuals();
      }
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        goButtons[gameoverMenuIndex].click();
      }
      return;
    }

    if (game && game.isRunning) {
      game.keys[e.code] = true;

      // Interaction triggers
      if (e.code === 'KeyE' || e.code === 'Space') {
        game.triggerInteraction();
      }

      // Manual reload
      if (e.code === 'KeyR') {
        game.reloadWeaponManual();
      }
    }

    // Toggle Inventory
    if (e.code === 'Tab' || e.code === 'Escape') {
      e.preventDefault();
      if (game && !game.isGameOver && !typewriterScreen.classList.contains('active') && !chestScreen.classList.contains('active')) {
        toggleInventory();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    if (game) {
      game.keys[e.code] = false;
    }
  });

  // B. Mouse coordinate tracking
  window.addEventListener('mousemove', (e) => {
    if (game) {
      game.mouse.x = e.clientX;
      game.mouse.y = e.clientY;
    }
  });

  // C. Shooting triggers
  canvas.addEventListener('mousedown', (e) => {
    if (game && game.isRunning && e.button === 0) {
      game.shootWeapon();
    }
  });

  // D. Dialogue close handler
  dialogOverlay.onclick = () => {
    dialogOverlay.style.display = 'none';
    if (game && !game.isRunning && !inventoryScreen.classList.contains('active') && !typewriterScreen.classList.contains('active') && !chestScreen.classList.contains('active')) {
      game.start(); // unfreeze game after text box closes
    }
  };

  // E. Title screen button clicks
  document.getElementById('btn-start').onclick = () => {
    gameAudio.playMenuSelect();
    titleScreen.classList.remove('active');
    gameScreen.classList.add('active');
    
    // Initialize game
    game = new GameEngine(canvas, uiHandlers);
    game.start();
    uiHandlers.updateHUD(game);
  };

  document.getElementById('btn-load').onclick = () => {
    // Quick load from slot 1
    const saved = localStorage.getItem(`bio_escape_save_0`);
    if (saved) {
      gameAudio.playMenuSelect();
      titleScreen.classList.remove('active');
      gameScreen.classList.add('active');
      
      game = new GameEngine(canvas, uiHandlers);
      game.loadGame(0);
      game.start();
    } else {
      gameAudio.playMenuMove();
      alert("Hali hech qanday saqlangan o'yin (Save) mavjud emas! (Slot 1)");
    }
  };

  document.getElementById('btn-credits').onclick = () => {
    gameAudio.playMenuSelect();
    alert("BIO-ESCAPE v1.0.0\n\nResident Evil survival-horror klassik o'yini ilhomida yaratildi.\n\nDasturchi: Google DeepMind Antigravity AI\nUzbekistan, 2026.");
  };

  // F. Typewriter Close confirm buttons
  document.getElementById('btn-save-confirm').onclick = () => {
    const selectedSlot = document.querySelector('.save-slot.selected');
    if (selectedSlot) {
      const idx = parseInt(selectedSlot.dataset.index);
      
      // Requires ink ribbon!
      const ribbonIdx = game.inventory.slots.findIndex(s => s && s.id === 'ink_ribbon');
      if (ribbonIdx !== -1) {
        // consume 1 ink ribbon
        game.inventory.removeItem(ribbonIdx, 1);
        game.saveGame(idx);
        typewriterScreen.classList.remove('active');
        gameScreen.classList.add('active');
        game.start();
        uiHandlers.updateHUD(game);
        uiHandlers.showDialog("Progress yozildi (Saved)!");
      } else {
        gameAudio.playMenuMove();
        uiHandlers.showDialog("Inventaringizda Ink Ribbon topilmadi! O'yinni saqlab bo'lmaydi.");
      }
    }
  };

  document.getElementById('btn-save-cancel').onclick = () => {
    gameAudio.playMenuMove();
    typewriterScreen.classList.remove('active');
    gameScreen.classList.add('active');
    game.start();
  };

  // G. Chest box Screen close action
  chestScreen.onclick = (e) => {
    // Close when clicking outside panels
    if (e.target === chestScreen) {
      chestScreen.classList.remove('active');
      gameScreen.classList.add('active');
      game.start();
      uiHandlers.updateHUD(game);
    }
  };

  // H. Game Over options
  document.getElementById('btn-gameover-load').onclick = () => {
    const saved = localStorage.getItem(`bio_escape_save_0`);
    if (saved) {
      gameOverScreen.classList.remove('active');
      gameScreen.classList.add('active');
      
      game = new GameEngine(canvas, uiHandlers);
      game.loadGame(0);
      game.start();
    } else {
      alert("Hali hech qanday saqlangan o'yin topilmadi! O'yin qaytadan boshlanadi.");
      window.location.reload();
    }
  };

  document.getElementById('btn-gameover-restart').onclick = () => {
    window.location.reload();
  };
}

// Bootstrap initial load
window.onload = () => {
  initEventListeners();
};
