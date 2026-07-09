// Core Game Engine, Entities, Map, and Collision Physics for Bio-Escape
import { gameAudio } from './audio.js';
import { LightingEngine } from './lighting.js';
import { InventoryManager, ITEMS } from './inventory.js';

export class GameEngine {
  constructor(canvas, uiHandlers) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ui = uiHandlers;
    
    this.lighting = new LightingEngine();
    this.inventory = new InventoryManager(8);
    
    // Core game state
    this.isRunning = false;
    this.isGameOver = false;
    this.isEscaped = false;
    
    // Player definition
    this.player = {
      x: 150,
      y: 350,
      radius: 14,
      angle: 0,
      health: 100,
      maxHealth: 100,
      equippedWeapon: 'handgun', // or 'shotgun'
      isAiming: false,
      lastShotTime: 0,
      invulnerableTimer: 0,
      status: 'fine' // fine, caution, danger, dead
    };
    
    // Keyboard inputs
    this.keys = {};
    this.mouse = { x: 0, y: 0 };
    
    // Bullet tracer trail lists
    this.tracers = [];
    this.particles = [];
    this.bloodSplats = []; // room-bound splatters
    
    // Active Room Index
    this.currentRoomIndex = 0; // 0: Corridor, 1: Save Room, 2: Lab, 3: Elevator Hall
    this.rooms = [];
    
    // Puzzle states
    this.labPowerCode = []; // puzzle combination sequence
    this.labPowerRestored = false;
    
    // Interactive state
    this.activeInteraction = null;
    this.currentChestItem = null;
    
    this.initMap();
    this.initPlayerStartingInventory();
  }

  // --- INITIALIZATIONS ---

  initPlayerStartingInventory() {
    this.inventory.slots = Array(8).fill(null);
    this.inventory.chestSlots = [];
    
    // Handgun starts with 15 rounds loaded
    this.inventory.addItem('handgun', 1, 15);
    this.inventory.addItem('handgun_ammo', 15);
    this.inventory.addItem('green_herb', 1);
    this.inventory.addItem('ink_ribbon', 2);
  }

  initMap() {
    // 0. WARD CORRIDOR
    const room0 = {
      name: "WARD CORRIDOR",
      width: 1008,
      height: 748,
      walls: [
        // Boundaries
        { x1: 50, y1: 50, x2: 958, y2: 50 },
        { x1: 958, y1: 50, x2: 958, y2: 698 },
        { x1: 958, y1: 698, x2: 50, y2: 698 },
        { x1: 50, y1: 698, x2: 50, y2: 50 },
        // Interior partitions forming narrow corridors
        { x1: 300, y1: 50, x2: 300, y2: 520 },
        { x1: 300, y1: 520, x2: 700, y2: 520 },
        { x1: 700, y1: 220, x2: 700, y2: 698 }
      ],
      doors: [
        // To Save Room
        { x: 300, y: 440, w: 20, h: 60, targetRoom: 1, spawnX: 80, spawnY: 250, locked: false, prompt: "Save Room eshigi" },
        // To Lab
        { x: 700, y: 300, w: 20, h: 60, targetRoom: 2, spawnX: 720, spawnY: 300, locked: true, keyItem: 'lab_keycard', prompt: "Laboratoriya eshigi. Qulflangan." },
        // To Elevator Room
        { x: 50, y: 320, w: 20, h: 60, targetRoom: 3, spawnX: 620, spawnY: 350, locked: false, prompt: "Lift zaliga eshik" }
      ],
      items: [
        { x: 200, y: 150, type: 'ink_ribbon', qty: 1, name: "Ink Ribbon", collected: false },
        { x: 800, y: 600, type: 'green_herb', qty: 1, name: "Green Herb", collected: false }
      ],
      zombies: [
        { id: 101, x: 220, y: 450, vx: 0, vy: 0, radius: 14, hp: 45, maxHp: 45, state: 'idle', speed: 0.75, angle: 0, timer: 0, hitFlash: 0 },
        { id: 102, x: 500, y: 600, vx: 0, vy: 0, radius: 14, hp: 45, maxHp: 45, state: 'idle', speed: 0.75, angle: 0, timer: 0, hitFlash: 0 },
        { id: 103, x: 850, y: 150, vx: 0, vy: 0, radius: 14, hp: 45, maxHp: 45, state: 'idle', speed: 0.75, angle: 0, timer: 0, hitFlash: 0 }
      ],
      blood: [
        { x: 210, y: 440, r: 25 },
        { x: 820, y: 160, r: 18 }
      ],
      interactives: []
    };

    // 1. SAVE ROOM (Xavfsiz Xona)
    const room1 = {
      name: "SAVE ROOM",
      width: 1008,
      height: 748,
      walls: [
        { x1: 50, y1: 50, x2: 958, y2: 50 },
        { x1: 958, y1: 50, x2: 958, y2: 698 },
        { x1: 958, y1: 698, x2: 50, y2: 698 },
        { x1: 50, y1: 698, x2: 50, y2: 50 }
      ],
      doors: [
        { x: 50, y: 220, w: 20, h: 60, targetRoom: 0, spawnX: 250, spawnY: 470, locked: false, prompt: "Koridor eshigi" }
      ],
      items: [
        { x: 800, y: 150, type: 'red_herb', qty: 1, name: "Red Herb", collected: false },
        { x: 250, y: 550, type: 'handgun_ammo', qty: 15, name: "Handgun Ammo", collected: false }
      ],
      zombies: [], // absolute safety
      blood: [],
      interactives: [
        { x: 500, y: 200, w: 60, h: 40, type: 'typewriter', prompt: "[E] Yozuv mashinkasidan foydalanish" },
        { x: 620, y: 200, w: 60, h: 40, type: 'chest', prompt: "[E] Buyumlar qutisini ochish" },
        { x: 150, y: 150, w: 50, h: 50, type: 'diary', prompt: "[E] Olim kundaligini o'qish", text: "DIARY OF SCIENTIST:\n\n7-Iyul, 2026. Tajriba nazoratdan chiqdi. T-Virus havo orqali tarqalmoqda. Eshiklar bloklandi. Shotgun qurolini shkafda qulflab qo'ydim, uni olish uchun ko'k emblem kerak. Lift kalitini esa server xonasidagi generatorda saqlayapman. Kombinatsiyani unutmang: 1 -> 3 -> 2..." }
      ]
    };

    // 2. RESEARCH LAB (Laboratoriya)
    const room2 = {
      name: "RESEARCH LAB",
      width: 1008,
      height: 748,
      walls: [
        { x1: 50, y1: 50, x2: 958, y2: 50 },
        { x1: 958, y1: 50, x2: 958, y2: 698 },
        { x1: 958, y1: 698, x2: 50, y2: 698 },
        { x1: 50, y1: 698, x2: 50, y2: 50 },
        // Middle science tables
        { x1: 250, y1: 200, x2: 750, y2: 200 },
        { x1: 250, y1: 200, x2: 250, y2: 450 },
        { x1: 250, y1: 450, x2: 750, y2: 450 }
      ],
      doors: [
        { x: 958, y: 300, w: 20, h: 60, targetRoom: 0, spawnX: 680, spawnY: 330, locked: false, prompt: "Koridor eshigi" }
      ],
      items: [
        { x: 150, y: 150, type: 'lab_keycard', qty: 1, name: "Lab Keycard", collected: false },
        { x: 500, y: 320, type: 'shotgun_ammo', qty: 6, name: "Shotgun Ammo", collected: false }
      ],
      zombies: [
        { id: 201, x: 300, y: 320, vx: 0, vy: 0, radius: 14, hp: 45, maxHp: 45, state: 'idle', speed: 0.75, angle: 0, timer: 0, hitFlash: 0 },
        { id: 202, x: 600, y: 320, vx: 0, vy: 0, radius: 14, hp: 45, maxHp: 45, state: 'idle', speed: 0.75, angle: 0, timer: 0, hitFlash: 0 }
      ],
      blood: [
        { x: 450, y: 300, r: 35 }
      ],
      interactives: [
        { x: 850, y: 150, w: 50, h: 50, type: 'shotgun_cabinet', prompt: "[E] Qurol shkafi (Shotgun)", text: "Shkafda mustahkam Shotgun quroli osilib turibdi. Uni ochish uchun mos keladigan ko'k emebla (Blue Emblem) qo'yish kerak bo'shliqqa." },
        { x: 150, y: 600, w: 80, h: 40, type: 'server_rack', prompt: "[E] Boshqaruv paneli (Puzzle)" }
      ]
    };

    // 3. ELEVATOR HALL (Lift Zali)
    const room3 = {
      name: "ELEVATOR HALL",
      width: 1008,
      height: 748,
      walls: [
        { x1: 50, y1: 50, x2: 958, y2: 50 },
        { x1: 958, y1: 50, x2: 958, y2: 698 },
        { x1: 958, y1: 698, x2: 50, y2: 698 },
        { x1: 50, y1: 698, x2: 50, y2: 50 },
        // Decorative pillars
        { x1: 300, y1: 200, x2: 360, y2: 200 },
        { x1: 300, y1: 200, x2: 300, y2: 260 },
        { x1: 360, y1: 200, x2: 360, y2: 260 },
        { x1: 300, y1: 260, x2: 360, y2: 260 },
        
        { x1: 300, y1: 480, x2: 360, y2: 480 },
        { x1: 300, y1: 480, x2: 300, y2: 540 },
        { x1: 360, y1: 480, x2: 360, y2: 540 },
        { x1: 300, y1: 540, x2: 360, y2: 540 }
      ],
      doors: [
        { x: 958, y: 320, w: 20, h: 60, targetRoom: 0, spawnX: 80, spawnY: 350, locked: false, prompt: "Koridorga chiqish" }
      ],
      items: [
        { x: 800, y: 150, type: 'blue_emblem', qty: 1, name: "Blue Emblem", collected: false }
      ],
      zombies: [
        // The Boss zombie! Harder to kill, larger size
        { id: 301, x: 250, y: 350, vx: 0, vy: 0, radius: 24, hp: 120, maxHp: 120, state: 'idle', speed: 1.1, angle: 0, timer: 0, hitFlash: 0, isBoss: true }
      ],
      blood: [
        { x: 250, y: 350, r: 45 }
      ],
      interactives: [
        { x: 500, y: 80, w: 100, h: 50, type: 'elevator', prompt: "[E] Bosh eshqitish liftini yoqish", text: "Asosiy lift kabi ko'rinadi. Lekin quvvat yetishmayapti yoki u qulflangan." }
      ]
    };

    this.rooms = [room0, room1, room2, room3];
  }

  // --- GAMEPLAY CONTROL ---

  start() {
    this.isRunning = true;
    this.isGameOver = false;
    this.isEscaped = false;
    
    gameAudio.init();
    
    // Choose appropriate music theme
    if (this.currentRoomIndex === 1) {
      gameAudio.startSaveRoomMusic();
    } else {
      gameAudio.startAmbient();
    }
    
    gameAudio.startHeartbeat(this.player.status);
    
    this.run();
  }

  stop() {
    this.isRunning = false;
    gameAudio.stopAmbient();
    gameAudio.stopSaveRoomMusic();
    gameAudio.stopHeartbeat();
  }

  die() {
    this.player.health = 0;
    this.player.status = 'dead';
    this.stop();
    this.isGameOver = true;
    this.ui.showGameOver();
  }

  escape() {
    this.stop();
    this.isEscaped = true;
    this.ui.showEscapeScreen();
  }

  // Save game to localStorage
  saveGame(slotIndex) {
    const saveData = {
      player: {
        health: this.player.health,
        status: this.player.status,
        equippedWeapon: this.player.equippedWeapon,
        x: this.player.x,
        y: this.player.y,
        angle: this.player.angle
      },
      inventory: this.inventory.save(),
      currentRoomIndex: this.currentRoomIndex,
      labPowerRestored: this.labPowerRestored,
      // Map items collected / zombies dead
      roomData: this.rooms.map(room => ({
        items: room.items.map(i => ({ collected: i.collected })),
        zombies: room.zombies.map(z => ({ hp: z.hp, x: z.x, y: z.y }))
      })),
      timestamp: new Date().toLocaleString()
    };
    
    localStorage.setItem(`bio_escape_save_${slotIndex}`, JSON.stringify(saveData));
    gameAudio.playTypewriterBell();
  }

  // Load game from localStorage
  loadGame(slotIndex) {
    const saved = localStorage.getItem(`bio_escape_save_${slotIndex}`);
    if (!saved) return false;

    try {
      const data = JSON.parse(saved);
      
      this.player.health = data.player.health;
      this.player.status = data.player.status;
      this.player.equippedWeapon = data.player.equippedWeapon;
      this.player.x = data.player.x;
      this.player.y = data.player.y;
      this.player.angle = data.player.angle;
      
      this.inventory.load(data.inventory);
      this.currentRoomIndex = data.currentRoomIndex;
      this.labPowerRestored = data.labPowerRestored;
      
      // Restore room state
      data.roomData.forEach((roomState, rIdx) => {
        const room = this.rooms[rIdx];
        if (room) {
          roomState.items.forEach((itemState, iIdx) => {
            if (room.items[iIdx]) room.items[iIdx].collected = itemState.collected;
          });
          
          // Re-populate and filter dead zombies
          room.zombies = room.zombies.map((origZ, zIdx) => {
            const savedZ = roomState.zombies[zIdx];
            if (savedZ) {
              origZ.hp = savedZ.hp;
              origZ.x = savedZ.x;
              origZ.y = savedZ.y;
            }
            return origZ;
          }).filter(z => z.hp > 0);
        }
      });

      this.isGameOver = false;
      this.isEscaped = false;
      
      // Update UI
      this.ui.updateHUD(this);
      
      return true;
    } catch (e) {
      console.error("Savegame loading error:", e);
      return false;
    }
  }

  // --- PHYSICS & COLLISIONS ---

  // Check collision of player/zombie with line walls
  resolveCollisions(entity) {
    const room = this.rooms[this.currentRoomIndex];
    if (!room) return;

    for (const wall of room.walls) {
      // Bounding box distance test
      const x1 = wall.x1;
      const y1 = wall.y1;
      const x2 = wall.x2;
      const y2 = wall.y2;

      // Project entity coordinates onto wall vector segment
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lengthSq = dx * dx + dy * dy;

      if (lengthSq === 0) continue;

      // Vector from wall start to entity center
      const ex = entity.x - x1;
      const ey = entity.y - y1;

      // Dot product projection
      let t = (ex * dx + ey * dy) / lengthSq;
      t = Math.max(0, Math.min(1, t)); // clamp to line segment boundaries

      // Closest coordinates on segment
      const cx = x1 + t * dx;
      const cy = y1 + t * dy;

      const distVecX = entity.x - cx;
      const distVecY = entity.y - cy;
      const dist = Math.sqrt(distVecX * distVecX + distVecY * distVecY);

      if (dist < entity.radius) {
        // Collision detected! Push back out
        const overlap = entity.radius - dist;
        const pushX = dist === 0 ? 1 : distVecX / dist;
        const pushY = dist === 0 ? 0 : distVecY / dist;

        entity.x += pushX * overlap;
        entity.y += pushY * overlap;
      }
    }
  }

  // Entity to Entity (Circle-Circle) push back
  resolveEntityCollisions() {
    const room = this.rooms[this.currentRoomIndex];
    if (!room) return;

    const entities = [this.player, ...room.zombies];
    
    for (let i = 0; i < entities.length; i++) {
      for (let j = i + 1; j < entities.length; j++) {
        const e1 = entities[i];
        const e2 = entities[j];
        
        const dx = e2.x - e1.x;
        const dy = e2.y - e1.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        const minDist = e1.radius + e2.radius;
        
        if (dist < minDist) {
          const overlap = minDist - dist;
          const pushX = dist === 0 ? 1 : dx / dist;
          const pushY = dist === 0 ? 0 : dy / dist;
          
          // Distribute pushing force based on weight (e.g. boss is heavier, doesn't move)
          const weight1 = e1.isBoss ? 0.9 : 0.5;
          const weight2 = e2.isBoss ? 0.9 : 0.5;
          
          e1.x -= pushX * overlap * (1 - weight1);
          e1.y -= pushY * overlap * (1 - weight1);
          e2.x += pushX * overlap * (1 - weight2);
          e2.y += pushY * overlap * (1 - weight2);
        }
      }
    }
  }

  // --- ACTIONS & INTERACTION ---

  // Check if player is near interactive objects/doors
  checkInteractions() {
    const room = this.rooms[this.currentRoomIndex];
    if (!room) return;

    this.activeInteraction = null;

    // A. Check doors
    for (const door of room.doors) {
      // Rectangular box collision check for ease of doors
      if (
        this.player.x > door.x - 25 &&
        this.player.x < door.x + door.w + 25 &&
        this.player.y > door.y - 25 &&
        this.player.y < door.y + door.h + 25
      ) {
        this.activeInteraction = { type: 'door', data: door };
        this.ui.showInteractionPrompt(door.prompt);
        return;
      }
    }

    // B. Check interactive objects
    for (const obj of room.interactives) {
      if (
        this.player.x > obj.x - 30 &&
        this.player.x < obj.x + obj.w + 30 &&
        this.player.y > obj.y - 30 &&
        this.player.y < obj.y + obj.h + 30
      ) {
        this.activeInteraction = { type: obj.type, data: obj };
        this.ui.showInteractionPrompt(obj.prompt || `[E] To interact`);
        return;
      }
    }

    // C. Check items on ground
    for (const item of room.items) {
      if (!item.collected) {
        const dist = Math.sqrt((item.x - this.player.x)**2 + (item.y - this.player.y)**2);
        if (dist < 30) {
          this.activeInteraction = { type: 'item', data: item };
          this.ui.showInteractionPrompt(`[E] ${item.name} qurol/dori olish`);
          return;
        }
      }
    }

    this.ui.hideInteractionPrompt();
  }

  triggerInteraction() {
    if (!this.activeInteraction) return;

    const type = this.activeInteraction.type;
    const data = this.activeInteraction.data;

    if (type === 'door') {
      if (data.locked) {
        // Check if player has the correct keycard in inventory
        const keySlotIdx = this.inventory.slots.findIndex(s => s && s.id === data.keyItem);
        if (keySlotIdx !== -1) {
          data.locked = false;
          gameAudio.playMenuSelect();
          this.ui.showDialog(`Eshik ochildi. Qulfni ochish uchun ${ITEMS[data.keyItem].name} ishlatildi.`);
        } else {
          gameAudio.playMenuMove();
          this.ui.showDialog(`Eshik mustahkam qulflangan. Kirish uchun maxsus kalit/karta kerak.`);
        }
      } else {
        // Pass through door!
        this.transitionRoom(data.targetRoom, data.spawnX, data.spawnY);
      }
    } 
    else if (type === 'item') {
      const added = this.inventory.addItem(data.type, data.qty);
      if (added) {
        data.collected = true;
        gameAudio.playMenuSelect();
        this.ui.showDialog(`Buyum olindi: ${data.name} x${data.qty}.`);
        this.ui.updateHUD(this);
      } else {
        gameAudio.playMenuMove();
        this.ui.showDialog("Inventaringiz to'lib ketgan! Joy bo'shating.");
      }
    } 
    else if (type === 'typewriter') {
      // Open typewriter screen
      this.ui.showTypewriter(this);
    } 
    else if (type === 'chest') {
      // Open chest storage
      this.ui.showChest(this);
    } 
    else if (type === 'diary' || type === 'shotgun_cabinet') {
      this.ui.showDialog(data.text);
      if (type === 'shotgun_cabinet') {
        // Check if we can unlock with Blue Emblem
        const emblemIdx = this.inventory.slots.findIndex(s => s && s.id === 'blue_emblem');
        if (emblemIdx !== -1) {
          this.inventory.slots[emblemIdx] = null; // consume
          // Give Shotgun!
          this.inventory.addItem('shotgun', 1, 6);
          this.inventory.addItem('shotgun_ammo', 6);
          // Remove cabinet interactive, replace with text
          data.text = "Qurol shkafi ochiq. Shotgun olindi.";
          data.prompt = "[E] Bo'sh qurol shkafi";
          gameAudio.playMenuSelect();
          this.ui.showDialog("Burgut shaklidagi ko'k emblem o'rnatildi. Shkaf shishasi ochildi! Shotgun va o'qlar olindi!");
          this.ui.updateHUD(this);
        }
      }
    } 
    else if (type === 'server_rack') {
      if (this.labPowerRestored) {
        this.ui.showDialog("Laboratoriya quvvat tizimi barqaror holatda ishlayapti.");
      } else {
        // Restores generator sequence
        this.ui.showDialog("Restoration Panel. Server quvvatini yoqish uchun tugmalarni bosing. Qizil sveto-diodlar o'chyapti.");
        this.triggerServerRackPuzzle();
      }
    } 
    else if (type === 'elevator') {
      if (this.labPowerRestored) {
        // Needs Elevator key to escape
        const keyIdx = this.inventory.slots.findIndex(s => s && s.id === 'elevator_key');
        if (keyIdx !== -1) {
          this.escape();
        } else {
          this.ui.showDialog("Quvvat bor. Lift eshigi ochilishi uchun asosiy lift kaliti (Elevator Key) kerak.");
        }
      } else {
        this.ui.showDialog("Lift to'liq quvvatsizlangan. Laboratoriya xonasidagi server generatorini ishga tushiring.");
      }
    }
  }

  // Room transitioning
  transitionRoom(targetRoomIdx, spawnX, spawnY) {
    this.stop();
    
    // Trigger transition overlay fade
    const overlay = document.getElementById('door-transition');
    const label = overlay.querySelector('.door-transition-text');
    label.innerText = this.rooms[targetRoomIdx].name;
    
    overlay.style.opacity = '1';
    gameAudio.playDoorOpen();

    setTimeout(() => {
      this.currentRoomIndex = targetRoomIdx;
      this.player.x = spawnX;
      this.player.y = spawnY;
      
      // Clean tracers
      this.tracers = [];
      this.particles = [];
      
      // Save Room has calming music, others have spooky ambient
      this.start();
      
      overlay.style.opacity = '0';
      
      // Update UI title room
      document.getElementById('hud-room-name').innerText = this.rooms[targetRoomIdx].name;
      this.ui.updateHUD(this);
    }, 1000);
  }

  // Mini button puzzle on server rack
  triggerServerRackPuzzle() {
    // Show buttons overlay or simple selection text
    const btnPressed = prompt("Kalit raqamini kiriting (1, 2 yoki 3):");
    if (btnPressed === '1' || btnPressed === '2' || btnPressed === '3') {
      const num = parseInt(btnPressed);
      this.labPowerCode.push(num);
      gameAudio.playTypewriterKey();

      // Check code
      if (this.labPowerCode.length === 3) {
        const codeStr = this.labPowerCode.join('');
        if (codeStr === '132') {
          this.labPowerRestored = true;
          gameAudio.playHeal();
          this.ui.showDialog("Ulanish tiklandi! Generatordan baland shovqin eshitildi. Lift zali quvvat bilan ta'minlandi! Generator ostidagi seyfdan Elevator Key topildi va inventaringizga qo'shildi.");
          this.inventory.addItem('elevator_key', 1);
          this.ui.updateHUD(this);
        } else {
          this.labPowerCode = []; // reset
          gameAudio.playMenuMove();
          this.ui.showDialog("Tizimda xatolik. Qizil sveto-diodlar yana yondi. Kombinatsiya noto'g'ri terildi.");
        }
      } else {
        this.ui.showDialog(`Tugma ${num} bosildi. Qolgan bosishlar soni: ${3 - this.labPowerCode.length}`);
      }
    }
  }

  // --- COMBAT & WEAPON FIRE ---

  shootWeapon() {
    if (this.player.status === 'dead') return;
    
    const weaponId = this.player.equippedWeapon;
    const weaponSlot = this.inventory.slots.find(s => s && s.id === weaponId);
    
    if (!weaponSlot) {
      this.ui.showDialog("Sizda qurol tanlanmagan!");
      return;
    }

    if (weaponSlot.loadedAmmo <= 0) {
      gameAudio.playMenuMove();
      this.ui.showDialog("O'q qolmadi! Qurolni o'qlash uchun [R] bosing.");
      return;
    }

    const now = Date.now();
    const rate = weaponId === 'shotgun' ? 1200 : 450; // cooldown ms
    if (now - this.player.lastShotTime < rate) return; // on cooldown
    
    this.player.lastShotTime = now;
    weaponSlot.loadedAmmo--;
    this.ui.updateHUD(this);

    // Alert all zombies in room! Gunshots are extremely loud.
    const room = this.rooms[this.currentRoomIndex];
    if (room) {
      room.zombies.forEach(z => {
        if (z.state === 'idle') {
          z.state = 'chasing';
        }
      });
    }

    // Trigger Gun SFX
    if (weaponId === 'shotgun') {
      gameAudio.playShotgun();
      this.fireShotgun();
    } else {
      gameAudio.playGunshot();
      this.firePistol();
    }
  }

  firePistol() {
    const pAngle = this.player.angle;
    const bulletDist = 500;
    
    // Add tracer trail
    const startX = this.player.x + Math.cos(pAngle) * 15;
    const startY = this.player.y + Math.sin(pAngle) * 15;
    
    // Calculate bullet collision point (raycast)
    let endX = this.player.x + Math.cos(pAngle) * bulletDist;
    let endY = this.player.y + Math.sin(pAngle) * bulletDist;
    
    let closestT = bulletDist;
    let hitObject = null;
    let hitZombie = null;

    const room = this.rooms[this.currentRoomIndex];
    if (!room) return;

    // A. Intersect with walls
    for (const wall of room.walls) {
      const intersect = this.lighting.getIntersection(startX, startY, pAngle, wall);
      if (intersect && intersect.param < closestT) {
        closestT = intersect.param;
        endX = intersect.x;
        endY = intersect.y;
        hitObject = 'wall';
      }
    }

    // B. Intersect with zombies (circle hitboxes)
    for (const z of room.zombies) {
      if (z.hp <= 0) continue;
      
      // Circle line intersection
      const dx = z.x - startX;
      const dy = z.y - startY;
      const tProj = dx * Math.cos(pAngle) + dy * Math.sin(pAngle);
      
      if (tProj > 0 && tProj < closestT) {
        // closest point on line to circle
        const cx = startX + tProj * Math.cos(pAngle);
        const cy = startY + tProj * Math.sin(pAngle);
        
        const dist = Math.sqrt((z.x - cx)**2 + (z.y - cy)**2);
        if (dist < z.radius) {
          closestT = tProj;
          endX = cx;
          endY = cy;
          hitObject = 'zombie';
          hitZombie = z;
        }
      }
    }

    this.tracers.push({
      x1: startX,
      y1: startY,
      x2: endX,
      y2: endY,
      life: 0.1, // lasts 100ms
      color: 'rgba(255, 230, 100, 0.8)'
    });

    // Create hit sparks/particles
    this.createSparks(endX, endY, hitObject === 'zombie' ? 'rgba(255,0,0,0.8)' : '#ffe664');

    if (hitZombie) {
      this.damageZombie(hitZombie, 15);
    }
  }

  fireShotgun() {
    const pAngle = this.player.angle;
    const numPellets = 5;
    const spread = 0.16; // spread angle (~9 degrees)
    const bulletDist = 200; // shotgun has shorter range

    const startX = this.player.x + Math.cos(pAngle) * 18;
    const startY = this.player.y + Math.sin(pAngle) * 18;

    const room = this.rooms[this.currentRoomIndex];
    if (!room) return;

    for (let i = 0; i < numPellets; i++) {
      const pAngleOffset = pAngle + (Math.random() * spread - spread / 2);
      
      let endX = this.player.x + Math.cos(pAngleOffset) * bulletDist;
      let endY = this.player.y + Math.sin(pAngleOffset) * bulletDist;
      
      let closestT = bulletDist;
      let hitObject = null;
      let hitZombie = null;

      // Intersect with walls
      for (const wall of room.walls) {
        const intersect = this.lighting.getIntersection(startX, startY, pAngleOffset, wall);
        if (intersect && intersect.param < closestT) {
          closestT = intersect.param;
          endX = intersect.x;
          endY = intersect.y;
          hitObject = 'wall';
        }
      }

      // Intersect with zombies
      for (const z of room.zombies) {
        if (z.hp <= 0) continue;
        
        const dx = z.x - startX;
        const dy = z.y - startY;
        const tProj = dx * Math.cos(pAngleOffset) + dy * Math.sin(pAngleOffset);
        
        if (tProj > 0 && tProj < closestT) {
          const cx = startX + tProj * Math.cos(pAngleOffset);
          const cy = startY + tProj * Math.sin(pAngleOffset);
          
          const dist = Math.sqrt((z.x - cx)**2 + (z.y - cy)**2);
          if (dist < z.radius) {
            closestT = tProj;
            endX = cx;
            endY = cy;
            hitObject = 'zombie';
            hitZombie = z;
          }
        }
      }

      this.tracers.push({
        x1: startX,
        y1: startY,
        x2: endX,
        y2: endY,
        life: 0.12,
        color: 'rgba(255, 180, 50, 0.6)'
      });

      this.createSparks(endX, endY, hitObject === 'zombie' ? 'rgba(255,0,0,0.8)' : '#ffe664');

      if (hitZombie) {
        // Close range dealing full/more damage
        const damage = Math.round(30 * (1 - closestT / bulletDist));
        this.damageZombie(hitZombie, Math.max(10, damage));
      }
    }
  }

  damageZombie(zombie, amt) {
    zombie.hp -= amt;
    zombie.hitFlash = 5; // flash red for 5 frames
    zombie.state = 'chasing'; // wake up if sleeping
    gameAudio.playZombieBite(); // fleshy hit impact

    if (zombie.hp <= 0) {
      // Spawn permanent blood splat at zombie corpse location
      this.bloodSplats.push({ x: zombie.x, y: zombie.y, r: zombie.radius * 1.5 });
      
      // Remove zombie from active list
      const room = this.rooms[this.currentRoomIndex];
      room.zombies = room.zombies.filter(z => z.id !== zombie.id);
    }
  }

  damagePlayer(amt) {
    if (this.player.invulnerableTimer > 0 || this.player.status === 'dead') return;

    this.player.health -= amt;
    this.player.invulnerableTimer = 45; // 45 frames of safety

    // Screen flash red
    this.canvas.style.filter = 'contrast(2) sepia(0.8) hue-rotate(320deg)';
    setTimeout(() => {
      this.canvas.style.filter = '';
    }, 150);

    // Recalculate status and EKG speeds
    const prevStatus = this.player.status;
    if (this.player.health > 70) this.player.status = 'fine';
    else if (this.player.health > 30) this.player.status = 'caution';
    else if (this.player.health > 0) this.player.status = 'danger';
    else this.player.status = 'dead';

    this.ui.updateHUD(this);

    if (prevStatus !== this.player.status) {
      gameAudio.startHeartbeat(this.player.status);
    }

    if (this.player.status === 'dead') {
      this.die();
    }
  }

  healPlayer() {
    this.player.health = 100;
    this.player.status = 'fine';
    gameAudio.playHeal();
    gameAudio.startHeartbeat(this.player.status);
    this.ui.updateHUD(this);
  }

  reloadWeaponManual() {
    const weaponId = this.player.equippedWeapon;
    const weaponSlot = this.inventory.slots.find(s => s && s.id === weaponId);
    if (!weaponSlot) return;

    const ammoType = ITEMS[weaponId].ammoType;
    const ammoSlotIdx = this.inventory.slots.findIndex(s => s && s.id === ammoType);

    if (ammoSlotIdx === -1) {
      this.ui.showDialog(`Inventarda ${ITEMS[ammoType].name} o'qlari topilmadi!`);
      return;
    }

    const res = this.inventory.reloadWeaponSlot(
      this.inventory.slots.indexOf(weaponSlot),
      ammoSlotIdx
    );

    if (res.success) {
      if (weaponId === 'shotgun') {
        gameAudio.playShotgunPump();
      } else {
        gameAudio.playMenuSelect();
      }
      this.ui.showDialog(res.message);
      this.ui.updateHUD(this);
    } else {
      this.ui.showDialog(res.message);
    }
  }

  // --- ENGINE UPDATE LOOPS ---

  update(dt) {
    if (!this.isRunning) return;

    const room = this.rooms[this.currentRoomIndex];
    if (!room) return;

    // 1. Invulnerable countdown
    if (this.player.invulnerableTimer > 0) {
      this.player.invulnerableTimer--;
    }

    // 2. Player movements
    let moveSpeed = 2.2;
    if (this.player.status === 'caution') moveSpeed = 1.5;
    if (this.player.status === 'danger') moveSpeed = 0.85; // limping

    let vx = 0;
    let vy = 0;

    if (this.keys['KeyW'] || this.keys['ArrowUp']) vy = -1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) vy = 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) vx = -1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) vx = 1;

    // Diagonal speed normalize
    if (vx !== 0 && vy !== 0) {
      vx *= 0.7071;
      vy *= 0.7071;
    }

    this.player.x += vx * moveSpeed;
    this.player.y += vy * moveSpeed;

    // Boundaries hard limit
    this.player.x = Math.max(50 + this.player.radius, Math.min(room.width - 50 - this.player.radius, this.player.x));
    this.player.y = Math.max(50 + this.player.radius, Math.min(room.height - 50 - this.player.radius, this.player.y));

    // Aim angle following mouse
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    
    const mouseCanvasX = (this.mouse.x - rect.left) * scaleX;
    const mouseCanvasY = (this.mouse.y - rect.top) * scaleY;

    this.player.angle = Math.atan2(mouseCanvasY - this.player.y, mouseCanvasX - this.player.x);

    // Resolve wall collisions for player
    this.resolveCollisions(this.player);

    // 3. Zombie behavior (AI pathfinding / behavior)
    room.zombies.forEach(z => {
      if (z.hitFlash > 0) z.hitFlash--;

      // Distance to player
      const dx = this.player.x - z.x;
      const dy = this.player.y - z.y;
      const dist = Math.sqrt(dx*dx + dy*dy);

      // Check if illuminated by player flashlight, alert them
      const isLit = this.lighting.isLit(z.x, z.y, this.player.x, this.player.y, this.player.angle, room.walls);
      
      if (z.state === 'idle') {
        // Wandering randomly
        z.timer += dt;
        if (z.timer > 3.0) {
          z.timer = 0;
          z.vx = Math.random() * 2 - 1;
          z.vy = Math.random() * 2 - 1;
          
          // Normalize
          const len = Math.sqrt(z.vx*z.vx + z.vy*z.vy);
          if (len > 0) {
            z.vx /= len;
            z.vy /= len;
          }
          z.angle = Math.atan2(z.vy, z.vx);

          // Occasional low ambient groan
          if (Math.random() > 0.6) {
            gameAudio.playZombieGroan();
          }
        }

        // Apply wandering move
        z.x += z.vx * z.speed * 0.5;
        z.y += z.vy * z.speed * 0.5;

        // Wake up triggers: player too close or visible in light
        if (dist < 130 || isLit) {
          z.state = 'chasing';
          gameAudio.playZombieGroan();
        }
      } 
      else if (z.state === 'chasing') {
        // Rotate towards player
        z.angle = Math.atan2(dy, dx);
        
        // Move towards player
        z.x += Math.cos(z.angle) * z.speed;
        z.y += Math.sin(z.angle) * z.speed;

        // Give up chasing if player runs too far into dark
        if (dist > 350 && !isLit && Math.random() > 0.99) {
          z.state = 'idle';
          z.vx = 0;
          z.vy = 0;
        }

        // Zombie attack trigger
        if (dist < 28) {
          this.damagePlayer(z.isBoss ? 35 : 20);
          gameAudio.playZombieBite();
        }
      }

      // Hard limits and wall collisions
      z.x = Math.max(50 + z.radius, Math.min(room.width - 50 - z.radius, z.x));
      z.y = Math.max(50 + z.radius, Math.min(room.height - 50 - z.radius, z.y));
      
      this.resolveCollisions(z);
    });

    // 4. Resolve entity overlapping
    this.resolveEntityCollisions();

    // 5. Update interactions availability
    this.checkInteractions();

    // 6. Update tracers life
    this.tracers.forEach(t => t.life -= dt);
    this.tracers = this.tracers.filter(t => t.life > 0);

    // 7. Update particles life
    this.particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.life -= dt;
    });
    this.particles = this.particles.filter(p => p.life > 0);
  }

  // --- RENDER GAME WORLD ---

  draw() {
    const room = this.rooms[this.currentRoomIndex];
    if (!room) return;

    // Clear Screen
    this.ctx.fillStyle = '#050202';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // 1. Draw floor tiles (texture)
    this.ctx.save();
    this.ctx.strokeStyle = '#0e0b0b';
    this.ctx.lineWidth = 1;
    const tileSize = 60;
    for (let x = 50; x < room.width - 50; x += tileSize) {
      for (let y = 50; y < room.height - 50; y += tileSize) {
        this.ctx.strokeRect(x, y, tileSize, tileSize);
      }
    }
    this.ctx.restore();

    // 2. Draw blood splatters
    this.bloodSplats.forEach(splat => {
      this.ctx.save();
      const grad = this.ctx.createRadialGradient(
        splat.x, splat.y, splat.r * 0.1,
        splat.x, splat.y, splat.r
      );
      grad.addColorStop(0, 'rgba(80, 0, 0, 0.7)');
      grad.addColorStop(0.5, 'rgba(50, 0, 0, 0.5)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      
      this.ctx.fillStyle = grad;
      this.ctx.beginPath();
      this.ctx.arc(splat.x, splat.y, splat.r, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.restore();
    });

    // 3. Draw Room Outer/Inner Walls in deep red (visible even in dark as faint architecture)
    this.ctx.save();
    this.ctx.strokeStyle = '#1f0808';
    this.ctx.lineWidth = 4;
    for (const wall of room.walls) {
      this.ctx.beginPath();
      this.ctx.moveTo(wall.x1, wall.y1);
      this.ctx.lineTo(wall.x2, wall.y2);
      this.ctx.stroke();
    }
    this.ctx.restore();

    // 4. Draw doors
    room.doors.forEach(door => {
      this.ctx.fillStyle = door.locked ? '#401010' : '#104010';
      this.ctx.fillRect(door.x, door.y, door.w, door.h);
      
      this.ctx.strokeStyle = '#222';
      this.ctx.lineWidth = 2;
      this.ctx.strokeRect(door.x, door.y, door.w, door.h);
    });

    // 5. Draw items on ground
    room.items.forEach(item => {
      if (item.collected) return;
      
      // Flash glowing ring
      const timePulse = Math.abs(Math.sin(Date.now() / 250)) * 5;
      
      this.ctx.save();
      this.ctx.shadowBlur = 10 + timePulse;
      this.ctx.shadowColor = '#00ff88';
      
      this.ctx.fillStyle = '#00ff88';
      this.ctx.beginPath();
      this.ctx.arc(item.x, item.y, 6, 0, Math.PI * 2);
      this.ctx.fill();
      
      // Draw icon symbol
      this.ctx.fillStyle = '#fff';
      this.ctx.font = '10px Share Tech Mono';
      this.ctx.fillText(ITEMS[item.type].icon, item.x - 5, item.y - 10);
      
      this.ctx.restore();
    });

    // 6. Draw interactives (Chests, Typewriters)
    room.interactives.forEach(obj => {
      this.ctx.fillStyle = '#2b1c1c';
      this.ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
      this.ctx.strokeStyle = '#4e3434';
      this.ctx.lineWidth = 3;
      this.ctx.strokeRect(obj.x, obj.y, obj.w, obj.h);

      // Symbol text
      this.ctx.fillStyle = '#ff6666';
      this.ctx.font = '12px Share Tech Mono';
      let icon = '📦';
      if (obj.type === 'typewriter') icon = '🖨️';
      if (obj.type === 'diary') icon = '📖';
      if (obj.type === 'server_rack') icon = '🖥️';
      if (obj.type === 'shotgun_cabinet') icon = '🔐';
      if (obj.type === 'elevator') icon = '🛗';
      
      this.ctx.fillText(icon, obj.x + obj.w / 2 - 6, obj.y + obj.h / 2 + 5);
    });

    // 7. Draw Zombies (Only draw if inside player light ray cast! Otherwise hidden in darkness)
    room.zombies.forEach(z => {
      const isLit = this.lighting.isLit(z.x, z.y, this.player.x, this.player.y, this.player.angle, room.walls);
      if (!isLit) return; // HIDDEN IN PITCH BLACK SHADOW!

      this.ctx.save();
      
      // If hit flash red, else draw zombie color
      if (z.hitFlash > 0) {
        this.ctx.fillStyle = '#ff0000';
      } else {
        this.ctx.fillStyle = z.isBoss ? '#2e4a2e' : '#4d6951'; // dark rotten flesh green
      }
      
      this.ctx.beginPath();
      this.ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
      this.ctx.fill();

      this.ctx.strokeStyle = '#1e3321';
      this.ctx.lineWidth = 2;
      this.ctx.stroke();

      // Heading direction line
      this.ctx.strokeStyle = '#000';
      this.ctx.beginPath();
      this.ctx.moveTo(z.x, z.y);
      this.ctx.lineTo(z.x + Math.cos(z.angle) * z.radius, z.y + Math.sin(z.angle) * z.radius);
      this.ctx.stroke();

      // Boss hair/spike details
      if (z.isBoss) {
        this.ctx.fillStyle = '#e25555';
        this.ctx.font = '10px Press Start 2P';
        this.ctx.fillText("BOSS", z.x - 20, z.y - 30);
      }

      this.ctx.restore();
    });

    // 8. Render lighting shadow map (Dest-out raycast layers)
    this.lighting.drawDarkness(
      this.ctx,
      this.canvas.width,
      this.canvas.height,
      this.player.x,
      this.player.y,
      this.player.angle,
      room.walls
    );

    // 9. Draw Player on top of the shadows (so player remains visible)
    this.ctx.save();
    
    // Flash transparently when invulnerable after taking hit
    if (this.player.invulnerableTimer > 0 && Math.floor(Date.now() / 50) % 2 === 0) {
      this.ctx.globalAlpha = 0.3;
    }
    
    // Draw character circle
    this.ctx.fillStyle = '#4f6c84'; // blue jacket
    this.ctx.beginPath();
    this.ctx.arc(this.player.x, this.player.y, this.player.radius, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.strokeStyle = '#1a3044';
    this.ctx.lineWidth = 2.5;
    this.ctx.stroke();

    // Direction line representing weapon barrel
    const muzzleLength = 16;
    this.ctx.strokeStyle = '#222';
    this.ctx.lineWidth = 3;
    this.ctx.beginPath();
    this.ctx.moveTo(this.player.x, this.player.y);
    this.ctx.lineTo(
      this.player.x + Math.cos(this.player.angle) * muzzleLength,
      this.player.y + Math.sin(this.player.angle) * muzzleLength
    );
    this.ctx.stroke();

    this.ctx.restore();

    // 10. Draw bullet tracers
    this.tracers.forEach(tracer => {
      this.ctx.save();
      this.ctx.strokeStyle = tracer.color;
      this.ctx.lineWidth = 3.5;
      this.ctx.beginPath();
      this.ctx.moveTo(tracer.x1, tracer.y1);
      this.ctx.lineTo(tracer.x2, tracer.y2);
      this.ctx.stroke();
      this.ctx.restore();
    });

    // 11. Draw particle/sparks
    this.particles.forEach(p => {
      this.ctx.save();
      this.ctx.fillStyle = p.color;
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.restore();
    });
  }

  // --- TRACERS & SPARKS GENERATORS ---
  createSparks(x, y, color = '#ffe664') {
    const count = 5 + Math.floor(Math.random() * 5);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.0 + Math.random() * 2.5;
      this.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 1.5 + Math.random() * 1.5,
        life: 0.15 + Math.random() * 0.15,
        color: color
      });
    }
  }

  // Main tick loop
  run() {
    const loop = () => {
      if (!this.isRunning) return;
      this.update(0.016);
      this.draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
